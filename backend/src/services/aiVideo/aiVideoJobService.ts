import { prisma } from '../../config/prisma.js';
import { AiVideoJobStatus } from '@prisma/client';
import { ensurePermanentAnchorsAndVoices } from './anchorSeedService.js';
import { generateGujaratiVoice } from './ttsProviderService.js';
import { generateGujaratiSubtitles, saveSrtFile } from './subtitleService.js';
import { renderAiNewsVideo } from './videoRenderService.js';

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

  // Run asynchronously without blocking HTTP request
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

async function processVideoJob(jobId: string, projectId: string, step: string) {
  try {
    await ensurePermanentAnchorsAndVoices();
    const project = await prisma.aiVideoProject.findUnique({
      where: { id: projectId },
      include: { anchor: true, voiceProfile: true },
    });
    if (!project) throw new Error('પ્રોજેક્ટ મળ્યો નથી');

    if (await isCancelled(jobId)) return;

    const fullNarration = [project.introGu, project.scriptGu, project.closingGu].filter(Boolean).join(' ');
    let audioUrl = project.audioUrl;
    let durationSec = project.audioDurationSec || project.targetDurationSec || 60;

    // Step 1: Generate Audio if needed and not already uploaded/generated
    if ((step === 'AUDIO' || step === 'FULL_PIPELINE') && !audioUrl) {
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
        throw new Error(tts.message);
      }

      audioUrl = tts.audioUrl;
      durationSec = tts.durationSec || durationSec;

      await prisma.aiVideoProject.update({
        where: { id: projectId },
        data: {
          audioUrl,
          audioDurationSec: durationSec,
          status: AiVideoJobStatus.AUDIO_GENERATED,
          progress: 50,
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

    // Step 2: Generate Gujarati Subtitles (.srt + JSON)
    await prisma.aiVideoJob.update({ where: { id: jobId }, data: { progress: 65 } });
    await prisma.aiVideoProject.update({ where: { id: projectId }, data: { status: AiVideoJobStatus.RENDERING, progress: 65 } });

    const cues = Array.isArray(project.subtitlesJson) && (project.subtitlesJson as any[]).length > 0
      ? (project.subtitlesJson as any[])
      : generateGujaratiSubtitles(fullNarration, durationSec);
    const srtUrl = saveSrtFile(projectId, cues);

    await prisma.aiVideoProject.update({
      where: { id: projectId },
      data: {
        subtitlesJson: cues as any,
        subtitleSrtUrl: srtUrl,
        progress: 75,
      },
    });

    if (await isCancelled(jobId)) return;

    // Step 3: Render MP4 Video
    const anchorImg =
      project.anchor?.avatarUrl ||
      (project.anchorMode === 'DHRUV' ? '/uploads/anchors/dhruv.jpg' : '/uploads/anchors/anaya.jpg');

    const subStyle = (project.subtitleStyle as any) || {};
    const render = await renderAiNewsVideo({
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

    await prisma.aiVideoProject.update({
      where: { id: projectId },
      data: {
        videoUrl: render.videoUrl,
        thumbnailUrl: render.thumbnailUrl || project.thumbnailUrl || anchorImg,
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
        completedAt: new Date(),
      },
    });
  } catch (err: any) {
    const msg = err?.message || 'વિડિયો પ્રોસેસિંગમાં ભૂલ આવી';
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
