import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { checkFfmpegAvailable, getFfmpegPath } from './providerSettingsService.js';
import { generateTalkingAnchorClip, analyzeVideoMotion } from './lipSyncService.js';
import { validateFinalBroadcastMp4, QcReport, CheckStatus } from './qualityControlService.js';
import { probeAudioDurationSec } from './ttsProviderService.js';

const execFileAsync = promisify(execFile);
const VIDEO_DIR = path.join(process.cwd(), 'uploads', 'ai-videos');
const TMP_DIR = path.join(process.cwd(), 'uploads', 'ai-tmp');

export interface RenderVideoInput {
  projectId: string;
  headlineGu: string;
  breakingHeadlineGu?: string | null;
  locationGu?: string | null;
  anchorGender?: 'FEMALE' | 'MALE';
  scriptExcerpt?: string;
  anchorImageUrl: string;
  uploadedAnchorVideoUrl?: string | null;
  audioUrl?: string | null;
  subtitleSrtUrl?: string | null;
  articleImageUrl?: string | null;
  format: 'YOUTUBE_16_9' | 'REELS_9_16' | 'SHORTS_9_16' | 'FACEBOOK_16_9' | 'FACEBOOK_9_16';
  durationSec: number;
  burnInSubtitles?: boolean;
  bgMusicEnabled?: boolean;
}

export interface RenderVideoResult {
  success: boolean;
  videoUrl?: string;
  thumbnailUrl?: string;
  lipSyncProvider?: string;
  qcReport?: QcReport;
  message: string;
}

function getResolution(format: RenderVideoInput['format']): { width: number; height: number } {
  if (format === 'REELS_9_16' || format === 'SHORTS_9_16' || format === 'FACEBOOK_9_16') {
    return { width: 1080, height: 1920 };
  }
  return { width: 1920, height: 1080 };
}

function resolveLocalUpload(relOrAbs?: string | null): string | null {
  if (!relOrAbs) return null;
  if (relOrAbs.startsWith('/uploads/')) {
    const p = path.join(process.cwd(), relOrAbs.replace(/^\//, ''));
    return fs.existsSync(p) ? p : null;
  }
  return fs.existsSync(relOrAbs) ? relOrAbs : null;
}

async function ensureVisualImage(urlOrPath: string | null | undefined, fallbackPath: string, tmpOut: string): Promise<string> {
  const local = resolveLocalUpload(urlOrPath);
  if (local) return local;
  if (urlOrPath && urlOrPath.startsWith('http')) {
    try {
      const res = await axios.get(urlOrPath, { responseType: 'arraybuffer', timeout: 10000 });
      if (res.data && res.data.byteLength > 2000) {
        fs.writeFileSync(tmpOut, Buffer.from(res.data));
        return tmpOut;
      }
    } catch {
      // fallback below
    }
  }
  return fallbackPath;
}

function escapeDrawtext(txt: string): string {
  return (txt || '')
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/%/g, '\\%')
    .slice(0, 90);
}

/**
 * 3.5-second Animated Broadcast Opening Intro (BN News Gujarati Logo + Newsroom Chime)
 */
async function generateIntroClip(
  ffmpeg: string,
  logoPath: string,
  outPath: string,
  width: number,
  height: number,
  fps = 30
): Promise<void> {
  const fontPath = path.join(process.cwd(), 'assets', 'fonts', 'NotoSansGujarati-Bold.ttf');
  const escapedFont = fontPath.replace(/\\/g, '/').replace(/:/g, '\\:');
  const hasLogo = fs.existsSync(logoPath);

  const inputs = ['-y', '-f', 'lavfi', '-i', `color=c=#0E1A4A:s=${width}x${height}:d=3.5:r=${fps}`, '-f', 'lavfi', '-i', 'sine=frequency=587.33:duration=0.45,apad=pad_dur=3.05'];
  if (hasLogo) inputs.push('-loop', '1', '-t', '3.5', '-i', logoPath);

  const drawText = fs.existsSync(fontPath)
    ? `,drawtext=fontfile='${escapedFont}':text='LIVE 24x7 NEWS BULLETIN':fontcolor=#FFD600:fontsize=${Math.round(width * 0.024)}:x=(w-text_w)/2:y=h*0.72`
    : '';

  const filterComplex = hasLogo
    ? `[2:v]scale=${Math.round(width * 0.22)}:-1[lg];[0:v][lg]overlay=x=(W-w)/2:y=(H-h)/2-30,drawbox=x=0:y=ih-16:w=iw:h=16:color=#ED1C2E:t=fill${drawText},fade=t=in:st=0:d=0.4,fade=t=out:st=3.0:d=0.5,format=yuv420p[vout]`
    : `[0:v]drawbox=x=0:y=ih-16:w=iw:h=16:color=#ED1C2E:t=fill${drawText},fade=t=in:st=0:d=0.4,fade=t=out:st=3.0:d=0.5,format=yuv420p[vout]`;

  await execFileAsync(
    ffmpeg,
    [
      ...inputs,
      '-filter_complex',
      filterComplex,
      '-map',
      '[vout]',
      '-map',
      '1:a',
      '-af',
      'volume=0.25,afade=t=out:st=0.3:d=0.4',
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
      '3.5',
      outPath,
    ],
    { timeout: 60000 }
  );
}

/**
 * 3-second Branded Closing Outro
 */
async function generateOutroClip(
  ffmpeg: string,
  logoPath: string,
  outPath: string,
  width: number,
  height: number,
  fps = 30
): Promise<void> {
  const fontPath = path.join(process.cwd(), 'assets', 'fonts', 'NotoSansGujarati-Bold.ttf');
  const escapedFont = fontPath.replace(/\\/g, '/').replace(/:/g, '\\:');
  const hasLogo = fs.existsSync(logoPath);

  const inputs = ['-y', '-f', 'lavfi', '-i', `color=c=#0E1A4A:s=${width}x${height}:d=3.0:r=${fps}`, '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.4,apad=pad_dur=2.6'];
  if (hasLogo) inputs.push('-loop', '1', '-t', '3.0', '-i', logoPath);

  const drawText = fs.existsSync(fontPath)
    ? `,drawtext=fontfile='${escapedFont}':text='BN News Gujarati — 24x7':fontcolor=white:fontsize=${Math.round(width * 0.026)}:x=(w-text_w)/2:y=h*0.72`
    : '';

  const filterComplex = hasLogo
    ? `[2:v]scale=${Math.round(width * 0.2)}:-1[lg];[0:v][lg]overlay=x=(W-w)/2:y=(H-h)/2-30,drawbox=x=0:y=ih-14:w=iw:h=14:color=#ED1C2E:t=fill${drawText},fade=t=in:st=0:d=0.3,fade=t=out:st=2.5:d=0.5,format=yuv420p[vout]`
    : `[0:v]drawbox=x=0:y=ih-14:w=iw:h=14:color=#ED1C2E:t=fill${drawText},fade=t=in:st=0:d=0.3,fade=t=out:st=2.5:d=0.5,format=yuv420p[vout]`;

  await execFileAsync(
    ffmpeg,
    [
      ...inputs,
      '-filter_complex',
      filterComplex,
      '-map',
      '[vout]',
      '-map',
      '1:a',
      '-af',
      'volume=0.2,afade=t=out:st=0.25:d=0.35',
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
      '3.0',
      outPath,
    ],
    { timeout: 60000 }
  );
}

/**
 * BN NEWS GUJARATI — MASTER NEWS BROADCAST TEMPLATE (16:9 Split Studio + Lower-Thirds + Official Logo + Ticker)
 * Matches the reference broadcast composition:
 * - Left: Talking Anchor Video
 * - Right: Framed News Highlight Visual/Video
 * - Top-Left: Official BN News Logo
 * - Top-Right: Location Pill (when available)
 * - Bottom: Red BREAKING NEWS + White Headline Bar + Navy/White Date & Ticker Bar
 */
async function composeMasterBroadcastSegment(
  ffmpeg: string,
  params: {
    anchorVideoPath: string;
    newsVisualPath: string;
    logoPath: string;
    outPath: string;
    width: number;
    height: number;
    fps: number;
    headlineGu: string;
    locationGu?: string | null;
    durationSec: number;
  }
): Promise<void> {
  const { width, height, fps, durationSec } = params;
  const fontBold = path.join(process.cwd(), 'assets', 'fonts', 'NotoSansGujarati-Bold.ttf').replace(/\\/g, '/').replace(/:/g, '\\:');
  const fontReg = path.join(process.cwd(), 'assets', 'fonts', 'NotoSansGujarati-Regular.ttf').replace(/\\/g, '/').replace(/:/g, '\\:');

  const anchorW = Math.round(width * 0.5);
  const anchorH = Math.round(height * 0.78);
  const newsW = Math.round(width * 0.45);
  const newsH = Math.round(height * 0.56);
  const newsX = Math.round(width * 0.52);
  const newsY = Math.round(height * 0.09);

  const logoW = Math.round(width * 0.11);
  const frames = Math.ceil(durationSec * fps);
  const safeHeadline = escapeDrawtext(params.headlineGu);
  const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const hasLogo = fs.existsSync(params.logoPath);

  const inputs = [
    '-y',
    '-f',
    'lavfi',
    '-i',
    `color=c=#0E1A4A:s=${width}x${height}:d=${durationSec}:r=${fps}`,
    '-i',
    params.anchorVideoPath,
    '-loop',
    '1',
    '-t',
    String(durationSec),
    '-i',
    params.newsVisualPath,
  ];
  if (hasLogo) {
    inputs.push('-loop', '1', '-t', String(durationSec), '-i', params.logoPath);
  }

  const lowerY = Math.round(height * 0.77);
  const breakH = Math.round(height * 0.055);
  const headH = Math.round(height * 0.105);
  const tickH = height - (lowerY + breakH + headH);

  let fc = [
    `[1:v]scale=${anchorW}:${anchorH}:force_original_aspect_ratio=increase,crop=${anchorW}:${anchorH},setsar=1[anc]`,
    `[2:v]scale=${newsW * 2}:${newsH * 2}:force_original_aspect_ratio=increase,crop=${newsW * 2}:${newsH * 2},zoompan=z='min(zoom+0.0006,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${newsW}x${newsH}:fps=${fps},setsar=1[broll]`,
    `[0:v][anc]overlay=x=0:y=0[s1]`,
    `[s1]drawbox=x=${newsX - 4}:y=${newsY - 4}:w=${newsW + 8}:h=${newsH + 8}:color=white:t=fill[s2]`,
    `[s2][broll]overlay=x=${newsX}:y=${newsY}[s3]`,
  ];

  let cur = 's3';
  if (hasLogo) {
    fc.push(`[3:v]scale=${logoW}:-1[lg]`);
    fc.push(`[${cur}][lg]overlay=x=${Math.round(width * 0.025)}:y=${Math.round(height * 0.03)}[s4]`);
    cur = 's4';
  }

  // Lower-third graphics: Red BREAKING NEWS + White Headline Bar + Red Right Corner + Bottom Date/Ticker
  const gfx = [
    `drawbox=x=0:y=${lowerY}:w=${Math.round(width * 0.26)}:h=${breakH}:color=#ED1C2E:t=fill`,
    `drawtext=fontfile='${fontBold}':text='BREAKING NEWS':fontcolor=white:fontsize=${Math.round(height * 0.032)}:x=${Math.round(width * 0.02)}:y=${lowerY + Math.round(breakH * 0.22)}`,
    `drawbox=x=0:y=${lowerY + breakH}:w=${width}:h=${headH}:color=white:t=fill`,
    `drawbox=x=${Math.round(width * 0.85)}:y=${lowerY + breakH}:w=${Math.round(width * 0.15)}:h=${headH}:color=#ED1C2E:t=fill`,
    `drawtext=fontfile='${fontBold}':text='${safeHeadline}':fontcolor=#111827:fontsize=${Math.round(height * 0.044)}:x=${Math.round(width * 0.03)}:y=${lowerY + breakH + Math.round(headH * 0.28)}`,
    `drawtext=fontfile='${fontBold}':text='BN NEWS':fontcolor=white:fontsize=${Math.round(height * 0.028)}:x=${Math.round(width * 0.87)}:y=${lowerY + breakH + Math.round(headH * 0.18)}`,
    `drawtext=fontfile='${fontBold}':text='ગુજરાતી':fontcolor=#FFD600:fontsize=${Math.round(height * 0.025)}:x=${Math.round(width * 0.88)}:y=${lowerY + breakH + Math.round(headH * 0.56)}`,
    `drawbox=x=0:y=${lowerY + breakH + headH}:w=${width}:h=${tickH}:color=#F3F4F6:t=fill`,
    `drawbox=x=0:y=${lowerY + breakH + headH}:w=${Math.round(width * 0.14)}:h=${tickH}:color=#171F50:t=fill`,
    `drawtext=fontfile='${fontBold}':text='${dateStr}':fontcolor=white:fontsize=${Math.round(height * 0.025)}:x=${Math.round(width * 0.018)}:y=${lowerY + breakH + headH + Math.round(tickH * 0.25)}`,
    `drawtext=fontfile='${fontReg}':text='ગુજરાત, ભારત અને વિશ્વના મહત્વપૂર્ણ સમાચાર  |  BN News Gujarati - 24x7':fontcolor=#171F50:fontsize=${Math.round(height * 0.026)}:x=${Math.round(width * 0.17)}:y=${lowerY + breakH + headH + Math.round(tickH * 0.25)}`,
  ];

  if (params.locationGu) {
    const loc = escapeDrawtext(params.locationGu);
    gfx.push(
      `drawbox=x=${Math.round(width * 0.85)}:y=${Math.round(height * 0.04)}:w=${Math.round(width * 0.12)}:h=${Math.round(height * 0.045)}:color=#ED1C2E:t=fill`,
      `drawtext=fontfile='${fontBold}':text='${loc}':fontcolor=white:fontsize=${Math.round(height * 0.024)}:x=${Math.round(width * 0.865)}:y=${Math.round(height * 0.05)}`
    );
  }

  fc.push(`[${cur}]${gfx.join(',')},format=yuv420p[vout]`);

  await execFileAsync(
    ffmpeg,
    [
      ...inputs,
      '-filter_complex',
      fc.join(';'),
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
      params.outPath,
    ],
    { timeout: 240000 }
  );
}

/**
 * Master Broadcast Video Assembly Engine:
 * Requires REAL Talking-Head Anchor Video (either from AI Lip-Sync Model or uploaded Talking Anchor MP4).
 * Never silently marks a static photo zoom as a talking AI video.
 */
export async function renderAiNewsVideo(input: RenderVideoInput): Promise<RenderVideoResult> {
  if (!fs.existsSync(VIDEO_DIR)) fs.mkdirSync(VIDEO_DIR, { recursive: true });
  if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

  const ffmpegCheck = await checkFfmpegAvailable();
  if (!ffmpegCheck.available) {
    return {
      success: false,
      message: 'FFmpeg ઉપલબ્ધ નથી.',
    };
  }
  const ffmpeg = getFfmpegPath();

  const anchorImgPath = resolveLocalUpload(input.anchorImageUrl) || path.join(process.cwd(), 'uploads', 'anchors', 'anaya.jpg');
  const logoPath = path.join(process.cwd(), 'assets', 'bn-logo.png');
  const audioPath = resolveLocalUpload(input.audioUrl);

  if (!audioPath) {
    return {
      success: false,
      message: 'ગુજરાતી વોઇસ ઓડિયો ફાઇલ મળી નથી (Silent Video માન્ય નથી).',
    };
  }

  const { width, height } = getResolution(input.format);
  const fps = 30;
  const stamp = `${input.projectId}_${Date.now()}`;
  const tempFiles: string[] = [];

  try {
    const actualAudioDur = Math.max(5, await probeAudioDurationSec(audioPath));
    const introPath = path.join(TMP_DIR, `intro_${stamp}.mp4`);
    const outroPath = path.join(TMP_DIR, `outro_${stamp}.mp4`);
    const talkingAnchorPath = path.join(TMP_DIR, `talking_${stamp}.mp4`);
    const masterSegPath = path.join(TMP_DIR, `master_${stamp}.mp4`);
    const brollImgTmp = path.join(TMP_DIR, `broll_img_${stamp}.jpg`);
    const assembledRawPath = path.join(TMP_DIR, `assembled_${stamp}.mp4`);
    tempFiles.push(introPath, outroPath, talkingAnchorPath, masterSegPath, brollImgTmp, assembledRawPath);

    let lipSyncProvider = 'NONE';
    let lipMovementStatus: CheckStatus = 'FAIL';
    let motionScore = 0;

    // Check if user uploaded a pre-recorded talking anchor video, else run real AI Lip-Sync Model
    const uploadedAnchor = resolveLocalUpload(input.uploadedAnchorVideoUrl);
    if (uploadedAnchor) {
      const motion = await analyzeVideoMotion(uploadedAnchor);
      if (!motion.hasMotion) {
        return {
          success: false,
          message: 'અપલોડ કરેલ એન્કર વિડિયોમાં કોઈ ચહેરા/હોઠની હિલચાલ મળી નથી (Static image rejected).',
        };
      }
      lipSyncProvider = 'UPLOADED_TALKING_ANCHOR';
      lipMovementStatus = 'PASS';
      motionScore = motion.meanDiff;
      fs.copyFileSync(uploadedAnchor, talkingAnchorPath);
    } else {
      const lip = await generateTalkingAnchorClip({
        anchorImagePath: anchorImgPath,
        audioPath,
        outVideoPath: talkingAnchorPath,
        anchorGender: input.anchorGender || 'FEMALE',
        scriptExcerpt: input.scriptExcerpt || input.headlineGu,
        aspectRatio:
          input.format === 'REELS_9_16' || input.format === 'SHORTS_9_16' || input.format === 'FACEBOOK_9_16'
            ? '9:16'
            : '16:9',
      });
      if (!lip.success) {
        return {
          success: false,
          lipSyncProvider: lip.providerUsed,
          message: lip.message,
        };
      }
      lipSyncProvider = lip.providerUsed;
      lipMovementStatus = lip.lipMovementStatus;
      motionScore = lip.motionScore;
    }

    // 1. Opening Intro (3.5s)
    await generateIntroClip(ffmpeg, logoPath, introPath, width, height, fps);

    // 2. Master Broadcast Composition (Talking Anchor + Right News Visual + Logo + Breaking + Headline + Ticker)
    const newsVisualPath = await ensureVisualImage(input.articleImageUrl, anchorImgPath, brollImgTmp);
    await composeMasterBroadcastSegment(ffmpeg, {
      anchorVideoPath: talkingAnchorPath,
      newsVisualPath,
      logoPath,
      outPath: masterSegPath,
      width,
      height,
      fps,
      headlineGu: input.headlineGu,
      locationGu: input.locationGu,
      durationSec: actualAudioDur,
    });

    // 3. Closing Outro (3.0s)
    await generateOutroClip(ffmpeg, logoPath, outroPath, width, height, fps);

    // 4. Concatenate Intro -> Master Broadcast -> Outro
    const concatList = path.join(TMP_DIR, `concat_${stamp}.txt`);
    tempFiles.push(concatList);
    fs.writeFileSync(
      concatList,
      [introPath, masterSegPath, outroPath]
        .map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
        .join('\n'),
      'utf8'
    );
    await execFileAsync(ffmpeg, ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', assembledRawPath], {
      timeout: 120000,
    });

    // 5. Final Burned-in Gujarati Subtitles + Audio Mixing + Loudness Normalization
    const outVideoName = `bn_ai_news_${stamp}.mp4`;
    const outThumbName = `bn_ai_thumb_${stamp}.jpg`;
    const outVideoPath = path.join(VIDEO_DIR, outVideoName);
    const outThumbPath = path.join(VIDEO_DIR, outThumbName);

    const srtPath = input.burnInSubtitles !== false ? resolveLocalUpload(input.subtitleSrtUrl) : null;
    const fontsDir = path.join(process.cwd(), 'assets', 'fonts').replace(/\\/g, '/').replace(/:/g, '\\:');

    let vf = 'format=yuv420p';
    if (srtPath) {
      const escapedSrt = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
      vf = `subtitles='${escapedSrt}':fontsdir='${fontsDir}':force_style='FontName=Noto Sans Gujarati,FontSize=18,PrimaryColour=&H00FFFFFF,BackColour=&H99000000,BorderStyle=3,Outline=1,MarginV=125',format=yuv420p`;
    }

    const finalArgs = ['-y', '-i', assembledRawPath, '-vf', vf, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:v', 'libx264', '-preset', 'veryfast', '-r', String(fps), '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-movflags', '+faststart', outVideoPath];
    await execFileAsync(ffmpeg, finalArgs, { timeout: 240000 });
    fs.copyFileSync(anchorImgPath, outThumbPath);

    // 6. Mandatory Real QC Verification
    const qcReport = await validateFinalBroadcastMp4(outVideoPath, {
      hasVoice: true,
      hasRealTalkingAnchor: true,
      lipMovementStatus,
      motionScore,
      hasVisuals: newsVisualPath !== anchorImgPath,
      hasSubtitles: Boolean(srtPath),
      hasGraphics: true,
    });

    if (!qcReport.passed) {
      return {
        success: false,
        lipSyncProvider,
        qcReport,
        message: `QC નિષ્ફળ: ${qcReport.errors.join(' | ')}`,
      };
    }

    return {
      success: true,
      videoUrl: `/uploads/ai-videos/${outVideoName}`,
      thumbnailUrl: `/uploads/ai-videos/${outThumbName}`,
      lipSyncProvider,
      qcReport,
      message: `સંપૂર્ણ BN News Broadcast MP4 તૈયાર (${qcReport.lipSyncVerificationNote})`,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `વિડિયો એસેમ્બલી નિષ્ફળ: ${err.message}`,
    };
  } finally {
    for (const f of tempFiles) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {
        // ignore
      }
    }
  }
}
