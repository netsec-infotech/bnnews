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
    // Run asynchronously without blocking HTTP request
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
async function processVideoJob(jobId, projectId, step) {
    try {
        await (0, anchorSeedService_js_1.ensurePermanentAnchorsAndVoices)();
        const project = await prisma_js_1.prisma.aiVideoProject.findUnique({
            where: { id: projectId },
            include: { anchor: true, voiceProfile: true },
        });
        if (!project)
            throw new Error('પ્રોજેક્ટ મળ્યો નથી');
        if (await isCancelled(jobId))
            return;
        const fullNarration = [project.introGu, project.scriptGu, project.closingGu].filter(Boolean).join(' ');
        let audioUrl = project.audioUrl;
        let durationSec = project.audioDurationSec || project.targetDurationSec || 60;
        // Step 1: Generate Audio if needed and not already uploaded/generated
        if ((step === 'AUDIO' || step === 'FULL_PIPELINE') && !audioUrl) {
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
                throw new Error(tts.message);
            }
            audioUrl = tts.audioUrl;
            durationSec = tts.durationSec || durationSec;
            await prisma_js_1.prisma.aiVideoProject.update({
                where: { id: projectId },
                data: {
                    audioUrl,
                    audioDurationSec: durationSec,
                    status: client_1.AiVideoJobStatus.AUDIO_GENERATED,
                    progress: 50,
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
        // Step 2: Generate Gujarati Subtitles (.srt + JSON)
        await prisma_js_1.prisma.aiVideoJob.update({ where: { id: jobId }, data: { progress: 65 } });
        await prisma_js_1.prisma.aiVideoProject.update({ where: { id: projectId }, data: { status: client_1.AiVideoJobStatus.RENDERING, progress: 65 } });
        const cues = Array.isArray(project.subtitlesJson) && project.subtitlesJson.length > 0
            ? project.subtitlesJson
            : (0, subtitleService_js_1.generateGujaratiSubtitles)(fullNarration, durationSec);
        const srtUrl = (0, subtitleService_js_1.saveSrtFile)(projectId, cues);
        await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: projectId },
            data: {
                subtitlesJson: cues,
                subtitleSrtUrl: srtUrl,
                progress: 75,
            },
        });
        if (await isCancelled(jobId))
            return;
        // Step 3: Render MP4 Video
        const anchorImg = project.anchor?.avatarUrl ||
            (project.anchorMode === 'DHRUV' ? '/uploads/anchors/dhruv.jpg' : '/uploads/anchors/anaya.jpg');
        const subStyle = project.subtitleStyle || {};
        const render = await (0, videoRenderService_js_1.renderAiNewsVideo)({
            projectId,
            anchorImageUrl: anchorImg,
            audioUrl,
            subtitleSrtUrl: srtUrl,
            format: project.format,
            durationSec,
            burnInSubtitles: subStyle.burnIn !== false,
        });
        if (!render.success) {
            throw new Error(render.message);
        }
        await prisma_js_1.prisma.aiVideoProject.update({
            where: { id: projectId },
            data: {
                videoUrl: render.videoUrl,
                thumbnailUrl: render.thumbnailUrl || project.thumbnailUrl || anchorImg,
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
                completedAt: new Date(),
            },
        });
    }
    catch (err) {
        const msg = err?.message || 'વિડિયો પ્રોસેસિંગમાં ભૂલ આવી';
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
