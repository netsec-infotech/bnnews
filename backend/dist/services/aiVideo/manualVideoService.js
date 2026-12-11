"use strict";
/**
 * BN News Gujarati — Manual Broadcast Video Assembly Service
 *
 * When no AI lip-sync / Google Veo model is available, this service builds a
 * complete, professional Gujarati news broadcast video purely with FFmpeg:
 *
 *   Anchor Photo  +  News Visual (Ken Burns)  +  Gujarati Voice Narration
 *   + BN News Broadcast Graphics (Breaking Banner, Headline, Ticker, Logo)
 *   + Animated Waveform bars on anchor panel to signal "speaking"
 *   + Intro (3.5s) + Main Segment + Outro (3.0s)
 *   → Final MP4 1920×1080 (or 1080×1920 for vertical)
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateManualBroadcastVideo = generateManualBroadcastVideo;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const axios_1 = __importDefault(require("axios"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const ttsProviderService_js_1 = require("./ttsProviderService.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const VIDEO_DIR = path_1.default.join(process.cwd(), 'uploads', 'ai-videos');
const TMP_DIR = path_1.default.join(process.cwd(), 'uploads', 'ai-tmp');
const ASSETS_DIR = path_1.default.join(process.cwd(), 'assets');
function mkdirs() {
    for (const d of [VIDEO_DIR, TMP_DIR]) {
        if (!fs_1.default.existsSync(d))
            fs_1.default.mkdirSync(d, { recursive: true });
    }
}
function getResolution(format) {
    const vertical = format === 'REELS_9_16' || format === 'SHORTS_9_16' || format === 'FACEBOOK_9_16';
    return vertical ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 };
}
function escapeDrawtext(txt) {
    return (txt || '')
        .replace(/\\/g, '\\\\')
        .replace(/:/g, '\\:')
        .replace(/'/g, "\\'")
        .replace(/%/g, '\\%')
        .slice(0, 100);
}
function fontPath(name = 'Bold') {
    const f = path_1.default.join(ASSETS_DIR, 'fonts', `NotoSansGujarati-${name}.ttf`);
    // FFmpeg requires forward slashes and escaped colons on Windows
    return f.replace(/\\/g, '/').replace(/:/g, '\\:');
}
async function downloadImage(url, dest) {
    try {
        const res = await axios_1.default.get(url, { responseType: 'arraybuffer', timeout: 12000 });
        if (res.data && res.data.byteLength > 1000) {
            fs_1.default.writeFileSync(dest, Buffer.from(res.data));
            return true;
        }
    }
    catch { /* silent */ }
    return false;
}
/**
 * Resolve a news image to a local absolute path.
 * Falls back to anchor image if news image is unavailable.
 */
async function resolveNewsImage(newsImagePath, anchorImagePath, tmpDest) {
    if (newsImagePath) {
        if (fs_1.default.existsSync(newsImagePath))
            return newsImagePath;
        // might be a web URL stored as the path value
        if (newsImagePath.startsWith('http')) {
            const ok = await downloadImage(newsImagePath, tmpDest);
            if (ok)
                return tmpDest;
        }
        // might be a relative upload path like /uploads/...
        if (newsImagePath.startsWith('/uploads/')) {
            const abs = path_1.default.join(process.cwd(), newsImagePath.replace(/^\//, ''));
            if (fs_1.default.existsSync(abs))
                return abs;
        }
    }
    return anchorImagePath; // fallback
}
// ---------------------------------------------------------------------------
// MAIN ENTRY POINT
// ---------------------------------------------------------------------------
async function generateManualBroadcastVideo(input) {
    mkdirs();
    const ffmpeg = (0, providerSettingsService_js_1.getFfmpegPath)();
    const ffprobe = (0, providerSettingsService_js_1.getFfprobePath)();
    const { w, h } = getResolution(input.format);
    const fps = 30;
    const isVertical = input.format === 'REELS_9_16' || input.format === 'SHORTS_9_16' || input.format === 'FACEBOOK_9_16';
    const stamp = `${input.projectId}_${Date.now()}`;
    const tmpFiles = [];
    try {
        // Audio must exist
        if (!fs_1.default.existsSync(input.audioPath)) {
            return { success: false, message: 'ઓડિયો ફાઇલ મળી નથી.', provider: 'MANUAL_FFMPEG', apiMethod: 'ffmpeg_assembly' };
        }
        const audioDur = Math.max(5, await (0, ttsProviderService_js_1.probeAudioDurationSec)(input.audioPath));
        const logoPath = path_1.default.join(ASSETS_DIR, 'bn-logo.png');
        const hasLogo = fs_1.default.existsSync(logoPath);
        // Resolve news visual
        const newsImgTmp = path_1.default.join(TMP_DIR, `news_img_${stamp}.jpg`);
        tmpFiles.push(newsImgTmp);
        const newsImgPath = await resolveNewsImage(input.newsImagePath, input.anchorImagePath, newsImgTmp);
        // Determine whether to use uploaded B-roll video or image
        const useRawVideo = input.rawVideoPath && fs_1.default.existsSync(input.rawVideoPath);
        // --- GENERATE SEGMENTS ---
        const introPath = path_1.default.join(TMP_DIR, `intro_${stamp}.mp4`);
        const mainPath = path_1.default.join(TMP_DIR, `main_${stamp}.mp4`);
        const outroPath = path_1.default.join(TMP_DIR, `outro_${stamp}.mp4`);
        const assembledPath = path_1.default.join(TMP_DIR, `assembled_${stamp}.mp4`);
        tmpFiles.push(introPath, mainPath, outroPath, assembledPath);
        // 1. Intro (3.5s animated BN News splash)
        await generateIntro(ffmpeg, logoPath, hasLogo, introPath, w, h, fps);
        // 2. Main broadcast segment
        if (isVertical) {
            await generateVerticalBroadcast(ffmpeg, { input, mainPath, w, h, fps, audioDur, newsImgPath, logoPath, hasLogo, useRawVideo: useRawVideo || false });
        }
        else {
            await generateLandscapeBroadcast(ffmpeg, { input, mainPath, w, h, fps, audioDur, newsImgPath, logoPath, hasLogo, useRawVideo: useRawVideo || false });
        }
        // 3. Outro (3.0s branded closing)
        await generateOutro(ffmpeg, logoPath, hasLogo, outroPath, w, h, fps);
        // 4. Concatenate all segments
        const concatTxt = path_1.default.join(TMP_DIR, `concat_${stamp}.txt`);
        tmpFiles.push(concatTxt);
        fs_1.default.writeFileSync(concatTxt, [introPath, mainPath, outroPath]
            .map(p => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
            .join('\n'), 'utf8');
        await execFileAsync(ffmpeg, ['-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-c', 'copy', assembledPath], { timeout: 180000 });
        // 5. Final pass: subtitles + loudness normalization + faststart
        const outVideoName = `bn_manual_${stamp}.mp4`;
        const outThumbName = `bn_manual_thumb_${stamp}.jpg`;
        const outVideoPath = path_1.default.join(VIDEO_DIR, outVideoName);
        const outThumbPath = path_1.default.join(VIDEO_DIR, outThumbName);
        const srtPath = input.burnInSubtitles !== false && input.subtitleSrtPath && fs_1.default.existsSync(input.subtitleSrtPath)
            ? input.subtitleSrtPath
            : null;
        const fontsDir = path_1.default.join(process.cwd(), 'assets', 'fonts').replace(/\\/g, '/').replace(/:/g, '\\:');
        let vfChain = 'format=yuv420p';
        if (srtPath) {
            const esc = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
            vfChain = `subtitles='${esc}':fontsdir='${fontsDir}':force_style='FontName=Noto Sans Gujarati,FontSize=18,PrimaryColour=&H00FFFFFF,BackColour=&H99000000,BorderStyle=3,Outline=1,MarginV=125',format=yuv420p`;
        }
        await execFileAsync(ffmpeg, [
            '-y', '-i', assembledPath,
            '-vf', vfChain,
            '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
            '-r', String(fps),
            '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
            '-movflags', '+faststart',
            outVideoPath,
        ], { timeout: 300000 });
        // Thumbnail = anchor image copy
        fs_1.default.copyFileSync(input.anchorImagePath, outThumbPath);
        // Probe final video duration
        let finalDur = audioDur + 6.5; // intro + outro
        try {
            const { stdout } = await execFileAsync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', outVideoPath], { timeout: 10000 });
            const d = parseFloat(stdout.trim());
            if (d > 0)
                finalDur = d;
        }
        catch { /* use estimate */ }
        return {
            success: true,
            videoPath: outVideoPath,
            videoUrl: `/uploads/ai-videos/${outVideoName}`,
            thumbnailPath: outThumbPath,
            thumbnailUrl: `/uploads/ai-videos/${outThumbName}`,
            durationSec: Math.round(finalDur),
            provider: 'MANUAL_FFMPEG',
            apiMethod: 'ffmpeg_assembly',
            message: `BN News Gujarati manual broadcast video ready (${Math.round(finalDur)}s, ${w}×${h}, Edge Neural TTS voice).`,
        };
    }
    catch (err) {
        return {
            success: false,
            message: `Manual video assembly failed: ${err.message}`,
            provider: 'MANUAL_FFMPEG',
            apiMethod: 'ffmpeg_assembly',
        };
    }
    finally {
        for (const f of tmpFiles) {
            try {
                if (fs_1.default.existsSync(f))
                    fs_1.default.unlinkSync(f);
            }
            catch { /* ignore */ }
        }
    }
}
// ---------------------------------------------------------------------------
// INTRO CLIP  — 3.5 seconds BN News animated splash
// ---------------------------------------------------------------------------
async function generateIntro(ffmpeg, logoPath, hasLogo, outPath, w, h, fps) {
    const fb = fontPath('Bold');
    const logoInputs = hasLogo ? ['-loop', '1', '-t', '3.5', '-i', logoPath] : [];
    const logoIdx = hasLogo ? 2 : -1;
    const drawTxt = fs_1.default.existsSync(path_1.default.join(ASSETS_DIR, 'fonts', 'NotoSansGujarati-Bold.ttf'))
        ? `,drawtext=fontfile='${fb}':text='LIVE 24x7 NEWS BULLETIN':fontcolor=#FFD600:fontsize=${Math.round(w * 0.024)}:x=(w-text_w)/2:y=h*0.72`
        : '';
    let fc;
    if (hasLogo) {
        fc = `[${logoIdx}:v]scale=${Math.round(w * 0.22)}:-1[lg];`
            + `[0:v][lg]overlay=x=(W-w)/2:y=(H-h)/2-30,`
            + `drawbox=x=0:y=ih-16:w=iw:h=16:color=#ED1C2E:t=fill`
            + drawTxt
            + `,fade=t=in:st=0:d=0.4,fade=t=out:st=3.0:d=0.5,format=yuv420p[vout]`;
    }
    else {
        fc = `[0:v]drawbox=x=0:y=ih-16:w=iw:h=16:color=#ED1C2E:t=fill`
            + drawTxt
            + `,fade=t=in:st=0:d=0.4,fade=t=out:st=3.0:d=0.5,format=yuv420p[vout]`;
    }
    await execFileAsync(ffmpeg, [
        '-y',
        '-f', 'lavfi', '-i', `color=c=#0E1A4A:s=${w}x${h}:d=3.5:r=${fps}`,
        '-f', 'lavfi', '-i', 'sine=frequency=587.33:duration=0.45,apad=pad_dur=3.05',
        ...logoInputs,
        '-filter_complex', fc,
        '-map', '[vout]', '-map', '1:a',
        '-af', 'volume=0.25,afade=t=out:st=0.3:d=0.4',
        '-c:v', 'libx264', '-preset', 'veryfast', '-r', String(fps),
        '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-t', '3.5',
        outPath,
    ], { timeout: 60000 });
}
// ---------------------------------------------------------------------------
// OUTRO CLIP — 3.0 seconds BN News branded close
// ---------------------------------------------------------------------------
async function generateOutro(ffmpeg, logoPath, hasLogo, outPath, w, h, fps) {
    const fb = fontPath('Bold');
    const logoInputs = hasLogo ? ['-loop', '1', '-t', '3.0', '-i', logoPath] : [];
    const logoIdx = hasLogo ? 2 : -1;
    const drawTxt = fs_1.default.existsSync(path_1.default.join(ASSETS_DIR, 'fonts', 'NotoSansGujarati-Bold.ttf'))
        ? `,drawtext=fontfile='${fb}':text='BN News Gujarati — 24x7':fontcolor=white:fontsize=${Math.round(w * 0.026)}:x=(w-text_w)/2:y=h*0.72`
        : '';
    let fc;
    if (hasLogo) {
        fc = `[${logoIdx}:v]scale=${Math.round(w * 0.2)}:-1[lg];`
            + `[0:v][lg]overlay=x=(W-w)/2:y=(H-h)/2-30,`
            + `drawbox=x=0:y=ih-14:w=iw:h=14:color=#ED1C2E:t=fill`
            + drawTxt
            + `,fade=t=in:st=0:d=0.3,fade=t=out:st=2.5:d=0.5,format=yuv420p[vout]`;
    }
    else {
        fc = `[0:v]drawbox=x=0:y=ih-14:w=iw:h=14:color=#ED1C2E:t=fill`
            + drawTxt
            + `,fade=t=in:st=0:d=0.3,fade=t=out:st=2.5:d=0.5,format=yuv420p[vout]`;
    }
    await execFileAsync(ffmpeg, [
        '-y',
        '-f', 'lavfi', '-i', `color=c=#0E1A4A:s=${w}x${h}:d=3.0:r=${fps}`,
        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.4,apad=pad_dur=2.6',
        ...logoInputs,
        '-filter_complex', fc,
        '-map', '[vout]', '-map', '1:a',
        '-af', 'volume=0.2,afade=t=out:st=0.25:d=0.35',
        '-c:v', 'libx264', '-preset', 'veryfast', '-r', String(fps),
        '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-t', '3.0',
        outPath,
    ], { timeout: 60000 });
}
async function generateLandscapeBroadcast(ffmpeg, p) {
    const { w, h, fps, audioDur, newsImgPath, hasLogo } = p;
    const { headlineGu, locationGu, anchorImagePath, audioPath, anchorGender, anchorName } = p.input;
    const fb = fontPath('Bold');
    const fr = fontPath('Regular');
    const hasFonts = fs_1.default.existsSync(path_1.default.join(ASSETS_DIR, 'fonts', 'NotoSansGujarati-Bold.ttf'));
    // Panel dimensions
    const ancW = Math.round(w * 0.5);
    const ancH = Math.round(h * 0.76);
    const newsW = Math.round(w * 0.44);
    const newsH = Math.round(h * 0.55);
    const newsX = Math.round(w * 0.52);
    const newsY = Math.round(h * 0.09);
    const logoW = Math.round(w * 0.11);
    const frames = Math.ceil(audioDur * fps);
    // Lower-third layout
    const lowerY = Math.round(h * 0.775);
    const breakH = Math.round(h * 0.055);
    const headH = Math.round(h * 0.105);
    const tickH = h - (lowerY + breakH + headH);
    const safeHL = escapeDrawtext(headlineGu);
    const safeLoc = locationGu ? escapeDrawtext(locationGu) : '';
    const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const anchorLabel = escapeDrawtext(anchorName || (anchorGender === 'MALE' ? 'ધ્રુવ (Dhruv)' : 'અનાયા (Anaya)'));
    // ---- Build input list ----
    // Input 0 = background
    // Input 1 = anchor image (loop)
    // Input 2 = news visual (image loop OR video)
    // Input 3 = audio narration
    // Input 4 = logo (optional)
    const bgColor = `color=c=#0E1A4A:s=${w}x${h}:d=${audioDur}:r=${fps}`;
    const inputArgs = [
        '-y',
        '-f', 'lavfi', '-i', bgColor, // 0: BG
        '-loop', '1', '-t', String(audioDur), '-i', anchorImagePath, // 1: anchor
    ];
    if (p.useRawVideo && p.input.rawVideoPath) {
        inputArgs.push('-stream_loop', '-1', '-t', String(audioDur), '-i', p.input.rawVideoPath); // 2: B-roll video
    }
    else {
        inputArgs.push('-loop', '1', '-t', String(audioDur), '-i', newsImgPath); // 2: news image
    }
    inputArgs.push('-i', audioPath); // 3: audio
    const audioInputIdx = 3;
    let logoIdx = -1;
    if (hasLogo) {
        inputArgs.push('-loop', '1', '-t', String(audioDur), '-i', p.logoPath); // 4: logo
        logoIdx = 4;
    }
    // ---- Filter Complex ----
    const fcParts = [];
    // Anchor panel: scale + subtle zoom (1.0 → 1.03 over audioDur to simulate breathing)
    fcParts.push(`[1:v]scale=${ancW * 2}:${ancH * 2}:force_original_aspect_ratio=increase,crop=${ancW * 2}:${ancH * 2},` +
        `zoompan=z='min(1+0.001*on/${fps},1.03)':x='iw/2-(iw/zoom/2)':y='0':d=${frames}:s=${ancW}x${ancH}:fps=${fps},` +
        `setsar=1[ancpan]`);
    // News visual panel: Ken Burns zoom + pan
    if (p.useRawVideo && p.input.rawVideoPath) {
        fcParts.push(`[2:v]scale=${newsW}:${newsH}:force_original_aspect_ratio=increase,crop=${newsW}:${newsH},setsar=1[broll]`);
    }
    else {
        fcParts.push(`[2:v]scale=${newsW * 2}:${newsH * 2}:force_original_aspect_ratio=increase,crop=${newsW * 2}:${newsH * 2},` +
            `zoompan=z='min(zoom+0.0006,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${newsW}x${newsH}:fps=${fps},` +
            `setsar=1[broll]`);
    }
    // Compose base: BG → anchor → white border → news visual
    fcParts.push(`[0:v][ancpan]overlay=x=0:y=0[s0]`);
    fcParts.push(`[s0]drawbox=x=${newsX - 4}:y=${newsY - 4}:w=${newsW + 8}:h=${newsH + 8}:color=white:t=fill[s1]`);
    fcParts.push(`[s1][broll]overlay=x=${newsX}:y=${newsY}[s2]`);
    // Semi-transparent dark overlay at bottom of anchor panel (for name bar)
    fcParts.push(`[s2]drawbox=x=0:y=${ancH - Math.round(h * 0.055)}:w=${ancW}:h=${Math.round(h * 0.055)}:color=0x0E1A4A@0.85:t=fill[s3]`);
    let cur = 's3';
    // Logo overlay
    if (hasLogo && logoIdx > 0) {
        fcParts.push(`[${logoIdx}:v]scale=${logoW}:-1[lg]`);
        fcParts.push(`[${cur}][lg]overlay=x=${Math.round(w * 0.025)}:y=${Math.round(h * 0.03)}[s4]`);
        cur = 's4';
    }
    // ---- Animated waveform bars on anchor panel to simulate speaking ----
    // 5 vertical bars that animate up/down using sine waves at different frequencies
    if (hasFonts) {
        const barW = Math.round(w * 0.014);
        const barBaseY = ancH - Math.round(h * 0.045);
        const barStartX = Math.round(w * 0.08);
        const barSpacing = Math.round(w * 0.022);
        const maxBarH = Math.round(h * 0.028);
        const freqs = [2.1, 3.3, 1.7, 4.0, 2.8]; // different sine frequencies per bar
        const waveFilters = [];
        for (let i = 0; i < 5; i++) {
            const bx = barStartX + i * barSpacing;
            const freq = freqs[i];
            // drawbox with dynamic height using expressions — FFmpeg doesn't support dynamic y, 
            // so we draw 3 overlapping bars with offsets to simulate wave
            waveFilters.push(`drawbox=x=${bx}:y=${barBaseY - maxBarH}:w=${barW}:h=${maxBarH}:color=#ED1C2E@0.9:t=fill:enable='gt(sin(t*${freq}*PI),0.3)'`);
            waveFilters.push(`drawbox=x=${bx}:y=${barBaseY - Math.round(maxBarH * 0.5)}:w=${barW}:h=${Math.round(maxBarH * 0.5)}:color=#ED1C2E@0.9:t=fill:enable='lte(sin(t*${freq}*PI),0.3)'`);
        }
        // Anchor name label
        const sNext = `s${parseInt(cur.replace('s', '')) + 1}`;
        fcParts.push(`[${cur}]${waveFilters.join(',')},drawtext=fontfile='${fb}':text='${anchorLabel}':fontcolor=#FFD600:fontsize=${Math.round(h * 0.022)}:x=${Math.round(w * 0.025)}:y=${ancH - Math.round(h * 0.038)}[${sNext}]`);
        cur = sNext;
    }
    // ---- Lower-third graphics ----
    const ltFilters = [];
    // Red BREAKING NEWS strip
    ltFilters.push(`drawbox=x=0:y=${lowerY}:w=${Math.round(w * 0.26)}:h=${breakH}:color=#ED1C2E:t=fill`);
    if (hasFonts) {
        ltFilters.push(`drawtext=fontfile='${fb}':text='BREAKING NEWS':fontcolor=white:fontsize=${Math.round(h * 0.032)}:x=${Math.round(w * 0.02)}:y=${lowerY + Math.round(breakH * 0.22)}`);
    }
    // White headline bar
    ltFilters.push(`drawbox=x=0:y=${lowerY + breakH}:w=${w}:h=${headH}:color=white:t=fill`);
    // Red BN News corner on headline bar
    ltFilters.push(`drawbox=x=${Math.round(w * 0.85)}:y=${lowerY + breakH}:w=${Math.round(w * 0.15)}:h=${headH}:color=#ED1C2E:t=fill`);
    if (hasFonts) {
        ltFilters.push(`drawtext=fontfile='${fb}':text='${safeHL}':fontcolor=#111827:fontsize=${Math.round(h * 0.038)}:x=${Math.round(w * 0.03)}:y=${lowerY + breakH + Math.round(headH * 0.28)}`);
        ltFilters.push(`drawtext=fontfile='${fb}':text='BN NEWS':fontcolor=white:fontsize=${Math.round(h * 0.028)}:x=${Math.round(w * 0.87)}:y=${lowerY + breakH + Math.round(headH * 0.18)}`);
        ltFilters.push(`drawtext=fontfile='${fb}':text='ગુજરાતી':fontcolor=#FFD600:fontsize=${Math.round(h * 0.025)}:x=${Math.round(w * 0.88)}:y=${lowerY + breakH + Math.round(headH * 0.56)}`);
    }
    // Ticker bar (light gray bg + dark navy date block + scrolling text)
    ltFilters.push(`drawbox=x=0:y=${lowerY + breakH + headH}:w=${w}:h=${tickH}:color=#F3F4F6:t=fill`);
    ltFilters.push(`drawbox=x=0:y=${lowerY + breakH + headH}:w=${Math.round(w * 0.14)}:h=${tickH}:color=#171F50:t=fill`);
    if (hasFonts) {
        ltFilters.push(`drawtext=fontfile='${fb}':text='${escapeDrawtext(dateStr)}':fontcolor=white:fontsize=${Math.round(h * 0.025)}:x=${Math.round(w * 0.018)}:y=${lowerY + breakH + headH + Math.round(tickH * 0.25)}`);
        ltFilters.push(`drawtext=fontfile='${fr}':text='ગુજરાત, ભારત અને વિશ્વના મહત્વપૂર્ણ સમાચાર  |  BN News Gujarati - 24x7':fontcolor=#171F50:fontsize=${Math.round(h * 0.026)}:x=${Math.round(w * 0.17)}:y=${lowerY + breakH + headH + Math.round(tickH * 0.25)}`);
    }
    // Location pill top-right
    if (safeLoc && hasFonts) {
        ltFilters.push(`drawbox=x=${Math.round(w * 0.85)}:y=${Math.round(h * 0.04)}:w=${Math.round(w * 0.12)}:h=${Math.round(h * 0.045)}:color=#ED1C2E:t=fill`);
        ltFilters.push(`drawtext=fontfile='${fb}':text='${safeLoc}':fontcolor=white:fontsize=${Math.round(h * 0.024)}:x=${Math.round(w * 0.865)}:y=${Math.round(h * 0.05)}`);
    }
    const finalLabel = `s_final`;
    const prevLabel = cur;
    fcParts.push(`[${prevLabel}]${ltFilters.join(',')},format=yuv420p[${finalLabel}]`);
    await execFileAsync(ffmpeg, [
        ...inputArgs,
        '-filter_complex', fcParts.join(';'),
        '-map', `[${finalLabel}]`,
        '-map', `${audioInputIdx}:a`,
        '-c:v', 'libx264', '-preset', 'veryfast', '-r', String(fps),
        '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
        '-t', String(audioDur),
        p.mainPath,
    ], { timeout: 480000 });
}
// ---------------------------------------------------------------------------
// VERTICAL BROADCAST SEGMENT (9:16) — Stacked: Anchor Top, News Visual Mid, Graphics Bottom
// ---------------------------------------------------------------------------
async function generateVerticalBroadcast(ffmpeg, p) {
    const { w, h, fps, audioDur, newsImgPath, hasLogo } = p;
    const { headlineGu, anchorImagePath, audioPath, anchorGender, anchorName } = p.input;
    const fb = fontPath('Bold');
    const fr = fontPath('Regular');
    const hasFonts = fs_1.default.existsSync(path_1.default.join(ASSETS_DIR, 'fonts', 'NotoSansGujarati-Bold.ttf'));
    const ancW = w;
    const ancH = Math.round(h * 0.42);
    const newsW = w;
    const newsH = Math.round(h * 0.32);
    const newsY = ancH;
    const frames = Math.ceil(audioDur * fps);
    const logoW = Math.round(w * 0.2);
    const lowerY = ancH + newsH;
    const lowerH = h - lowerY;
    const breakH = Math.round(lowerH * 0.22);
    const headH = Math.round(lowerH * 0.44);
    const tickH = lowerH - breakH - headH;
    const safeHL = escapeDrawtext(headlineGu);
    const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const anchorLabel = escapeDrawtext(anchorName || (anchorGender === 'MALE' ? 'ધ્રુવ' : 'અનાયા'));
    const inputArgs = [
        '-y',
        '-f', 'lavfi', '-i', `color=c=#0E1A4A:s=${w}x${h}:d=${audioDur}:r=${fps}`,
        '-loop', '1', '-t', String(audioDur), '-i', anchorImagePath,
    ];
    if (p.useRawVideo && p.input.rawVideoPath) {
        inputArgs.push('-stream_loop', '-1', '-t', String(audioDur), '-i', p.input.rawVideoPath);
    }
    else {
        inputArgs.push('-loop', '1', '-t', String(audioDur), '-i', newsImgPath);
    }
    inputArgs.push('-i', audioPath);
    const audioInputIdx = 3;
    let logoIdx = -1;
    if (hasLogo) {
        inputArgs.push('-loop', '1', '-t', String(audioDur), '-i', p.logoPath);
        logoIdx = 4;
    }
    const fcParts = [];
    // Anchor panel (top 42%)
    fcParts.push(`[1:v]scale=${ancW * 2}:${ancH * 2}:force_original_aspect_ratio=increase,crop=${ancW * 2}:${ancH * 2},` +
        `zoompan=z='min(1+0.0008*on/${fps},1.02)':x='iw/2-(iw/zoom/2)':y='0':d=${frames}:s=${ancW}x${ancH}:fps=${fps},setsar=1[ancpan]`);
    // News visual (middle 32%)
    if (p.useRawVideo && p.input.rawVideoPath) {
        fcParts.push(`[2:v]scale=${newsW}:${newsH}:force_original_aspect_ratio=increase,crop=${newsW}:${newsH},setsar=1[broll]`);
    }
    else {
        fcParts.push(`[2:v]scale=${newsW * 2}:${newsH * 2}:force_original_aspect_ratio=increase,crop=${newsW * 2}:${newsH * 2},` +
            `zoompan=z='min(zoom+0.0004,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${newsW}x${newsH}:fps=${fps},setsar=1[broll]`);
    }
    fcParts.push(`[0:v][ancpan]overlay=x=0:y=0[s0]`);
    fcParts.push(`[s0][broll]overlay=x=0:y=${newsY}[s1]`);
    fcParts.push(`[s1]drawbox=x=0:y=${ancH - Math.round(h * 0.038)}:w=${ancW}:h=${Math.round(h * 0.038)}:color=0x0E1A4A@0.85:t=fill[s2]`);
    let cur = 's2';
    if (hasLogo && logoIdx > 0) {
        fcParts.push(`[${logoIdx}:v]scale=${logoW}:-1[lg]`);
        fcParts.push(`[${cur}][lg]overlay=x=${Math.round(w * 0.04)}:y=${Math.round(h * 0.02)}[s3]`);
        cur = 's3';
    }
    const ltFilters = [];
    ltFilters.push(`drawbox=x=0:y=${lowerY}:w=${w}:h=${breakH}:color=#ED1C2E:t=fill`);
    if (hasFonts) {
        ltFilters.push(`drawtext=fontfile='${fb}':text='BREAKING NEWS':fontcolor=white:fontsize=${Math.round(h * 0.028)}:x=(w-text_w)/2:y=${lowerY + Math.round(breakH * 0.22)}`);
        ltFilters.push(`drawtext=fontfile='${fb}':text='${anchorLabel}':fontcolor=#FFD600:fontsize=${Math.round(h * 0.018)}:x=${Math.round(w * 0.04)}:y=${ancH - Math.round(h * 0.03)}`);
    }
    ltFilters.push(`drawbox=x=0:y=${lowerY + breakH}:w=${w}:h=${headH}:color=white:t=fill`);
    if (hasFonts) {
        ltFilters.push(`drawtext=fontfile='${fb}':text='${safeHL}':fontcolor=#111827:fontsize=${Math.round(h * 0.03)}:x=${Math.round(w * 0.04)}:y=${lowerY + breakH + Math.round(headH * 0.18)}:line_spacing=8`);
    }
    ltFilters.push(`drawbox=x=0:y=${lowerY + breakH + headH}:w=${w}:h=${tickH}:color=#F3F4F6:t=fill`);
    ltFilters.push(`drawbox=x=0:y=${lowerY + breakH + headH}:w=${Math.round(w * 0.28)}:h=${tickH}:color=#171F50:t=fill`);
    if (hasFonts) {
        ltFilters.push(`drawtext=fontfile='${fb}':text='${escapeDrawtext(dateStr)}':fontcolor=white:fontsize=${Math.round(h * 0.018)}:x=${Math.round(w * 0.03)}:y=${lowerY + breakH + headH + Math.round(tickH * 0.25)}`);
        ltFilters.push(`drawtext=fontfile='${fr}':text='BN News Gujarati - 24x7':fontcolor=#171F50:fontsize=${Math.round(h * 0.019)}:x=${Math.round(w * 0.3)}:y=${lowerY + breakH + headH + Math.round(tickH * 0.25)}`);
    }
    fcParts.push(`[${cur}]${ltFilters.join(',')},format=yuv420p[s_final]`);
    await execFileAsync(ffmpeg, [
        ...inputArgs,
        '-filter_complex', fcParts.join(';'),
        '-map', '[s_final]',
        '-map', `${audioInputIdx}:a`,
        '-c:v', 'libx264', '-preset', 'veryfast', '-r', String(fps),
        '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
        '-t', String(audioDur),
        p.mainPath,
    ], { timeout: 480000 });
}
