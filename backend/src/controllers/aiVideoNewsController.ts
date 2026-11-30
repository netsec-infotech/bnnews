import fs from 'fs';
import path from 'path';
import { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
import { AuthenticatedRequest } from '../types/index.js';
import { AiAnchorMode, AiVideoFormat, AiVideoJobStatus, NewsStatus, VideoSource } from '@prisma/client';
import { generateSlug } from '../utils/slugify.js';
import { logAuditAction } from '../services/auditService.js';
import { ensurePermanentAnchorsAndVoices } from '../services/aiVideo/anchorSeedService.js';
import { generateGujaratiBroadcastScript, detectSensitiveNews } from '../services/aiVideo/aiNewsWriterService.js';
import { checkTtsCapabilities, generateGujaratiVoice } from '../services/aiVideo/ttsProviderService.js';
import { createClonedVoiceProfile, deleteVoiceProfile, listVoiceProfiles, testVoiceProfile } from '../services/aiVideo/voiceCloneService.js';
import { generateGujaratiSubtitles, saveSrtFile } from '../services/aiVideo/subtitleService.js';
import { enqueueVideoRenderJob, cancelVideoJob, retryVideoJob } from '../services/aiVideo/aiVideoJobService.js';
import { checkProvidersHealth, getSafeProviderConfigForClient, updateProviderConfig } from '../services/aiVideo/providerSettingsService.js';
import { validateGoogleVideoConnection, generateGoogleVeoClip, buildVeoNewsFootagePrompt, getGoogleVideoDiagnostics } from '../services/aiVideo/googleVideoService.js';
import { optimizeForGujaratiSpeech } from '../services/aiVideo/aiNewsWriterService.js';

export async function getStudioDashboard(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await ensurePermanentAnchorsAndVoices();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      totalVideos,
      pendingReview,
      publishedVideos,
      failedJobs,
      todayVideos,
      allProjects,
      latestVideos,
    ] = await Promise.all([
      prisma.aiVideoProject.count(),
      prisma.aiVideoProject.count({ where: { status: AiVideoJobStatus.READY_FOR_REVIEW } }),
      prisma.aiVideoProject.count({ where: { status: AiVideoJobStatus.PUBLISHED } }),
      prisma.aiVideoProject.count({ where: { status: AiVideoJobStatus.FAILED } }),
      prisma.aiVideoProject.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.aiVideoProject.findMany({
        select: { audioDurationSec: true, targetDurationSec: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.aiVideoProject.findMany({
        include: { anchor: true, voiceProfile: true },
        orderBy: { createdAt: 'desc' },
        take: 12,
      }),
    ]);

    const totalDurationSec = allProjects.reduce(
      (sum, p) => sum + (p.audioDurationSec || p.targetDurationSec || 0),
      0
    );

    // Build 7-day production activity chart
    const activityMap = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      activityMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const p of allProjects) {
      const key = p.createdAt.toISOString().slice(0, 10);
      if (activityMap.has(key)) {
        activityMap.set(key, (activityMap.get(key) || 0) + 1);
      }
    }
    const activityChart = Array.from(activityMap.entries()).map(([date, count]) => ({ date, count }));

    res.json({
      success: true,
      data: {
        kpi: {
          totalVideos,
          pendingReview,
          publishedVideos,
          failedJobs,
          totalDurationSec,
          todayVideos,
        },
        activityChart,
        latestVideos,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getNewsSourcesForStudio(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const search = String(req.query.search || '').trim();
    const categoryId = String(req.query.categoryId || '').trim();
    const sourceType = String(req.query.sourceType || 'ALL').toUpperCase();

    const where: any = {};
    if (search) {
      where.OR = [
        { titleGu: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
        { descriptionGu: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (categoryId) where.categoryId = categoryId;
    if (sourceType === 'BREAKING') where.isBreaking = true;
    if (sourceType === 'PUBLISHED') where.status = NewsStatus.PUBLISHED;
    if (sourceType === 'RSS_PENDING') where.status = NewsStatus.PENDING;

    const [articles, categories] = await Promise.all([
      prisma.news.findMany({
        where,
        include: {
          category: { select: { id: true, nameGu: true, slug: true } },
          source: { select: { id: true, name: true, attributionName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      prisma.category.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } }),
    ]);

    res.json({ success: true, data: { articles, categories } });
  } catch (err) {
    next(err);
  }
}

export async function handleGenerateScript(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await ensurePermanentAnchorsAndVoices();
    const {
      newsId,
      categoryId,
      headline,
      content,
      sourceName,
      sourceUrl,
      sourcePublishedAt,
      anchorMode = 'ANAYA',
      format = 'YOUTUBE_16_9',
      targetDurationSec = 60,
      scriptStyle = 'Regular News',
    } = req.body;

    if (!headline || !content) {
      res.status(400).json({ success: false, message: 'સમાચારનું શીર્ષક અને વિગત આવશ્યક છે.' });
      return;
    }

    let categoryName = 'ગુજરાત';
    if (categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: categoryId } });
      if (cat) categoryName = cat.nameGu;
    }

    const generated = await generateGujaratiBroadcastScript({
      headline,
      content,
      sourceName,
      sourceUrl,
      categoryName,
      anchorMode,
      scriptStyle,
      targetDurationSec: Number(targetDurationSec) || 60,
    });

    const anchorSlug = anchorMode === 'DHRUV' ? 'dhruv' : 'anaya';
    const anchor = await prisma.aiAnchor.findUnique({ where: { slug: anchorSlug } });

    const fullText = [generated.introGu, generated.scriptGu, generated.closingGu].join(' ');
    const dur = Number(targetDurationSec) || 60;
    const subtitles = generateGujaratiSubtitles(fullText, dur);

    const storyboard = [
      { id: 'seg_intro', type: 'INTRO', title: 'BN News Intro', durationSec: 3.5, caption: 'BN NEWS ગુજરાતી' },
      { id: 'seg_anchor_1', type: 'ANCHOR', title: 'Anchor Introduction', durationSec: Math.round(dur * 0.3), script: generated.introGu },
      { id: 'seg_broll_1', type: 'NEWS_VIDEO', title: 'News Highlight Footage', durationSec: Math.round(dur * 0.35), caption: generated.headlineGu },
      { id: 'seg_anchor_2', type: 'ANCHOR', title: 'Anchor Explanation & Closing', durationSec: Math.round(dur * 0.35), script: `${generated.scriptGu} ${generated.closingGu}` },
      { id: 'seg_outro', type: 'OUTRO', title: 'BN News Outro', durationSec: 3, caption: 'Subscribe & Stay Updated' },
    ];

    const timelineTracks = {
      anchor: [
        { id: 'a_intro', label: 'INTRO', startSec: 0, durationSec: 3.5 },
        { id: 'a_1', label: 'ANCHOR 1', startSec: 3.5, durationSec: Math.round(dur * 0.3) },
        { id: 'a_2', label: 'ANCHOR 2', startSec: 3.5 + Math.round(dur * 0.65), durationSec: Math.round(dur * 0.35) },
        { id: 'a_outro', label: 'ENDING', startSec: 3.5 + dur, durationSec: 3 },
      ],
      video: [
        { id: 'v_1', label: 'NEWS CLIP 1', startSec: 3.5 + Math.round(dur * 0.3), durationSec: Math.round(dur * 0.35) },
      ],
      audio: [
        { id: 'au_voice', label: 'GUJARATI VOICE', startSec: 3.5, durationSec: dur },
        { id: 'au_bgm', label: 'NEWS BGM (10%)', startSec: 0, durationSec: dur + 6.5 },
      ],
      captions: subtitles.slice(0, 6).map((c) => ({
        id: `cap_${c.index}`,
        label: c.text.slice(0, 26),
        startSec: c.startSec,
        durationSec: Number((c.endSec - c.startSec).toFixed(1)),
      })),
      graphics: [
        { id: 'g_logo', label: 'BN NEWS BUG', startSec: 0, durationSec: dur + 6.5 },
        { id: 'g_ticker', label: 'BREAKING TICKER', startSec: 3.5, durationSec: dur },
      ],
    };

    const project = await prisma.aiVideoProject.create({
      data: {
        newsId: newsId || null,
        categoryId: categoryId || null,
        sourceName: sourceName || 'BN News Editorial',
        sourceUrl: sourceUrl || null,
        sourcePublishedAt: sourcePublishedAt ? new Date(sourcePublishedAt) : null,
        originalHeadline: headline,
        originalContent: content,
        isSensitive: generated.isSensitive,
        headlineGu: generated.headlineGu,
        breakingHeadlineGu: generated.breakingHeadlineGu,
        introGu: generated.introGu,
        scriptGu: generated.scriptGu,
        closingGu: generated.closingGu,
        speakerSegments: generated.speakerSegments as any,
        scriptStyle,
        llmProvider: generated.llmProviderUsed,
        anchorMode: anchorMode as AiAnchorMode,
        anchorId: anchor?.id || null,
        format: format as AiVideoFormat,
        targetDurationSec: dur,
        thumbnailUrl: anchor?.avatarUrl || '/uploads/anchors/anaya.jpg',
        subtitlesJson: subtitles as any,
        visualsJson: generated.suggestedVisuals as any,
        storyboardJson: storyboard as any,
        timelineTracksJson: timelineTracks as any,
        bgMusicEnabled: true,
        subtitleStyle: {
          fontFamily: 'Noto Sans Gujarati',
          fontSize: 20,
          color: '#FFFFFF',
          highlightColor: '#FFD600',
          burnIn: true,
        } as any,
        socialCaption: generated.socialCaption,
        socialHashtags: generated.socialHashtags,
        socialDescription: generated.scriptGu,
        status: AiVideoJobStatus.SCRIPT_GENERATED,
        progress: 25,
        createdById: req.user?.userId || null,
      },
      include: { anchor: true, voiceProfile: true },
    });

    res.status(201).json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
}

export async function handleGenerateAudio(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { projectId, provider, voiceProfileId, speed, pitch, emotion } = req.body;
    const project = await prisma.aiVideoProject.findUnique({ where: { id: projectId } });
    if (!project) {
      res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
      return;
    }

    const fullNarration = [project.introGu, project.scriptGu, project.closingGu].filter(Boolean).join(' ');
    const gender = project.anchorMode === 'DHRUV' ? 'MALE' : 'FEMALE';

    let voiceProvider = provider;
    let voiceId: string | null = null;
    if (voiceProfileId) {
      const vp = await prisma.aiVoiceProfile.findUnique({ where: { id: voiceProfileId } });
      if (vp) {
        voiceProvider = vp.provider;
        voiceId = vp.providerVoiceId || vp.id;
      }
    }

    const result = await generateGujaratiVoice({
      text: fullNarration,
      gender,
      provider: voiceProvider,
      voiceId,
      speed: Number(speed) || project.voiceSpeed,
      pitch: Number(pitch) || project.voicePitch,
      emotion: emotion || project.voiceEmotion || 'neutral',
      projectId,
    });

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: result.message,
        capabilityReport: result.capabilityReport,
      });
      return;
    }

    const subtitles = generateGujaratiSubtitles(fullNarration, result.durationSec || project.targetDurationSec);
    const srtUrl = saveSrtFile(projectId, subtitles);

    const updated = await prisma.aiVideoProject.update({
      where: { id: projectId },
      data: {
        audioUrl: result.audioUrl,
        audioDurationSec: result.durationSec,
        voiceProfileId: voiceProfileId || project.voiceProfileId,
        voiceSpeed: Number(speed) || project.voiceSpeed,
        voicePitch: Number(pitch) || project.voicePitch,
        voiceEmotion: emotion || project.voiceEmotion,
        subtitlesJson: subtitles as any,
        subtitleSrtUrl: srtUrl,
        status: AiVideoJobStatus.AUDIO_GENERATED,
        progress: 50,
        errorMessage: null,
      },
      include: { anchor: true, voiceProfile: true },
    });

    res.json({ success: true, message: result.message, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function handleGenerateVideo(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { projectId, step = 'VIDEO_RENDER' } = req.body;
    const project = await prisma.aiVideoProject.findUnique({ where: { id: projectId } });
    if (!project) {
      res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
      return;
    }

    const job = await enqueueVideoRenderJob(projectId, step);
    res.status(202).json({
      success: true,
      message: 'વિડિયો રેન્ડરિંગ જોબ કતારમાં ઉમેરાઈ ગયો છે.',
      data: job,
    });
  } catch (err) {
    next(err);
  }
}

export async function getJobs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const jobs = await prisma.aiVideoJob.findMany({
      include: {
        project: {
          select: { id: true, headlineGu: true, anchorMode: true, format: true, status: true, progress: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: jobs });
  } catch (err) {
    next(err);
  }
}

export async function getJobById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const job = await prisma.aiVideoJob.findUnique({
      where: { id: req.params.id },
      include: { project: true },
    });
    if (!job) {
      res.status(404).json({ success: false, message: 'જોબ મળ્યો નથી' });
      return;
    }
    res.json({ success: true, data: job });
  } catch (err) {
    next(err);
  }
}

export async function handleRetryJob(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const job = await retryVideoJob(req.params.id);
    res.json({ success: true, message: 'જોબ ફરી શરૂ કરવામાં આવ્યો', data: job });
  } catch (err) {
    next(err);
  }
}

export async function handleCancelJob(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const job = await cancelVideoJob(req.params.id);
    res.json({ success: true, message: 'જોબ રદ કરવામાં આવ્યો', data: job });
  } catch (err) {
    next(err);
  }
}

export async function getProjects(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { status, anchorMode, format, categoryId } = req.query;
    const where: any = {};
    if (status) where.status = String(status);
    if (anchorMode) where.anchorMode = String(anchorMode);
    if (format) where.format = String(format);
    if (categoryId) where.categoryId = String(categoryId);

    const projects = await prisma.aiVideoProject.findMany({
      where,
      include: { anchor: true, voiceProfile: true },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });

    res.json({ success: true, data: projects });
  } catch (err) {
    next(err);
  }
}

export async function getProjectById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const project = await prisma.aiVideoProject.findUnique({
      where: { id: req.params.id },
      include: { anchor: true, voiceProfile: true, jobs: { orderBy: { createdAt: 'desc' }, take: 5 } },
    });
    if (!project) {
      res.status(404).json({ success: false, message: 'વિડિયો પ્રોજેક્ટ મળ્યો નથી' });
      return;
    }
    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
}

export async function updateProject(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const body = req.body;

    const existing = await prisma.aiVideoProject.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
      return;
    }

    let anchorId = existing.anchorId;
    if (body.anchorMode && body.anchorMode !== existing.anchorMode) {
      const slug = body.anchorMode === 'DHRUV' ? 'dhruv' : 'anaya';
      const anchor = await prisma.aiAnchor.findUnique({ where: { slug } });
      if (anchor) anchorId = anchor.id;
    }

    const updated = await prisma.aiVideoProject.update({
      where: { id },
      data: {
        ...(body.headlineGu !== undefined && { headlineGu: body.headlineGu }),
        ...(body.breakingHeadlineGu !== undefined && { breakingHeadlineGu: body.breakingHeadlineGu }),
        ...(body.introGu !== undefined && { introGu: body.introGu }),
        ...(body.scriptGu !== undefined && { scriptGu: body.scriptGu }),
        ...(body.closingGu !== undefined && { closingGu: body.closingGu }),
        ...(body.speakerSegments !== undefined && { speakerSegments: body.speakerSegments }),
        ...(body.anchorMode !== undefined && { anchorMode: body.anchorMode, anchorId }),
        ...(body.voiceProfileId !== undefined && { voiceProfileId: body.voiceProfileId }),
        ...(body.voiceSpeed !== undefined && { voiceSpeed: Number(body.voiceSpeed) }),
        ...(body.voicePitch !== undefined && { voicePitch: Number(body.voicePitch) }),
        ...(body.format !== undefined && { format: body.format }),
        ...(body.targetDurationSec !== undefined && { targetDurationSec: Number(body.targetDurationSec) }),
        ...(body.subtitleStyle !== undefined && { subtitleStyle: body.subtitleStyle }),
        ...(body.subtitlesJson !== undefined && { subtitlesJson: body.subtitlesJson }),
        ...(body.visualsJson !== undefined && { visualsJson: body.visualsJson }),
        ...(body.timelineJson !== undefined && { timelineJson: body.timelineJson }),
        ...(body.storyboardJson !== undefined && { storyboardJson: body.storyboardJson }),
        ...(body.timelineTracksJson !== undefined && { timelineTracksJson: body.timelineTracksJson }),
        ...(body.bgMusicEnabled !== undefined && { bgMusicEnabled: Boolean(body.bgMusicEnabled) }),
        ...(body.socialCaption !== undefined && { socialCaption: body.socialCaption }),
        ...(body.socialHashtags !== undefined && { socialHashtags: body.socialHashtags }),
        ...(body.socialDescription !== undefined && { socialDescription: body.socialDescription }),
        isSensitive: detectSensitiveNews(`${body.headlineGu || existing.headlineGu} ${body.scriptGu || existing.scriptGu}`),
      },
      include: { anchor: true, voiceProfile: true },
    });

    if (Array.isArray(updated.subtitlesJson)) {
      const srtUrl = saveSrtFile(id, updated.subtitlesJson as any);
      await prisma.aiVideoProject.update({ where: { id }, data: { subtitleSrtUrl: srtUrl } });
      updated.subtitleSrtUrl = srtUrl;
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await prisma.aiVideoProject.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'વિડિયો પ્રોજેક્ટ કાઢી નાખવામાં આવ્યો' });
  } catch (err) {
    next(err);
  }
}

export async function approveProject(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const project = await prisma.aiVideoProject.update({
      where: { id: req.params.id },
      data: {
        status: AiVideoJobStatus.APPROVED,
        approvedById: req.user?.userId || null,
        approvedAt: new Date(),
      },
      include: { anchor: true, voiceProfile: true },
    });

    await logAuditAction({
      userId: req.user?.userId,
      action: 'APPROVE_AI_VIDEO',
      targetType: 'AI_VIDEO_PROJECT',
      targetId: project.id,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'વિડિયો સંપાદકીય રીતે મંજૂર થયો!', data: project });
  } catch (err) {
    next(err);
  }
}

export async function publishProject(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const project = await prisma.aiVideoProject.findUnique({ where: { id: req.params.id } });
    if (!project) {
      res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
      return;
    }
    if (!project.videoUrl) {
      res.status(400).json({ success: false, message: 'પ્રકાશિત કરતા પહેલા MP4 વિડિયો રેન્ડર અથવા અપલોડ કરવો જરૂરી છે.' });
      return;
    }
    if (project.isSensitive && project.status !== AiVideoJobStatus.APPROVED && project.status !== AiVideoJobStatus.PUBLISHED) {
      res.status(400).json({
        success: false,
        message: 'આ સંવેદનશીલ સમાચાર છે. પ્રકાશિત કરતા પહેલા એડિટર મંજૂરી (Approve) ફરજિયાત છે.',
      });
      return;
    }

    const isReel = project.format === 'REELS_9_16' || project.format === 'SHORTS_9_16' || project.format === 'FACEBOOK_9_16';
    const videoRecord = await prisma.video.create({
      data: {
        title: project.headlineGu,
        titleGu: project.headlineGu,
        slug: generateSlug(project.headlineGu),
        description: project.socialDescription || project.scriptGu || '',
        videoSource: VideoSource.DIRECT_UPLOAD,
        videoUrl: project.videoUrl,
        videoFile: project.videoUrl,
        thumbnailUrl: project.thumbnailUrl,
        authorId: req.user?.userId || null,
        duration: `0:${String(project.audioDurationSec || project.targetDurationSec || 60).padStart(2, '0')}`,
        isReel,
        showOnHome: true,
        showOnVideos: !isReel,
        showOnReels: isReel,
        status: NewsStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });

    const updated = await prisma.aiVideoProject.update({
      where: { id: project.id },
      data: {
        status: AiVideoJobStatus.PUBLISHED,
        publishedAt: new Date(),
        publishedVideoId: videoRecord.id,
      },
      include: { anchor: true, voiceProfile: true },
    });

    await logAuditAction({
      userId: req.user?.userId,
      action: 'PUBLISH_AI_VIDEO',
      targetType: 'AI_VIDEO_PROJECT',
      targetId: project.id,
      details: { publishedVideoId: videoRecord.id },
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'AI વિડિયો BN News પોર્ટલ પર પ્રકાશિત થયો!', data: updated });
  } catch (err) {
    next(err);
  }
}

export async function uploadManualMediaForProject(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const kind = String(req.body.kind || 'audio'); // 'audio' | 'video'
    if (!req.file) {
      res.status(400).json({ success: false, message: 'ફાઇલ પસંદ કરો' });
      return;
    }

    const subDir = kind === 'video' ? 'ai-videos' : 'ai-audio';
    const destDir = path.join(process.cwd(), 'uploads', subDir);
    if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
    const ext = path.extname(req.file.originalname || '') || (kind === 'video' ? '.mp4' : '.mp3');
    const destName = `manual_${id}_${Date.now()}${ext}`;
    fs.renameSync(req.file.path, path.join(destDir, destName));

    const relUrl = `/uploads/${subDir}/${destName}`;
    const data: any =
      kind === 'video'
        ? { videoUrl: relUrl, status: AiVideoJobStatus.READY_FOR_REVIEW, progress: 100 }
        : { audioUrl: relUrl, status: AiVideoJobStatus.AUDIO_GENERATED, progress: 50 };

    const updated = await prisma.aiVideoProject.update({
      where: { id },
      data,
      include: { anchor: true, voiceProfile: true },
    });
    res.json({ success: true, message: 'ફાઇલ સફળતાપૂર્વક અપલોડ થઈ ગઈ!', data: updated });
  } catch (err) {
    next(err);
  }
}

export async function getAnchors(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await ensurePermanentAnchorsAndVoices();
    const anchors = await prisma.aiAnchor.findMany({ orderBy: { gender: 'asc' } });
    res.json({ success: true, data: anchors });
  } catch (err) {
    next(err);
  }
}

export async function updateAnchor(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const updated = await prisma.aiAnchor.update({
      where: { id },
      data: {
        ...(req.body.avatarUrl && { avatarUrl: req.body.avatarUrl }),
        ...(req.body.voiceCharacteristics && { voiceCharacteristics: req.body.voiceCharacteristics }),
        ...(req.body.visualIdentity && { visualIdentity: req.body.visualIdentity }),
        ...(req.body.defaultSpeed !== undefined && { defaultSpeed: Number(req.body.defaultSpeed) }),
        ...(req.body.defaultPitch !== undefined && { defaultPitch: Number(req.body.defaultPitch) }),
        ...(req.body.defaultTtsProvider && { defaultTtsProvider: req.body.defaultTtsProvider }),
      },
    });
    res.json({ success: true, message: 'એન્કર પ્રોફાઇલ અપડેટ થઈ', data: updated });
  } catch (err) {
    next(err);
  }
}

export async function getVoices(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await ensurePermanentAnchorsAndVoices();
    const voices = await listVoiceProfiles();
    res.json({ success: true, data: voices });
  } catch (err) {
    next(err);
  }
}

export async function handleCloneVoice(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    let sampleUrl = req.body.sampleUrl;
    if (req.file) {
      const voicesDir = path.join(process.cwd(), 'uploads', 'voices');
      if (!fs.existsSync(voicesDir)) fs.mkdirSync(voicesDir, { recursive: true });
      const ext = path.extname(req.file.originalname || '') || '.webm';
      const destName = `voice_sample_${Date.now()}${ext}`;
      fs.renameSync(req.file.path, path.join(voicesDir, destName));
      sampleUrl = `/uploads/voices/${destName}`;
    }
    if (!sampleUrl) {
      res.status(400).json({ success: false, message: 'ઓડિયો સેમ્પલ ફાઇલ (10-30 સેકન્ડ) આવશ્યક છે.' });
      return;
    }
    const profile = await createClonedVoiceProfile({
      name: req.body.name || 'Custom Voice',
      nameGu: req.body.nameGu,
      gender: req.body.gender === 'MALE' ? 'MALE' : 'FEMALE',
      provider: req.body.provider || 'VOICEBOX',
      sampleUrl,
      sampleDurationSec: Number(req.body.sampleDurationSec) || 15,
      consentConfirmed: req.body.consentConfirmed === true || req.body.consentConfirmed === 'true',
      consentNote: req.body.consentNote || '',
      userId: req.user?.userId,
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, message: 'વોઇસ ક્લોન પ્રોફાઇલ સુરક્ષિત રીતે સેવ થઈ', data: profile });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
}

export async function handleTestVoice(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await testVoiceProfile(req.params.id, req.body.text);
    res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleDeleteVoice(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await deleteVoiceProfile(req.params.id, req.user?.userId, req.ip);
    res.json({ success: true, message: 'વોઇસ પ્રોફાઇલ ડિલીટ થઈ' });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
}

export async function getProvidersConfig(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const config = await getSafeProviderConfigForClient();
    res.json({ success: true, data: config });
  } catch (err) {
    next(err);
  }
}

export async function saveProvidersConfig(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await updateProviderConfig(req.body);
    await logAuditAction({
      userId: req.user?.userId,
      action: 'UPDATE_AI_VIDEO_PROVIDERS',
      targetType: 'SETTINGS',
      ipAddress: req.ip,
    });
    const safe = await getSafeProviderConfigForClient();
    res.json({ success: true, message: 'AI Video Provider સેટિંગ્સ સેવ થઈ ગયા!', data: safe });
  } catch (err) {
    next(err);
  }
}

export async function getProvidersHealthStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const health = await checkProvidersHealth();
    const ttsCap = await checkTtsCapabilities(req.query.ttsProvider as string | undefined);
    res.json({ success: true, data: { health, ttsCapability: ttsCap } });
  } catch (err) {
    next(err);
  }
}

export async function downloadSubtitleSrt(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const project = await prisma.aiVideoProject.findUnique({ where: { id: req.params.id } });
    if (!project) {
      res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
      return;
    }
    const cues = (project.subtitlesJson as any[]) || [];
    const srtUrl = project.subtitleSrtUrl || saveSrtFile(project.id, cues);
    const absPath = path.join(process.cwd(), srtUrl.replace(/^\//, ''));
    if (!fs.existsSync(absPath)) {
      res.status(404).json({ success: false, message: 'SRT ફાઇલ ઉપલબ્ધ નથી' });
      return;
    }
    res.download(absPath, `bn_news_${project.id}.srt`);
  } catch (err) {
    next(err);
  }
}

export async function validateGoogleProvider(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await validateGoogleVideoConnection();
    res.json({ success: result.connected, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getGoogleDiagnostics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = await getGoogleVideoDiagnostics();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function testGoogleVideoGeneration(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const testDir = path.join(process.cwd(), 'uploads', 'ai-tmp');
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
    const outPath = path.join(testDir, `google_video_test_${Date.now()}.mp4`);
    const testPrompt =
      req.body.prompt ||
      'A professional blue television newsroom. Realistic broadcast video. Subtle camera movement. Professional studio lighting. No static slideshow. 16:9. 5 seconds.';
    const result = await generateGoogleVeoClip({
      prompt: testPrompt,
      aspectRatio: '16:9',
      durationSeconds: Number(req.body.durationSeconds) || 5,
      outVideoPath: outPath,
    });
    if (!result.success) {
      res.status(400).json(result);
      return;
    }
    const pubName = `google_video_test_${Date.now()}.mp4`;
    const pubDir = path.join(process.cwd(), 'uploads', 'ai-videos');
    if (!fs.existsSync(pubDir)) fs.mkdirSync(pubDir, { recursive: true });
    fs.renameSync(outPath, path.join(pubDir, pubName));
    res.json({
      success: true,
      provider: 'google',
      apiType: result.apiType,
      apiMethod: result.apiMethod,
      model: result.model,
      operationId: result.operationId,
      durationSec: result.durationSec,
      hasAudio: result.hasAudio,
      videoUrl: `/uploads/ai-videos/${pubName}`,
      message: `Google Video AI (${result.model}) ટેસ્ટ વિડિયો સફળતાપૂર્વક જનરેટ થયો!`,
    });
  } catch (err) {
    next(err);
  }
}

export async function testStandardGujaratiVoice(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const gender = req.body.gender === 'MALE' ? 'MALE' : 'FEMALE';
    const rawText =
      req.body.text ||
      'નમસ્કાર, તમે જોઈ રહ્યા છો BN News ગુજરાતી. આજે ગુજરાત અને દેશભરના મહત્વના સમાચાર સાથે અમે તમારી સમક્ષ હાજર છીએ. ચાલો જાણીએ આજના મુખ્ય સમાચાર.';
    const normalized = optimizeForGujaratiSpeech(rawText);
    const result = await generateGujaratiVoice({
      text: normalized,
      gender,
      provider: req.body.provider || 'EDGE_NEURAL_TTS',
      speed: Number(req.body.speed) || 1.0,
      pitch: Number(req.body.pitch) || 1.0,
      projectId: `voice_test_${gender.toLowerCase()}`,
    });
    res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    next(err);
  }
}
