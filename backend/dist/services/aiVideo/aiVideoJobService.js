"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enqueueVideoRenderJob = enqueueVideoRenderJob;
exports.cancelVideoJob = cancelVideoJob;
exports.retryVideoJob = retryVideoJob;
const prisma_js_1 = require("../../config/prisma.js");
const client_1 = require("@prisma/client");
const anchorSeedService_js_1 = require("./anchorSeedService.js");
const ttsProviderService_js_1 = require("./ttsProviderService.js");
const subtitleService_js_1 = require("./subtitleService.js");
const videoRenderService_js_1 = require("./videoRenderService.js");
const aiNewsWriterService_js_1 = require("./aiNewsWriterService.js");
const cancelledJobIds = new Set();
async function enqueueVideoRenderJob(projectId, step = 'FULL_PIPELINE') {
    const job = await prisma_js_1.prisma.aiVideoJob.create({
        data: {
            projectId,
            step,
            status: client_1.AiVideoJobStatus.VIDEO_PROCESSING,
            progress: 10,
            startedAt: new Date(),
        },
    });
    await prisma_js_1.prisma.aiVideoProject.update({
        where: { id: projectId },
        data: { status: client_1.AiVideoJobStatus.VIDEO_PROCESSING, progress: 15, errorMessage: null },
    });
    setImmediate(() => {
        processVideoJob(job.id, projectId, step).catch((err) => {
            console.error('AI Video Job background error:', err);
        });
    });
    return job;
}
async function isCancelled(jobId) {
    if (cancelledJobIds.has(jobId))
        return true;
    const row = await prisma_js_1.prisma.aiVideoJob.findUnique({ where: { id: jobId }, select: { status: true } });
    return row?.status === client_1.AiVideoJobStatus.CANCELLED;
}
async function appendLog(projectId, stepLabel, status, detail) {
    try {
        const p = await prisma_js_1.prisma.aiVideoProject.findUnique({ where: { id: projectId }, select: { generationLogsJson: true } });
        const logs = Array.isArray(p?.generationLogsJson) ? [...p.generationLogsJson] : [];
        logs.push({ ts: new Date().toISOString(), step: stepLabel, status, detail });
        await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: projectId },
            data: { generationLogsJson: logs },
        });
    }
    catch {
        // non-fatal
    }
}
async function processVideoJob(jobId, projectId, step) {
    try {
        await (0, anchorSeedService_js_1.ensurePermanentAnchorsAndVoices)();
        const project = await prisma_js_1.prisma.aiVideoProject.findUnique({
            where: { id: projectId },
            include: { anchor: true, voiceProfile: true },
        });
        if (!project)
            throw new Error('પ્રોજેક્ટ મળ્યો નથી');
        let articleImageUrl = null;
        if (project.newsId) {
            const news = await prisma_js_1.prisma.news.findUnique({ where: { id: project.newsId }, select: { featuredImage: true } });
            articleImageUrl = news?.featuredImage || null;
        }
        if (await isCancelled(jobId))
            return;
        const fullNarration = [project.introGu, project.scriptGu, project.closingGu].filter(Boolean).join(' ');
        let audioUrl = project.audioUrl;
        let durationSec = project.audioDurationSec || project.targetDurationSec || 60;
        // STEP 4: Anchor Gujarati Audio Generation
        if ((step === 'AUDIO' || step === 'FULL_PIPELINE' || !audioUrl) && !audioUrl) {
            await appendLog(projectId, 'STEP 4 — ANCHOR AUDIO', 'OK', 'ગુજરાતી વોઇસ જનરેશન શરૂ થઈ રહ્યું છે...');
            await prisma_js_1.prisma.aiVideoJob.update({ where: { id: jobId }, data: { progress: 30 } });
            await prisma_js_1.prisma.aiVideoProject.update({ where: { id: projectId }, data: { progress: 30 } });
            const gender = project.anchorMode === 'DHRUV' ? 'MALE' : 'FEMALE';
            const tts = await (0, ttsProviderService_js_1.generateGujaratiVoice)({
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
            await prisma_js_1.prisma.aiVideoProject.update({
                where: { id: projectId },
                data: {
                    audioUrl,
                    audioDurationSec: durationSec,
                    status: client_1.AiVideoJobStatus.AUDIO_GENERATED,
                    progress: 45,
                },
            });
        }
        if (step === 'AUDIO') {
            await prisma_js_1.prisma.aiVideoJob.update({
                where: { id: jobId },
                data: { status: client_1.AiVideoJobStatus.AUDIO_GENERATED, progress: 100, completedAt: new Date() },
            });
            return;
        }
        if (await isCancelled(jobId))
            return;
        // STEP 8: Gujarati Subtitles
        await prisma_js_1.prisma.aiVideoJob.update({ where: { id: jobId }, data: { progress: 60 } });
        await prisma_js_1.prisma.aiVideoProject.update({ where: { id: projectId }, data: { status: client_1.AiVideoJobStatus.RENDERING, progress: 60 } });
        const cues = Array.isArray(project.subtitlesJson) && project.subtitlesJson.length > 0
            ? project.subtitlesJson
            : (0, subtitleService_js_1.generateGujaratiSubtitles)(fullNarration, durationSec);
        const srtUrl = (0, subtitleService_js_1.saveSrtFile)(projectId, cues);
        await appendLog(projectId, 'STEP 8 — SUBTITLES', 'OK', `${cues.length} ગુજરાતી સબટાઇટલ ક્યૂ તૈયાર`);
        await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: projectId },
            data: {
                subtitlesJson: cues,
                subtitleSrtUrl: srtUrl,
                progress: 70,
            },
        });
        if (await isCancelled(jobId))
            return;
        // STEP 5-12: Lip-Sync → (or) Manual FFmpeg Broadcast + News Footage + Assembly + Audio Mixing + Quality Control
        await appendLog(projectId, 'STEP 9 — VIDEO ASSEMBLY', 'OK', 'Intro, Anchor Video / Manual Broadcast, B-Roll, Audio Mix અને Subtitles એસેમ્બલ થઈ રહ્યા છે...');
        const anchorImg = project.anchor?.avatarUrl ||
            (project.anchorMode === 'DHRUV' ? '/uploads/anchors/dhruv.jpg' : '/uploads/anchors/anaya.jpg');
        const subStyle = project.subtitleStyle || {};
        const locationGu = (0, aiNewsWriterService_js_1.extractLocationGu)(`${project.headlineGu} ${project.scriptGu || ''}`);
        const render = await (0, videoRenderService_js_1.renderAiNewsVideo)({
            projectId,
            headlineGu: project.headlineGu,
            breakingHeadlineGu: project.breakingHeadlineGu,
            locationGu,
            anchorGender: project.anchorMode === 'DHRUV' ? 'MALE' : 'FEMALE',
            anchorName: project.anchorMode === 'DHRUV' ? 'ધ્રુવ (Dhruv)' : 'અનાયા (Anaya)',
            scriptExcerpt: project.scriptGu || project.headlineGu,
            anchorImageUrl: anchorImg,
            uploadedAnchorVideoUrl: project.uploadedAnchorVideoUrl || null,
            rawFootageUrl: project.rawFootageUrl || null,
            audioUrl,
            subtitleSrtUrl: srtUrl,
            articleImageUrl,
            format: project.format,
            durationSec,
            burnInSubtitles: subStyle.burnIn !== false,
            bgMusicEnabled: project.bgMusicEnabled !== false,
            allowManualFallback: true, // Auto-fall back to FFmpeg broadcast pipeline
        });
        if (!render.success) {
            await appendLog(projectId, 'STEP 11 — QUALITY CHECK', 'ERR', render.message);
            if (render.qcReport) {
                await prisma_js_1.prisma.aiVideoProject.update({
                    where: { id: projectId },
                    data: { qcReportJson: render.qcReport },
                });
            }
            throw new Error(render.message);
        }
        await appendLog(projectId, 'STEP 11 — QUALITY CHECK', 'OK', render.message);
        await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: projectId },
            data: {
                videoUrl: render.videoUrl,
                thumbnailUrl: render.thumbnailUrl || project.thumbnailUrl || anchorImg,
                lipSyncProvider: render.lipSyncProvider || (render.usedManualFallback ? 'MANUAL_FFMPEG_BROADCAST' : 'FFMPEG_AUDIO_REACTIVE_ANCHOR'),
                qcReportJson: render.qcReport || null,
                audioDurationSec: render.qcReport?.durationSec ? Math.round(render.qcReport.durationSec) : durationSec,
                status: client_1.AiVideoJobStatus.READY_FOR_REVIEW,
                progress: 100,
                errorMessage: null,
            },
        });
        await prisma_js_1.prisma.aiVideoJob.update({
            where: { id: jobId },
            data: {
                status: client_1.AiVideoJobStatus.READY_FOR_REVIEW,
                progress: 100,
                metadata: render.qcReport || undefined,
                completedAt: new Date(),
            },
        });
    }
    catch (err) {
        const msg = err?.message || 'વિડિયો પ્રોસેસિંગમાં ભૂલ આવી';
        await appendLog(projectId, 'PIPELINE_ERROR', 'ERR', msg);
        await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: projectId },
            data: { status: client_1.AiVideoJobStatus.FAILED, errorMessage: msg },
        });
        await prisma_js_1.prisma.aiVideoJob.update({
            where: { id: jobId },
            data: { status: client_1.AiVideoJobStatus.FAILED, errorLog: msg, completedAt: new Date() },
        });
    }
}
async function cancelVideoJob(jobId) {
    cancelledJobIds.add(jobId);
    const job = await prisma_js_1.prisma.aiVideoJob.update({
        where: { id: jobId },
        data: { status: client_1.AiVideoJobStatus.CANCELLED, completedAt: new Date() },
    });
    await prisma_js_1.prisma.aiVideoProject.update({
        where: { id: job.projectId },
        data: { status: client_1.AiVideoJobStatus.CANCELLED },
    });
    return job;
}
async function retryVideoJob(jobId) {
    const oldJob = await prisma_js_1.prisma.aiVideoJob.findUnique({ where: { id: jobId } });
    if (!oldJob)
        throw new Error('જોબ મળ્યો નથી');
    return enqueueVideoRenderJob(oldJob.projectId, oldJob.step || 'FULL_PIPELINE');
}
