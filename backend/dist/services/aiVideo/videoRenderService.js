"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderAiNewsVideo = renderAiNewsVideo;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const axios_1 = __importDefault(require("axios"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const lipSyncService_js_1 = require("./lipSyncService.js");
const qualityControlService_js_1 = require("./qualityControlService.js");
const ttsProviderService_js_1 = require("./ttsProviderService.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const VIDEO_DIR = path_1.default.join(process.cwd(), 'uploads', 'ai-videos');
const TMP_DIR = path_1.default.join(process.cwd(), 'uploads', 'ai-tmp');
function getResolution(format) {
    if (format === 'REELS_9_16' || format === 'SHORTS_9_16' || format === 'FACEBOOK_9_16') {
        return { width: 1080, height: 1920 };
    }
    return { width: 1920, height: 1080 };
}
function resolveLocalUpload(relOrAbs) {
    if (!relOrAbs)
        return null;
    if (relOrAbs.startsWith('/uploads/')) {
        const p = path_1.default.join(process.cwd(), relOrAbs.replace(/^\//, ''));
        return fs_1.default.existsSync(p) ? p : null;
    }
    return fs_1.default.existsSync(relOrAbs) ? relOrAbs : null;
}
async function ensureVisualImage(urlOrPath, fallbackPath, tmpOut) {
    const local = resolveLocalUpload(urlOrPath);
    if (local)
        return local;
    if (urlOrPath && urlOrPath.startsWith('http')) {
        try {
            const res = await axios_1.default.get(urlOrPath, { responseType: 'arraybuffer', timeout: 10000 });
            if (res.data && res.data.byteLength > 2000) {
                fs_1.default.writeFileSync(tmpOut, Buffer.from(res.data));
                return tmpOut;
            }
        }
        catch {
            // fallback below
        }
    }
    return fallbackPath;
}
/**
 * Generates a 3.5-second animated BN News Gujarati broadcast intro video with newsroom chime
 */
async function generateIntroClip(ffmpeg, outPath, width, height, fps = 30) {
    const fontPath = path_1.default.join(process.cwd(), 'assets', 'fonts', 'NotoSansGujarati-Bold.ttf');
    const escapedFont = fontPath.replace(/\\/g, '/').replace(/:/g, '\\:');
    const drawText = fs_1.default.existsSync(fontPath)
        ? `,drawtext=fontfile='${escapedFont}':text='BN NEWS GUJARATI':fontcolor=white:fontsize=${Math.round(width * 0.055)}:x=(w-text_w)/2:y=(h-text_h)/2-20,drawtext=fontfile='${escapedFont}':text='LIVE NEWS BULLETIN':fontcolor=#FFD600:fontsize=${Math.round(width * 0.025)}:x=(w-text_w)/2:y=(h-text_h)/2+${Math.round(width * 0.04)}`
        : '';
    await execFileAsync(ffmpeg, [
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=#171F50:s=${width}x${height}:d=3.5:r=${fps}`,
        '-f',
        'lavfi',
        '-i',
        `sine=frequency=523.25:duration=0.4,apad=pad_dur=3.1`,
        '-vf',
        `drawbox=x=0:y=ih-18:w=iw:h=18:color=#ED1C2E:t=fill,drawbox=x=0:y=0:w=iw:h=10:color=#ED1C2E:t=fill${drawText},fade=t=in:st=0:d=0.4,fade=t=out:st=3.0:d=0.5,format=yuv420p`,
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
    ], { timeout: 60000 });
}
/**
 * Generates a 3-second animated BN News Gujarati closing outro video
 */
async function generateOutroClip(ffmpeg, outPath, width, height, fps = 30) {
    const fontPath = path_1.default.join(process.cwd(), 'assets', 'fonts', 'NotoSansGujarati-Bold.ttf');
    const escapedFont = fontPath.replace(/\\/g, '/').replace(/:/g, '\\:');
    const drawText = fs_1.default.existsSync(fontPath)
        ? `,drawtext=fontfile='${escapedFont}':text='BN NEWS GUJARATI':fontcolor=white:fontsize=${Math.round(width * 0.05)}:x=(w-text_w)/2:y=(h-text_h)/2-15,drawtext=fontfile='${escapedFont}':text='Subscribe & Stay Updated':fontcolor=#ED1C2E:fontsize=${Math.round(width * 0.025)}:x=(w-text_w)/2:y=(h-text_h)/2+${Math.round(width * 0.04)}`
        : '';
    await execFileAsync(ffmpeg, [
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=#171F50:s=${width}x${height}:d=3.0:r=${fps}`,
        '-f',
        'lavfi',
        '-i',
        `sine=frequency=440:duration=0.4,apad=pad_dur=2.6`,
        '-vf',
        `drawbox=x=0:y=ih-16:w=iw:h=16:color=#ED1C2E:t=fill${drawText},fade=t=in:st=0:d=0.3,fade=t=out:st=2.5:d=0.5,format=yuv420p`,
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
    ], { timeout: 60000 });
}
/**
 * Generates an animated B-roll / news footage highlight clip with Ken Burns motion + audio narration
 */
async function generateBrollClip(ffmpeg, imagePath, audioPath, outPath, width, height, durationSec, fps = 30) {
    const frames = Math.ceil(durationSec * fps);
    const vf = `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,crop=${width * 2}:${height * 2},zoompan=z='min(zoom+0.0008,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps},setsar=1,format=yuv420p`;
    await execFileAsync(ffmpeg, [
        '-y',
        '-loop',
        '1',
        '-i',
        imagePath,
        '-i',
        audioPath,
        '-vf',
        vf,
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
        outPath,
    ], { timeout: 120000 });
}
/**
 * Complete Multi-Segment Broadcast Assembly Engine:
 * Intro -> Talking Anchor Intro -> News Footage B-Roll -> Talking Anchor Explanation -> Outro
 * + Subtle Background Music Bed + Lower-Third Branding + Burned-in Gujarati Subtitles + QC
 */
async function renderAiNewsVideo(input) {
    if (!fs_1.default.existsSync(VIDEO_DIR))
        fs_1.default.mkdirSync(VIDEO_DIR, { recursive: true });
    if (!fs_1.default.existsSync(TMP_DIR))
        fs_1.default.mkdirSync(TMP_DIR, { recursive: true });
    const ffmpegCheck = await (0, providerSettingsService_js_1.checkFfmpegAvailable)();
    if (!ffmpegCheck.available) {
        return {
            success: false,
            message: 'FFmpeg ઉપલબ્ધ નથી. કૃપા કરીને FFmpeg અથવા ffmpeg-static ઇન્સ્ટોલ ચકાસો.',
        };
    }
    const ffmpeg = (0, providerSettingsService_js_1.getFfmpegPath)();
    const anchorPath = resolveLocalUpload(input.anchorImageUrl) || path_1.default.join(process.cwd(), 'uploads', 'anchors', 'anaya.jpg');
    if (!fs_1.default.existsSync(anchorPath)) {
        return {
            success: false,
            message: 'એન્કર પોર્ટ્રેટ ફાઇલ મળી નથી.',
        };
    }
    const audioPath = resolveLocalUpload(input.audioUrl);
    if (!audioPath) {
        return {
            success: false,
            message: 'ગુજરાતી વોઇસ ઓડિયો ફાઇલ મળી નથી (Silent Video માન્ય નથી). પહેલા અવાજ જનરેટ કરો અથવા MP3/WAV અપલોડ કરો.',
        };
    }
    const { width, height } = getResolution(input.format);
    const fps = 30;
    const stamp = `${input.projectId}_${Date.now()}`;
    const tempFiles = [];
    try {
        const actualAudioDur = Math.max(5, await (0, ttsProviderService_js_1.probeAudioDurationSec)(audioPath));
        const introPath = path_1.default.join(TMP_DIR, `intro_${stamp}.mp4`);
        const outroPath = path_1.default.join(TMP_DIR, `outro_${stamp}.mp4`);
        const anchorClipPath = path_1.default.join(TMP_DIR, `anchor_${stamp}.mp4`);
        const brollImgTmp = path_1.default.join(TMP_DIR, `broll_img_${stamp}.jpg`);
        const brollClipPath = path_1.default.join(TMP_DIR, `broll_${stamp}.mp4`);
        const assembledRawPath = path_1.default.join(TMP_DIR, `assembled_${stamp}.mp4`);
        tempFiles.push(introPath, outroPath, anchorClipPath, brollImgTmp, brollClipPath, assembledRawPath);
        // 1. Intro Video (3.5s)
        await generateIntroClip(ffmpeg, introPath, width, height, fps);
        // 2. Check if we have article/supporting visual for B-roll highlight clip
        const brollImgPath = await ensureVisualImage(input.articleImageUrl, anchorPath, brollImgTmp);
        const hasDistinctBroll = brollImgPath !== anchorPath;
        const clipPaths = [introPath];
        let lipSyncProvider = 'FFMPEG_AUDIO_REACTIVE_ANCHOR';
        if (hasDistinctBroll && actualAudioDur >= 10) {
            // Split narration into: Anchor Intro (first 40%) -> News Footage B-Roll (35%) -> Anchor Closing (25%)
            const part1Dur = Math.max(4, Number((actualAudioDur * 0.4).toFixed(2)));
            const part2Dur = Math.max(4, Number((actualAudioDur * 0.35).toFixed(2)));
            const part3Dur = Math.max(3, Number((actualAudioDur - part1Dur - part2Dur).toFixed(2)));
            const a1 = path_1.default.join(TMP_DIR, `a1_${stamp}.mp3`);
            const a2 = path_1.default.join(TMP_DIR, `a2_${stamp}.mp3`);
            const a3 = path_1.default.join(TMP_DIR, `a3_${stamp}.mp3`);
            const anchorClip2Path = path_1.default.join(TMP_DIR, `anchor2_${stamp}.mp4`);
            tempFiles.push(a1, a2, a3, anchorClip2Path);
            await execFileAsync(ffmpeg, ['-y', '-i', audioPath, '-ss', '0', '-t', String(part1Dur), '-c:a', 'libmp3lame', a1]);
            await execFileAsync(ffmpeg, ['-y', '-i', audioPath, '-ss', String(part1Dur), '-t', String(part2Dur), '-c:a', 'libmp3lame', a2]);
            await execFileAsync(ffmpeg, ['-y', '-i', audioPath, '-ss', String(part1Dur + part2Dur), '-t', String(part3Dur), '-c:a', 'libmp3lame', a3]);
            const lip1 = await (0, lipSyncService_js_1.generateTalkingAnchorClip)({
                anchorImagePath: anchorPath,
                audioPath: a1,
                outVideoPath: anchorClipPath,
                width,
                height,
                fps,
            });
            if (!lip1.success)
                throw new Error(lip1.message);
            lipSyncProvider = lip1.providerUsed;
            await generateBrollClip(ffmpeg, brollImgPath, a2, brollClipPath, width, height, part2Dur, fps);
            const lip2 = await (0, lipSyncService_js_1.generateTalkingAnchorClip)({
                anchorImagePath: anchorPath,
                audioPath: a3,
                outVideoPath: anchorClip2Path,
                width,
                height,
                fps,
            });
            if (!lip2.success)
                throw new Error(lip2.message);
            clipPaths.push(anchorClipPath, brollClipPath, anchorClip2Path);
        }
        else {
            // Single continuous talking anchor segment + motion
            const lip = await (0, lipSyncService_js_1.generateTalkingAnchorClip)({
                anchorImagePath: anchorPath,
                audioPath,
                outVideoPath: anchorClipPath,
                width,
                height,
                fps,
            });
            if (!lip.success)
                throw new Error(lip.message);
            lipSyncProvider = lip.providerUsed;
            clipPaths.push(anchorClipPath);
        }
        // 3. Outro Video (3.0s)
        await generateOutroClip(ffmpeg, outroPath, width, height, fps);
        clipPaths.push(outroPath);
        // 4. Concatenate all segments into assembledRawPath
        const concatList = path_1.default.join(TMP_DIR, `concat_${stamp}.txt`);
        tempFiles.push(concatList);
        fs_1.default.writeFileSync(concatList, clipPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
        await execFileAsync(ffmpeg, ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', assembledRawPath], { timeout: 120000 });
        // 5. Final Pass: Burn-in Gujarati Subtitles + Lower-Third Branding + Subtle Background Music Bed
        const outVideoName = `bn_ai_news_${stamp}.mp4`;
        const outThumbName = `bn_ai_thumb_${stamp}.jpg`;
        const outVideoPath = path_1.default.join(VIDEO_DIR, outVideoName);
        const outThumbPath = path_1.default.join(VIDEO_DIR, outThumbName);
        const srtPath = input.burnInSubtitles !== false ? resolveLocalUpload(input.subtitleSrtUrl) : null;
        const fontsDir = path_1.default.join(process.cwd(), 'assets', 'fonts').replace(/\\/g, '/').replace(/:/g, '\\:');
        let vf = `drawbox=x=0:y=ih-52:w=iw:h=52:color=#171F50@0.88:t=fill,drawbox=x=0:y=ih-54:w=iw:h=3:color=#ED1C2E:t=fill`;
        if (srtPath) {
            const escapedSrt = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
            vf += `,subtitles='${escapedSrt}':fontsdir='${fontsDir}':force_style='FontName=Noto Sans Gujarati,FontSize=20,PrimaryColour=&H00FFFFFF,BackColour=&H99000000,BorderStyle=3,Outline=1,MarginV=64'`;
        }
        vf += `,format=yuv420p`;
        // Mix subtle 10% warm ambient broadcast pulse bed under narration if enabled
        const finalArgs = ['-y', '-i', assembledRawPath];
        if (input.bgMusicEnabled !== false) {
            finalArgs.push('-f', 'lavfi', '-i', `sine=frequency=110:duration=${Math.ceil(actualAudioDur + 7)},volume=0.03`, '-filter_complex', `[0:a][1:a]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-16:TP=-1.5:LRA=11[aout]`, '-vf', vf, '-map', '0:v', '-map', '[aout]');
        }
        else {
            finalArgs.push('-vf', vf, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11');
        }
        finalArgs.push('-c:v', 'libx264', '-preset', 'veryfast', '-r', String(fps), '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-movflags', '+faststart', outVideoPath);
        await execFileAsync(ffmpeg, finalArgs, { timeout: 240000 });
        fs_1.default.copyFileSync(anchorPath, outThumbPath);
        // 6. Mandatory Quality Control Check via FFprobe + Volumedetect
        const qcReport = await (0, qualityControlService_js_1.validateFinalBroadcastMp4)(outVideoPath, {
            hasVoice: true,
            hasLipSync: true,
            hasVisuals: true,
            hasSubtitles: Boolean(srtPath),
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
            message: `સંપૂર્ણ AI ન્યૂઝ MP4 (${qcReport.width}x${qcReport.height}, ${qcReport.durationSec}s) QC પાસ થઈને તૈયાર છે!`,
        };
    }
    catch (err) {
        return {
            success: false,
            message: `વિડિયો એસેમ્બલી નિષ્ફળ: ${err.message}`,
        };
    }
    finally {
        // Cleanup temporary segment files
        for (const f of tempFiles) {
            try {
                if (fs_1.default.existsSync(f))
                    fs_1.default.unlinkSync(f);
            }
            catch {
                // ignore cleanup error
            }
        }
    }
}
