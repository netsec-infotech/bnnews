"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getStudioDashboard = getStudioDashboard;
exports.getNewsSourcesForStudio = getNewsSourcesForStudio;
exports.handleGenerateScript = handleGenerateScript;
exports.handleGenerateAudio = handleGenerateAudio;
exports.handleGenerateVideo = handleGenerateVideo;
exports.getJobs = getJobs;
exports.getJobById = getJobById;
exports.handleRetryJob = handleRetryJob;
exports.handleCancelJob = handleCancelJob;
exports.getProjects = getProjects;
exports.getProjectById = getProjectById;
exports.updateProject = updateProject;
exports.deleteProject = deleteProject;
exports.approveProject = approveProject;
exports.publishProject = publishProject;
exports.uploadManualMediaForProject = uploadManualMediaForProject;
exports.getAnchors = getAnchors;
exports.updateAnchor = updateAnchor;
exports.getVoices = getVoices;
exports.handleCloneVoice = handleCloneVoice;
exports.handleTestVoice = handleTestVoice;
exports.handleDeleteVoice = handleDeleteVoice;
exports.getProvidersConfig = getProvidersConfig;
exports.saveProvidersConfig = saveProvidersConfig;
exports.getProvidersHealthStatus = getProvidersHealthStatus;
exports.downloadSubtitleSrt = downloadSubtitleSrt;
exports.validateGoogleProvider = validateGoogleProvider;
exports.getGoogleDiagnostics = getGoogleDiagnostics;
exports.testGoogleVideoGeneration = testGoogleVideoGeneration;
exports.testStandardGujaratiVoice = testStandardGujaratiVoice;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const prisma_js_1 = require("../config/prisma.js");
const client_1 = require("@prisma/client");
const slugify_js_1 = require("../utils/slugify.js");
const auditService_js_1 = require("../services/auditService.js");
const anchorSeedService_js_1 = require("../services/aiVideo/anchorSeedService.js");
const aiNewsWriterService_js_1 = require("../services/aiVideo/aiNewsWriterService.js");
const ttsProviderService_js_1 = require("../services/aiVideo/ttsProviderService.js");
const voiceCloneService_js_1 = require("../services/aiVideo/voiceCloneService.js");
const subtitleService_js_1 = require("../services/aiVideo/subtitleService.js");
const aiVideoJobService_js_1 = require("../services/aiVideo/aiVideoJobService.js");
const providerSettingsService_js_1 = require("../services/aiVideo/providerSettingsService.js");
const googleVideoService_js_1 = require("../services/aiVideo/googleVideoService.js");
const aiNewsWriterService_js_2 = require("../services/aiVideo/aiNewsWriterService.js");
async function getStudioDashboard(req, res, next) {
    try {
        await (0, anchorSeedService_js_1.ensurePermanentAnchorsAndVoices)();
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const [totalVideos, pendingReview, publishedVideos, failedJobs, todayVideos, allProjects, latestVideos,] = await Promise.all([
            prisma_js_1.prisma.aiVideoProject.count(),
            prisma_js_1.prisma.aiVideoProject.count({ where: { status: client_1.AiVideoJobStatus.READY_FOR_REVIEW } }),
            prisma_js_1.prisma.aiVideoProject.count({ where: { status: client_1.AiVideoJobStatus.PUBLISHED } }),
            prisma_js_1.prisma.aiVideoProject.count({ where: { status: client_1.AiVideoJobStatus.FAILED } }),
            prisma_js_1.prisma.aiVideoProject.count({ where: { createdAt: { gte: startOfToday } } }),
            prisma_js_1.prisma.aiVideoProject.findMany({
                select: { audioDurationSec: true, targetDurationSec: true, createdAt: true },
                orderBy: { createdAt: 'desc' },
                take: 200,
            }),
            prisma_js_1.prisma.aiVideoProject.findMany({
                include: { anchor: true, voiceProfile: true },
                orderBy: { createdAt: 'desc' },
                take: 12,
            }),
        ]);
        const totalDurationSec = allProjects.reduce((sum, p) => sum + (p.audioDurationSec || p.targetDurationSec || 0), 0);
        // Build 7-day production activity chart
        const activityMap = new Map();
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
    }
    catch (err) {
        next(err);
    }
}
async function getNewsSourcesForStudio(req, res, next) {
    try {
        const search = String(req.query.search || '').trim();
        const categoryId = String(req.query.categoryId || '').trim();
        const sourceType = String(req.query.sourceType || 'ALL').toUpperCase();
        const where = {};
        if (search) {
            where.OR = [
                { titleGu: { contains: search, mode: 'insensitive' } },
                { title: { contains: search, mode: 'insensitive' } },
                { descriptionGu: { contains: search, mode: 'insensitive' } },
            ];
        }
        if (categoryId)
            where.categoryId = categoryId;
        if (sourceType === 'BREAKING')
            where.isBreaking = true;
        if (sourceType === 'PUBLISHED')
            where.status = client_1.NewsStatus.PUBLISHED;
        if (sourceType === 'RSS_PENDING')
            where.status = client_1.NewsStatus.PENDING;
        const [articles, categories] = await Promise.all([
            prisma_js_1.prisma.news.findMany({
                where,
                include: {
                    category: { select: { id: true, nameGu: true, slug: true } },
                    source: { select: { id: true, name: true, attributionName: true } },
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
            }),
            prisma_js_1.prisma.category.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } }),
        ]);
        res.json({ success: true, data: { articles, categories } });
    }
    catch (err) {
        next(err);
    }
}
async function handleGenerateScript(req, res, next) {
    try {
        await (0, anchorSeedService_js_1.ensurePermanentAnchorsAndVoices)();
        const { newsId, categoryId, headline, content, sourceName, sourceUrl, sourcePublishedAt, anchorMode = 'ANAYA', format = 'YOUTUBE_16_9', targetDurationSec = 60, scriptStyle = 'Regular News', } = req.body;
        if (!headline || !content) {
            res.status(400).json({ success: false, message: 'સમાચારનું શીર્ષક અને વિગત આવશ્યક છે.' });
            return;
        }
        let categoryName = 'ગુજરાત';
        if (categoryId) {
            const cat = await prisma_js_1.prisma.category.findUnique({ where: { id: categoryId } });
            if (cat)
                categoryName = cat.nameGu;
        }
        const generated = await (0, aiNewsWriterService_js_1.generateGujaratiBroadcastScript)({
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
        const anchor = await prisma_js_1.prisma.aiAnchor.findUnique({ where: { slug: anchorSlug } });
        const fullText = [generated.introGu, generated.scriptGu, generated.closingGu].join(' ');
        const dur = Number(targetDurationSec) || 60;
        const subtitles = (0, subtitleService_js_1.generateGujaratiSubtitles)(fullText, dur);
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
        const project = await prisma_js_1.prisma.aiVideoProject.create({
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
                speakerSegments: generated.speakerSegments,
                scriptStyle,
                llmProvider: generated.llmProviderUsed,
                anchorMode: anchorMode,
                anchorId: anchor?.id || null,
                format: format,
                targetDurationSec: dur,
                thumbnailUrl: anchor?.avatarUrl || '/uploads/anchors/anaya.jpg',
                subtitlesJson: subtitles,
                visualsJson: generated.suggestedVisuals,
                storyboardJson: storyboard,
                timelineTracksJson: timelineTracks,
                bgMusicEnabled: true,
                subtitleStyle: {
                    fontFamily: 'Noto Sans Gujarati',
                    fontSize: 20,
                    color: '#FFFFFF',
                    highlightColor: '#FFD600',
                    burnIn: true,
                },
                socialCaption: generated.socialCaption,
                socialHashtags: generated.socialHashtags,
                socialDescription: generated.scriptGu,
                status: client_1.AiVideoJobStatus.SCRIPT_GENERATED,
                progress: 25,
                createdById: req.user?.userId || null,
            },
            include: { anchor: true, voiceProfile: true },
        });
        res.status(201).json({ success: true, data: project });
    }
    catch (err) {
        next(err);
    }
}
async function handleGenerateAudio(req, res, next) {
    try {
        const { projectId, provider, voiceProfileId, speed, pitch, emotion } = req.body;
        const project = await prisma_js_1.prisma.aiVideoProject.findUnique({ where: { id: projectId } });
        if (!project) {
            res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
            return;
        }
        const fullNarration = [project.introGu, project.scriptGu, project.closingGu].filter(Boolean).join(' ');
        const gender = project.anchorMode === 'DHRUV' ? 'MALE' : 'FEMALE';
        let voiceProvider = provider;
        let voiceId = null;
        if (voiceProfileId) {
            const vp = await prisma_js_1.prisma.aiVoiceProfile.findUnique({ where: { id: voiceProfileId } });
            if (vp) {
                voiceProvider = vp.provider;
                voiceId = vp.providerVoiceId || vp.id;
            }
        }
        const result = await (0, ttsProviderService_js_1.generateGujaratiVoice)({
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
        const subtitles = (0, subtitleService_js_1.generateGujaratiSubtitles)(fullNarration, result.durationSec || project.targetDurationSec);
        const srtUrl = (0, subtitleService_js_1.saveSrtFile)(projectId, subtitles);
        const updated = await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: projectId },
            data: {
                audioUrl: result.audioUrl,
                audioDurationSec: result.durationSec,
                voiceProfileId: voiceProfileId || project.voiceProfileId,
                voiceSpeed: Number(speed) || project.voiceSpeed,
                voicePitch: Number(pitch) || project.voicePitch,
                voiceEmotion: emotion || project.voiceEmotion,
                subtitlesJson: subtitles,
                subtitleSrtUrl: srtUrl,
                status: client_1.AiVideoJobStatus.AUDIO_GENERATED,
                progress: 50,
                errorMessage: null,
            },
            include: { anchor: true, voiceProfile: true },
        });
        res.json({ success: true, message: result.message, data: updated });
    }
    catch (err) {
        next(err);
    }
}
async function handleGenerateVideo(req, res, next) {
    try {
        const { projectId, step = 'VIDEO_RENDER' } = req.body;
        const project = await prisma_js_1.prisma.aiVideoProject.findUnique({ where: { id: projectId } });
        if (!project) {
            res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
            return;
        }
        const job = await (0, aiVideoJobService_js_1.enqueueVideoRenderJob)(projectId, step);
        res.status(202).json({
            success: true,
            message: 'વિડિયો રેન્ડરિંગ જોબ કતારમાં ઉમેરાઈ ગયો છે.',
            data: job,
        });
    }
    catch (err) {
        next(err);
    }
}
async function getJobs(req, res, next) {
    try {
        const jobs = await prisma_js_1.prisma.aiVideoJob.findMany({
            include: {
                project: {
                    select: { id: true, headlineGu: true, anchorMode: true, format: true, status: true, progress: true },
                },
            },
            orderBy: { createdAt: 'desc' },
            take: 50,
        });
        res.json({ success: true, data: jobs });
    }
    catch (err) {
        next(err);
    }
}
async function getJobById(req, res, next) {
    try {
        const job = await prisma_js_1.prisma.aiVideoJob.findUnique({
            where: { id: req.params.id },
            include: { project: true },
        });
        if (!job) {
            res.status(404).json({ success: false, message: 'જોબ મળ્યો નથી' });
            return;
        }
        res.json({ success: true, data: job });
    }
    catch (err) {
        next(err);
    }
}
async function handleRetryJob(req, res, next) {
    try {
        const job = await (0, aiVideoJobService_js_1.retryVideoJob)(req.params.id);
        res.json({ success: true, message: 'જોબ ફરી શરૂ કરવામાં આવ્યો', data: job });
    }
    catch (err) {
        next(err);
    }
}
async function handleCancelJob(req, res, next) {
    try {
        const job = await (0, aiVideoJobService_js_1.cancelVideoJob)(req.params.id);
        res.json({ success: true, message: 'જોબ રદ કરવામાં આવ્યો', data: job });
    }
    catch (err) {
        next(err);
    }
}
async function getProjects(req, res, next) {
    try {
        const { status, anchorMode, format, categoryId } = req.query;
        const where = {};
        if (status)
            where.status = String(status);
        if (anchorMode)
            where.anchorMode = String(anchorMode);
        if (format)
            where.format = String(format);
        if (categoryId)
            where.categoryId = String(categoryId);
        const projects = await prisma_js_1.prisma.aiVideoProject.findMany({
            where,
            include: { anchor: true, voiceProfile: true },
            orderBy: { createdAt: 'desc' },
            take: 60,
        });
        res.json({ success: true, data: projects });
    }
    catch (err) {
        next(err);
    }
}
async function getProjectById(req, res, next) {
    try {
        const project = await prisma_js_1.prisma.aiVideoProject.findUnique({
            where: { id: req.params.id },
            include: { anchor: true, voiceProfile: true, jobs: { orderBy: { createdAt: 'desc' }, take: 5 } },
        });
        if (!project) {
            res.status(404).json({ success: false, message: 'વિડિયો પ્રોજેક્ટ મળ્યો નથી' });
            return;
        }
        res.json({ success: true, data: project });
    }
    catch (err) {
        next(err);
    }
}
async function updateProject(req, res, next) {
    try {
        const { id } = req.params;
        const body = req.body;
        const existing = await prisma_js_1.prisma.aiVideoProject.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
            return;
        }
        let anchorId = existing.anchorId;
        if (body.anchorMode && body.anchorMode !== existing.anchorMode) {
            const slug = body.anchorMode === 'DHRUV' ? 'dhruv' : 'anaya';
            const anchor = await prisma_js_1.prisma.aiAnchor.findUnique({ where: { slug } });
            if (anchor)
                anchorId = anchor.id;
        }
        const updated = await prisma_js_1.prisma.aiVideoProject.update({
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
                isSensitive: (0, aiNewsWriterService_js_1.detectSensitiveNews)(`${body.headlineGu || existing.headlineGu} ${body.scriptGu || existing.scriptGu}`),
            },
            include: { anchor: true, voiceProfile: true },
        });
        if (Array.isArray(updated.subtitlesJson)) {
            const srtUrl = (0, subtitleService_js_1.saveSrtFile)(id, updated.subtitlesJson);
            await prisma_js_1.prisma.aiVideoProject.update({ where: { id }, data: { subtitleSrtUrl: srtUrl } });
            updated.subtitleSrtUrl = srtUrl;
        }
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
}
async function deleteProject(req, res, next) {
    try {
        await prisma_js_1.prisma.aiVideoProject.delete({ where: { id: req.params.id } });
        res.json({ success: true, message: 'વિડિયો પ્રોજેક્ટ કાઢી નાખવામાં આવ્યો' });
    }
    catch (err) {
        next(err);
    }
}
async function approveProject(req, res, next) {
    try {
        const project = await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: req.params.id },
            data: {
                status: client_1.AiVideoJobStatus.APPROVED,
                approvedById: req.user?.userId || null,
                approvedAt: new Date(),
            },
            include: { anchor: true, voiceProfile: true },
        });
        await (0, auditService_js_1.logAuditAction)({
            userId: req.user?.userId,
            action: 'APPROVE_AI_VIDEO',
            targetType: 'AI_VIDEO_PROJECT',
            targetId: project.id,
            ipAddress: req.ip,
        });
        res.json({ success: true, message: 'વિડિયો સંપાદકીય રીતે મંજૂર થયો!', data: project });
    }
    catch (err) {
        next(err);
    }
}
async function publishProject(req, res, next) {
    try {
        const project = await prisma_js_1.prisma.aiVideoProject.findUnique({ where: { id: req.params.id } });
        if (!project) {
            res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
            return;
        }
        if (!project.videoUrl) {
            res.status(400).json({ success: false, message: 'પ્રકાશિત કરતા પહેલા MP4 વિડિયો રેન્ડર અથવા અપલોડ કરવો જરૂરી છે.' });
            return;
        }
        if (project.isSensitive && project.status !== client_1.AiVideoJobStatus.APPROVED && project.status !== client_1.AiVideoJobStatus.PUBLISHED) {
            res.status(400).json({
                success: false,
                message: 'આ સંવેદનશીલ સમાચાર છે. પ્રકાશિત કરતા પહેલા એડિટર મંજૂરી (Approve) ફરજિયાત છે.',
            });
            return;
        }
        const isReel = project.format === 'REELS_9_16' || project.format === 'SHORTS_9_16' || project.format === 'FACEBOOK_9_16';
        const videoRecord = await prisma_js_1.prisma.video.create({
            data: {
                title: project.headlineGu,
                titleGu: project.headlineGu,
                slug: (0, slugify_js_1.generateSlug)(project.headlineGu),
                description: project.socialDescription || project.scriptGu || '',
                videoSource: client_1.VideoSource.DIRECT_UPLOAD,
                videoUrl: project.videoUrl,
                videoFile: project.videoUrl,
                thumbnailUrl: project.thumbnailUrl,
                authorId: req.user?.userId || null,
                duration: `0:${String(project.audioDurationSec || project.targetDurationSec || 60).padStart(2, '0')}`,
                isReel,
                showOnHome: true,
                showOnVideos: !isReel,
                showOnReels: isReel,
                status: client_1.NewsStatus.PUBLISHED,
                publishedAt: new Date(),
            },
        });
        const updated = await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: project.id },
            data: {
                status: client_1.AiVideoJobStatus.PUBLISHED,
                publishedAt: new Date(),
                publishedVideoId: videoRecord.id,
            },
            include: { anchor: true, voiceProfile: true },
        });
        await (0, auditService_js_1.logAuditAction)({
            userId: req.user?.userId,
            action: 'PUBLISH_AI_VIDEO',
            targetType: 'AI_VIDEO_PROJECT',
            targetId: project.id,
            details: { publishedVideoId: videoRecord.id },
            ipAddress: req.ip,
        });
        res.json({ success: true, message: 'AI વિડિયો BN News પોર્ટલ પર પ્રકાશિત થયો!', data: updated });
    }
    catch (err) {
        next(err);
    }
}
async function uploadManualMediaForProject(req, res, next) {
    try {
        const { id } = req.params;
        const kind = String(req.body.kind || 'audio'); // 'audio' | 'video' | 'raw_footage'
        if (!req.file) {
            res.status(400).json({ success: false, message: 'ફાઇલ પસંદ કરો' });
            return;
        }
        let subDir = 'ai-audio';
        if (kind === 'video')
            subDir = 'ai-videos';
        else if (kind === 'raw_footage')
            subDir = 'ai-videos/raw';
        const destDir = path_1.default.join(process.cwd(), 'uploads', subDir);
        if (!fs_1.default.existsSync(destDir))
            fs_1.default.mkdirSync(destDir, { recursive: true });
        const ext = path_1.default.extname(req.file.originalname || '') || (kind === 'audio' ? '.mp3' : '.mp4');
        const destName = `manual_${id}_${Date.now()}${ext}`;
        fs_1.default.renameSync(req.file.path, path_1.default.join(destDir, destName));
        const relUrl = `/uploads/${subDir}/${destName}`;
        let data;
        if (kind === 'video') {
            data = { videoUrl: relUrl, status: client_1.AiVideoJobStatus.READY_FOR_REVIEW, progress: 100 };
        }
        else if (kind === 'raw_footage') {
            // Store raw B-roll footage URL; actual generation happens on next render
            data = { rawFootageUrl: relUrl };
        }
        else {
            data = { audioUrl: relUrl, status: client_1.AiVideoJobStatus.AUDIO_GENERATED, progress: 50 };
        }
        const updated = await prisma_js_1.prisma.aiVideoProject.update({
            where: { id },
            data,
            include: { anchor: true, voiceProfile: true },
        });
        res.json({ success: true, message: 'ફાઇલ સફળતાપૂર્વક અપલોડ થઈ ગઈ!', relUrl, data: updated });
    }
    catch (err) {
        next(err);
    }
}
async function getAnchors(req, res, next) {
    try {
        await (0, anchorSeedService_js_1.ensurePermanentAnchorsAndVoices)();
        const anchors = await prisma_js_1.prisma.aiAnchor.findMany({ orderBy: { gender: 'asc' } });
        res.json({ success: true, data: anchors });
    }
    catch (err) {
        next(err);
    }
}
async function updateAnchor(req, res, next) {
    try {
        const { id } = req.params;
        const updated = await prisma_js_1.prisma.aiAnchor.update({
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
    }
    catch (err) {
        next(err);
    }
}
async function getVoices(req, res, next) {
    try {
        await (0, anchorSeedService_js_1.ensurePermanentAnchorsAndVoices)();
        const voices = await (0, voiceCloneService_js_1.listVoiceProfiles)();
        res.json({ success: true, data: voices });
    }
    catch (err) {
        next(err);
    }
}
async function handleCloneVoice(req, res, next) {
    try {
        let sampleUrl = req.body.sampleUrl;
        if (req.file) {
            const voicesDir = path_1.default.join(process.cwd(), 'uploads', 'voices');
            if (!fs_1.default.existsSync(voicesDir))
                fs_1.default.mkdirSync(voicesDir, { recursive: true });
            const ext = path_1.default.extname(req.file.originalname || '') || '.webm';
            const destName = `voice_sample_${Date.now()}${ext}`;
            fs_1.default.renameSync(req.file.path, path_1.default.join(voicesDir, destName));
            sampleUrl = `/uploads/voices/${destName}`;
        }
        if (!sampleUrl) {
            res.status(400).json({ success: false, message: 'ઓડિયો સેમ્પલ ફાઇલ (10-30 સેકન્ડ) આવશ્યક છે.' });
            return;
        }
        const profile = await (0, voiceCloneService_js_1.createClonedVoiceProfile)({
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
    }
    catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
}
async function handleTestVoice(req, res, next) {
    try {
        const result = await (0, voiceCloneService_js_1.testVoiceProfile)(req.params.id, req.body.text);
        res.status(result.success ? 200 : 400).json(result);
    }
    catch (err) {
        next(err);
    }
}
async function handleDeleteVoice(req, res, next) {
    try {
        await (0, voiceCloneService_js_1.deleteVoiceProfile)(req.params.id, req.user?.userId, req.ip);
        res.json({ success: true, message: 'વોઇસ પ્રોફાઇલ ડિલીટ થઈ' });
    }
    catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
}
async function getProvidersConfig(req, res, next) {
    try {
        const config = await (0, providerSettingsService_js_1.getSafeProviderConfigForClient)();
        res.json({ success: true, data: config });
    }
    catch (err) {
        next(err);
    }
}
async function saveProvidersConfig(req, res, next) {
    try {
        await (0, providerSettingsService_js_1.updateProviderConfig)(req.body);
        await (0, auditService_js_1.logAuditAction)({
            userId: req.user?.userId,
            action: 'UPDATE_AI_VIDEO_PROVIDERS',
            targetType: 'SETTINGS',
            ipAddress: req.ip,
        });
        const safe = await (0, providerSettingsService_js_1.getSafeProviderConfigForClient)();
        res.json({ success: true, message: 'AI Video Provider સેટિંગ્સ સેવ થઈ ગયા!', data: safe });
    }
    catch (err) {
        next(err);
    }
}
async function getProvidersHealthStatus(req, res, next) {
    try {
        const health = await (0, providerSettingsService_js_1.checkProvidersHealth)();
        const ttsCap = await (0, ttsProviderService_js_1.checkTtsCapabilities)(req.query.ttsProvider);
        res.json({ success: true, data: { health, ttsCapability: ttsCap } });
    }
    catch (err) {
        next(err);
    }
}
async function downloadSubtitleSrt(req, res, next) {
    try {
        const project = await prisma_js_1.prisma.aiVideoProject.findUnique({ where: { id: req.params.id } });
        if (!project) {
            res.status(404).json({ success: false, message: 'પ્રોજેક્ટ મળ્યો નથી' });
            return;
        }
        const cues = project.subtitlesJson || [];
        const srtUrl = project.subtitleSrtUrl || (0, subtitleService_js_1.saveSrtFile)(project.id, cues);
        const absPath = path_1.default.join(process.cwd(), srtUrl.replace(/^\//, ''));
        if (!fs_1.default.existsSync(absPath)) {
            res.status(404).json({ success: false, message: 'SRT ફાઇલ ઉપલબ્ધ નથી' });
            return;
        }
        res.download(absPath, `bn_news_${project.id}.srt`);
    }
    catch (err) {
        next(err);
    }
}
async function validateGoogleProvider(req, res, next) {
    try {
        const result = await (0, googleVideoService_js_1.validateGoogleVideoConnection)();
        res.json({ success: result.connected, data: result });
    }
    catch (err) {
        next(err);
    }
}
async function getGoogleDiagnostics(req, res, next) {
    try {
        const data = await (0, googleVideoService_js_1.getGoogleVideoDiagnostics)();
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
}
async function testGoogleVideoGeneration(req, res, next) {
    try {
        const testDir = path_1.default.join(process.cwd(), 'uploads', 'ai-tmp');
        if (!fs_1.default.existsSync(testDir))
            fs_1.default.mkdirSync(testDir, { recursive: true });
        const outPath = path_1.default.join(testDir, `google_video_test_${Date.now()}.mp4`);
        const testPrompt = req.body.prompt ||
            'A professional blue television newsroom. Realistic broadcast video. Subtle camera movement. Professional studio lighting. No static slideshow. 16:9. 5 seconds.';
        const result = await (0, googleVideoService_js_1.generateGoogleVeoClip)({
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
        const pubDir = path_1.default.join(process.cwd(), 'uploads', 'ai-videos');
        if (!fs_1.default.existsSync(pubDir))
            fs_1.default.mkdirSync(pubDir, { recursive: true });
        fs_1.default.renameSync(outPath, path_1.default.join(pubDir, pubName));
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
    }
    catch (err) {
        next(err);
    }
}
async function testStandardGujaratiVoice(req, res, next) {
    try {
        const gender = req.body.gender === 'MALE' ? 'MALE' : 'FEMALE';
        const rawText = req.body.text ||
            'નમસ્કાર, તમે જોઈ રહ્યા છો BN News ગુજરાતી. આજે ગુજરાત અને દેશભરના મહત્વના સમાચાર સાથે અમે તમારી સમક્ષ હાજર છીએ. ચાલો જાણીએ આજના મુખ્ય સમાચાર.';
        const normalized = (0, aiNewsWriterService_js_2.optimizeForGujaratiSpeech)(rawText);
        const result = await (0, ttsProviderService_js_1.generateGujaratiVoice)({
            text: normalized,
            gender,
            provider: req.body.provider || 'EDGE_NEURAL_TTS',
            speed: Number(req.body.speed) || 1.0,
            pitch: Number(req.body.pitch) || 1.0,
            projectId: `voice_test_${gender.toLowerCase()}`,
        });
        res.status(result.success ? 200 : 400).json(result);
    }
    catch (err) {
        next(err);
    }
}
