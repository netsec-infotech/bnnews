import { prisma } from '../../config/prisma.js';
import { AiVideoJobStatus } from '@prisma/client';
import { ensurePermanentAnchorsAndVoices } from './anchorSeedService.js';
import { generateGujaratiVoice } from './ttsProviderService.js';
import { generateGujaratiSubtitles, saveSrtFile } from './subtitleService.js';
import { renderAiNewsVideo } from './videoRenderService.js';
import { extractLocationGu } from './aiNewsWriterService.js';

const cancelledJobIds = new Set<string>();

export async function enqueueVideoRenderJob(projectId: string, step: 'AUDIO' | 'VIDEO_RENDER' | 'FULL_PIPELINE' = 'FULL_PIPELINE') {
  const job = await prisma.aiVideoJob.create({
    data: {
      projectId,
      step,
      status: AiVideoJobStatus.VIDEO_PROCESSING,
      progress: 10,
      startedAt: new Date(),
    },
  });

  await prisma.aiVideoProject.update({
    where: { id: projectId },
    data: { status: AiVideoJobStatus.VIDEO_PROCESSING, progress: 15, errorMessage: null },
  });

  setImmediate(() => {
    processVideoJob(job.id, projectId, step).catch((err) => {
      console.error('AI Video Job background error:', err);
    });
  });

  return job;
}

async function isCancelled(jobId: string): Promise<boolean> {
  if (cancelledJobIds.has(jobId)) return true;
  const row = await prisma.aiVideoJob.findUnique({ where: { id: jobId }, select: { status: true } });
  return row?.status === AiVideoJobStatus.CANCELLED;
}

async function appendLog(projectId: string, stepLabel: string, status: 'OK' | 'WARN' | 'ERR', detail: string) {
  try {
    const p = await prisma.aiVideoProject.findUnique({ where: { id: projectId }, select: { generationLogsJson: true } });
    const logs = Array.isArray(p?.generationLogsJson) ? [...(p.generationLogsJson as any[])] : [];
    logs.push({ ts: new Date().toISOString(), step: stepLabel, status, detail });
    await prisma.aiVideoProject.update({
      where: { id: projectId },
      data: { generationLogsJson: logs as any },
    });
  } catch {
    // non-fatal
  }
}

async function processVideoJob(jobId: string, projectId: string, step: string) {
  try {
    await ensurePermanentAnchorsAndVoices();
    const project = await prisma.aiVideoProject.findUnique({
      where: { id: projectId },
      include: { anchor: true, voiceProfile: true },
    });
    if (!project) throw new Error('પ્રોજેક્ટ મળ્યો નથી');

    let articleImageUrl: string | null = null;
    if (project.newsId) {
      const news = await prisma.news.findUnique({ where: { id: project.newsId }, select: { featuredImage: true } });
      articleImageUrl = news?.featuredImage || null;
    }

    if (await isCancelled(jobId)) return;

    const fullNarration = [project.introGu, project.scriptGu, project.closingGu].filter(Boolean).join(' ');
    let audioUrl = project.audioUrl;
    let durationSec = project.audioDurationSec || project.targetDurationSec || 60;

    // STEP 4: Anchor Gujarati Audio Generation
    if ((step === 'AUDIO' || step === 'FULL_PIPELINE' || !audioUrl) && !audioUrl) {
      await appendLog(projectId, 'STEP 4 — ANCHOR AUDIO', 'OK', 'ગુજરાતી વોઇસ જનરેશન શરૂ થઈ રહ્યું છે...');
      await prisma.aiVideoJob.update({ where: { id: jobId }, data: { progress: 30 } });
      await prisma.aiVideoProject.update({ where: { id: projectId }, data: { progress: 30 } });

      const gender = project.anchorMode === 'DHRUV' ? 'MALE' : 'FEMALE';
      const tts = await generateGujaratiVoice({
        text: fullNarration,
        gender,
        provider: project.voiceProfile?.provider,
        voiceId: project.voiceProfile?.providerVoiceId,
        speed: project.voiceSpeed,
        pitch: project.voicePitch,
        emotion: project.voiceEmotion || 'neutral',
        projectId,
      });

      if (!tts.success || !tts.audioUrl) {
        await appendLog(projectId, 'STEP 4 — ANCHOR AUDIO', 'ERR', tts.message);
        throw new Error(tts.message);
      }

      audioUrl = tts.audioUrl;
      durationSec = tts.durationSec || durationSec;
      await appendLog(projectId, 'STEP 4 — ANCHOR AUDIO', 'OK', `${tts.providerUsed} (${durationSec}s)`);

      await prisma.aiVideoProject.update({
        where: { id: projectId },
        data: {
          audioUrl,
          audioDurationSec: durationSec,
          status: AiVideoJobStatus.AUDIO_GENERATED,
          progress: 45,
        },
      });
    }

    if (step === 'AUDIO') {
      await prisma.aiVideoJob.update({
        where: { id: jobId },
        data: { status: AiVideoJobStatus.AUDIO_GENERATED, progress: 100, completedAt: new Date() },
      });
      return;
    }

    if (await isCancelled(jobId)) return;

    // STEP 8: Gujarati Subtitles
    await prisma.aiVideoJob.update({ where: { id: jobId }, data: { progress: 60 } });
    await prisma.aiVideoProject.update({ where: { id: projectId }, data: { status: AiVideoJobStatus.RENDERING, progress: 60 } });

    const cues =
      Array.isArray(project.subtitlesJson) && (project.subtitlesJson as any[]).length > 0
        ? (project.subtitlesJson as any[])
        : generateGujaratiSubtitles(fullNarration, durationSec);
    const srtUrl = saveSrtFile(projectId, cues);
    await appendLog(projectId, 'STEP 8 — SUBTITLES', 'OK', `${cues.length} ગુજરાતી સબટાઇટલ ક્યૂ તૈયાર`);

    await prisma.aiVideoProject.update({
      where: { id: projectId },
      data: {
        subtitlesJson: cues as any,
        subtitleSrtUrl: srtUrl,
        progress: 70,
      },
    });

    if (await isCancelled(jobId)) return;

    // STEP 5-12: Lip-Sync + News Footage + Assembly + Audio Mixing + Quality Control
    await appendLog(projectId, 'STEP 9 — VIDEO ASSEMBLY', 'OK', 'Intro, Anchor Lip-Sync, B-Roll, Audio Mix અને Subtitles એસેમ્બલ થઈ રહ્યા છે...');
    const anchorImg =
      project.anchor?.avatarUrl ||
      (project.anchorMode === 'DHRUV' ? '/uploads/anchors/dhruv.jpg' : '/uploads/anchors/anaya.jpg');

    const subStyle = (project.subtitleStyle as any) || {};
    const locationGu = extractLocationGu(`${project.headlineGu} ${project.scriptGu || ''}`);
    const render = await renderAiNewsVideo({
      projectId,
      headlineGu: project.headlineGu,
      breakingHeadlineGu: project.breakingHeadlineGu,
      locationGu,
      anchorGender: project.anchorMode === 'DHRUV' ? 'MALE' : 'FEMALE',
      scriptExcerpt: project.scriptGu || project.headlineGu,
      anchorImageUrl: anchorImg,
      audioUrl,
      subtitleSrtUrl: srtUrl,
      articleImageUrl,
      format: project.format,
      durationSec,
      burnInSubtitles: subStyle.burnIn !== false,
      bgMusicEnabled: project.bgMusicEnabled !== false,
    });

    if (!render.success) {
      await appendLog(projectId, 'STEP 11 — QUALITY CHECK', 'ERR', render.message);
      if (render.qcReport) {
        await prisma.aiVideoProject.update({
          where: { id: projectId },
          data: { qcReportJson: render.qcReport as any },
        });
      }
      throw new Error(render.message);
    }

    await appendLog(projectId, 'STEP 11 — QUALITY CHECK', 'OK', render.message);

    await prisma.aiVideoProject.update({
      where: { id: projectId },
      data: {
        videoUrl: render.videoUrl,
        thumbnailUrl: render.thumbnailUrl || project.thumbnailUrl || anchorImg,
        lipSyncProvider: render.lipSyncProvider || 'FFMPEG_AUDIO_REACTIVE_ANCHOR',
        qcReportJson: (render.qcReport as any) || null,
        audioDurationSec: render.qcReport?.durationSec ? Math.round(render.qcReport.durationSec) : durationSec,
        status: AiVideoJobStatus.READY_FOR_REVIEW,
        progress: 100,
        errorMessage: null,
      },
    });

    await prisma.aiVideoJob.update({
      where: { id: jobId },
      data: {
        status: AiVideoJobStatus.READY_FOR_REVIEW,
        progress: 100,
        metadata: (render.qcReport as any) || undefined,
        completedAt: new Date(),
      },
    });
  } catch (err: any) {
    const msg = err?.message || 'વિડિયો પ્રોસેસિંગમાં ભૂલ આવી';
    await appendLog(projectId, 'PIPELINE_ERROR', 'ERR', msg);
    await prisma.aiVideoProject.update({
      where: { id: projectId },
      data: { status: AiVideoJobStatus.FAILED, errorMessage: msg },
    });
    await prisma.aiVideoJob.update({
      where: { id: jobId },
      data: { status: AiVideoJobStatus.FAILED, errorLog: msg, completedAt: new Date() },
    });
  }
}

export async function cancelVideoJob(jobId: string) {
  cancelledJobIds.add(jobId);
  const job = await prisma.aiVideoJob.update({
    where: { id: jobId },
    data: { status: AiVideoJobStatus.CANCELLED, completedAt: new Date() },
  });
  await prisma.aiVideoProject.update({
    where: { id: job.projectId },
    data: { status: AiVideoJobStatus.CANCELLED },
  });
  return job;
}

export async function retryVideoJob(jobId: string) {
  const oldJob = await prisma.aiVideoJob.findUnique({ where: { id: jobId } });
  if (!oldJob) throw new Error('જોબ મળ્યો નથી');
  return enqueueVideoRenderJob(oldJob.projectId, (oldJob.step as any) || 'FULL_PIPELINE');
}
