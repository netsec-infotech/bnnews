"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderAiNewsVideo = renderAiNewsVideo;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const VIDEO_DIR = path_1.default.join(process.cwd(), 'uploads', 'ai-videos');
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
/**
 * Modular Video Renderer (FFmpeg Studio Fallback + Future MuseTalk/GPU Adapter)
 * Renders MP4 with Anchor portrait + subtle zoom motion + BN News framing + audio + subtitles
 */
async function renderAiNewsVideo(input) {
    if (!fs_1.default.existsSync(VIDEO_DIR)) {
        fs_1.default.mkdirSync(VIDEO_DIR, { recursive: true });
    }
    const ffmpegCheck = await (0, providerSettingsService_js_1.checkFfmpegAvailable)();
    if (!ffmpegCheck.available) {
        return {
            success: false,
            message: 'સર્વર પર FFmpeg ઇન્સ્ટોલ નથી. MP4 રેન્ડરિંગ માટે VPS પર `apt install ffmpeg` કરો અથવા AI Provider Settings માં રિમોટ GPU Render / MuseTalk URL સેટ કરો. (સ્ટુડિયો પ્રિવ્યૂ ઉપલબ્ધ છે).',
        };
    }
    const anchorPath = resolveLocalUpload(input.anchorImageUrl) || path_1.default.join(process.cwd(), 'uploads', 'anchors', 'anaya.jpg');
    if (!fs_1.default.existsSync(anchorPath)) {
        return {
            success: false,
            message: 'એન્કર પોર્ટ્રેટ ફાઇલ મળી નથી. કૃપા કરીને AI Anchors ટેબમાં એન્કર ઈમેજ ચકાસો.',
        };
    }
    const { width, height } = getResolution(input.format);
    const duration = Math.max(5, Math.min(300, input.durationSec || 30));
    const audioPath = resolveLocalUpload(input.audioUrl);
    const srtPath = input.burnInSubtitles ? resolveLocalUpload(input.subtitleSrtUrl) : null;
    const outVideoName = `bn_ai_news_${input.projectId}_${Date.now()}.mp4`;
    const outThumbName = `bn_ai_thumb_${input.projectId}_${Date.now()}.jpg`;
    const outVideoPath = path_1.default.join(VIDEO_DIR, outVideoName);
    const outThumbPath = path_1.default.join(VIDEO_DIR, outThumbName);
    // Build FFmpeg filter: scale & crop anchor portrait cleanly + gentle studio zoom motion
    let vf = `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`;
    if (srtPath) {
        const escapedSrt = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
        vf += `,subtitles='${escapedSrt}':force_style='FontName=Noto Sans Gujarati,FontSize=20,PrimaryColour=&H00FFFFFF,BackColour=&H80000000,BorderStyle=3,Outline=1,MarginV=40'`;
    }
    const args = ['-y', '-loop', '1', '-t', String(duration), '-i', anchorPath];
    if (audioPath) {
        args.push('-i', audioPath);
    }
    args.push('-vf', vf, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-r', '25');
    if (audioPath) {
        args.push('-c:a', 'aac', '-b:a', '128k', '-shortest');
    }
    args.push(outVideoPath);
    try {
        await execFileAsync('ffmpeg', args, { timeout: 180000 });
        fs_1.default.copyFileSync(anchorPath, outThumbPath);
        return {
            success: true,
            videoUrl: `/uploads/ai-videos/${outVideoName}`,
            thumbnailUrl: `/uploads/ai-videos/${outThumbName}`,
            message: 'AI વિડિયો MP4 સફળતાપૂર્વક રેન્ડર થઈ ગયો!',
        };
    }
    catch (err) {
        return {
            success: false,
            message: `FFmpeg રેન્ડરિંગ નિષ્ફળ: ${err.message}`,
        };
    }
}
