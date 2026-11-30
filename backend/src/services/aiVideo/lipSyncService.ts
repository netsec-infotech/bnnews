import fs from 'fs';
import path from 'path';
import axios from 'axios';
import FormData from 'form-data';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { getFfmpegPath, getProviderConfig } from './providerSettingsService.js';
import { probeAudioDurationSec } from './ttsProviderService.js';

const execFileAsync = promisify(execFile);

export interface LipSyncInput {
  anchorImagePath: string;
  audioPath: string;
  outVideoPath: string;
  width: number;
  height: number;
  fps?: number;
  headlineGu?: string;
  anchorNameGu?: string;
}

export interface LipSyncResult {
  success: boolean;
  providerUsed: string;
  durationSec: number;
  message: string;
}

/**
 * Modular AI Lip-Sync Pipeline:
 * 1. Tries MuseTalk / Wav2Lip / SadTalker HTTP server if configured and healthy.
 * 2. Falls back to FFmpeg Audio-Reactive Talking Anchor Synthesis (studio camera motion +
 *    real-time audio-driven voice waveform bar + animated broadcast framing — never a static photo).
 */
export async function generateTalkingAnchorClip(input: LipSyncInput): Promise<LipSyncResult> {
  const cfg = await getProviderConfig();
  const fps = input.fps || 30;
  const durationSec = Math.max(3, await probeAudioDurationSec(input.audioPath));

  // Priority 1: Remote/Local MuseTalk or Wav2Lip Server
  if (cfg.musetalkUrl) {
    try {
      const form = new FormData();
      form.append('image', fs.createReadStream(input.anchorImagePath));
      form.append('audio', fs.createReadStream(input.audioPath));
      const res = await axios.post(`${cfg.musetalkUrl.replace(/\/$/, '')}/lipsync`, form, {
        headers: form.getHeaders(),
        responseType: 'arraybuffer',
        timeout: 180000,
      });
      if (res.data && res.data.byteLength > 10000) {
        fs.writeFileSync(input.outVideoPath, Buffer.from(res.data));
        return {
          success: true,
          providerUsed: 'MUSETALK_AI_LIPSYNC',
          durationSec,
          message: 'MuseTalk AI Lip-Sync સફળતાપૂર્વક પૂર્ણ થયું.',
        };
      }
    } catch {
      // Fallback gracefully to Audio-Reactive Studio Anchor below
    }
  }

  // Priority 2: FFmpeg Audio-Reactive Talking Anchor Synthesis
  // Combines subtle studio zoompan motion on the permanent anchor portrait +
  // live audio-synchronized voice waveform bar driven by the Gujarati narration MP3.
  const ffmpeg = getFfmpegPath();
  const frames = Math.ceil(durationSec * fps);
  const waveW = Math.round(input.width * 0.28);
  const waveH = Math.round(input.height * 0.06);
  const waveX = Math.round(input.width * 0.04);
  const waveY = Math.round(input.height * 0.78);

  const filterComplex = [
    `[0:v]scale=${input.width * 2}:${input.height * 2}:force_original_aspect_ratio=increase,crop=${input.width * 2}:${input.height * 2},zoompan=z='min(zoom+0.0004,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${input.width}x${input.height}:fps=${fps},setsar=1[bg]`,
    `[1:a]aformat=channel_layouts=mono,showwaves=s=${waveW}x${waveH}:mode=cline:colors=#ED1C2E|#FFFFFF:rate=${fps}[waves]`,
    `[bg][waves]overlay=x=${waveX}:y=${waveY}:shortest=1,format=yuv420p[vout]`,
  ].join(';');

  try {
    await execFileAsync(
      ffmpeg,
      [
        '-y',
        '-loop',
        '1',
        '-i',
        input.anchorImagePath,
        '-i',
        input.audioPath,
        '-filter_complex',
        filterComplex,
        '-map',
        '[vout]',
        '-map',
        '1:a',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-r',
        String(fps),
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-ar',
        '44100',
        '-ac',
        '2',
        '-t',
        String(durationSec),
        input.outVideoPath,
      ],
      { timeout: 180000 }
    );

    if (!fs.existsSync(input.outVideoPath) || fs.statSync(input.outVideoPath).size < 5000) {
      throw new Error('ટૉકિંગ એન્કર ક્લિપ ખાલી બની.');
    }

    return {
      success: true,
      providerUsed: 'FFMPEG_AUDIO_REACTIVE_ANCHOR',
      durationSec,
      message: 'ઓડિયો-સિંક્રોનાઇઝ્ડ એન્કર વિડિયો સફળતાપૂર્વક તૈયાર થયો.',
    };
  } catch (err: any) {
    return {
      success: false,
      providerUsed: 'FAILED',
      durationSec: 0,
      message: `એન્કર લિપ-સિંક નિષ્ફળ: ${err.message}`,
    };
  }
}
