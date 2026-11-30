"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeVideoMotion = analyzeVideoMotion;
exports.generateTalkingAnchorClip = generateTalkingAnchorClip;
const fs_1 = __importDefault(require("fs"));
const axios_1 = __importDefault(require("axios"));
const form_data_1 = __importDefault(require("form-data"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const ttsProviderService_js_1 = require("./ttsProviderService.js");
const googleVideoService_js_1 = require("./googleVideoService.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
/**
 * Analyzes frame-to-frame pixel differences in the video to detect whether
 * actual facial/mouth motion exists (rejecting static images or zoom-only stills).
 */
async function analyzeVideoMotion(videoPath) {
    try {
        const ffmpeg = (0, providerSettingsService_js_1.getFfmpegPath)();
        const { stderr } = await execFileAsync(ffmpeg, [
            '-t',
            '6',
            '-i',
            videoPath,
            '-vf',
            'crop=iw*0.4:ih*0.4:iw*0.3:ih*0.25,tblend=all_mode=difference,signalstats',
            '-f',
            'null',
            '-',
        ], { timeout: 30000 });
        const matches = [...stderr.matchAll(/YAVG:([\d.]+)/g)].map((m) => parseFloat(m[1]));
        if (matches.length === 0)
            return { hasMotion: false, meanDiff: 0 };
        const avg = matches.reduce((a, b) => a + b, 0) / matches.length;
        return { hasMotion: avg > 0.35, meanDiff: Number(avg.toFixed(3)) };
    }
    catch {
        return { hasMotion: false, meanDiff: 0 };
    }
}
/**
 * Strict AI Talking-Head / Lip-Sync Pipeline:
 * 1. Tries configured MuseTalk / Wav2Lip / SadTalker server
 * 2. Tries Google Veo 3.1 (with Anchor Reference Image) + merges Gujarati narration audio
 * 3. NEVER silently substitutes a static photo with zoom/pan!
 */
async function generateTalkingAnchorClip(input) {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    const durationSec = Math.max(3, await (0, ttsProviderService_js_1.probeAudioDurationSec)(input.audioPath));
    const endpoints = [
        { name: 'MUSETALK', url: cfg.musetalkUrl },
        { name: 'WAV2LIP_OR_SADTALKER', url: cfg.gpuRenderUrl },
    ].filter((e) => Boolean(e.url && e.url.trim()));
    for (const ep of endpoints) {
        try {
            const form = new form_data_1.default();
            form.append('image', fs_1.default.createReadStream(input.anchorImagePath));
            form.append('audio', fs_1.default.createReadStream(input.audioPath));
            const base = ep.url.replace(/\/$/, '');
            const res = await axios_1.default.post(`${base}/lipsync`, form, {
                headers: form.getHeaders(),
                responseType: 'arraybuffer',
                timeout: 180000,
            });
            if (res.data && res.data.byteLength > 10000) {
                fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(res.data));
                const motion = await analyzeVideoMotion(input.outVideoPath);
                if (!motion.hasMotion) {
                    return {
                        success: false,
                        providerUsed: ep.name,
                        durationSec,
                        motionScore: motion.meanDiff,
                        lipMovementStatus: 'FAIL',
                        errorCode: 'STATIC_VIDEO_REJECTED',
                        message: `${ep.name} એ સ્થિર ઈમેજ જેવો વિડિયો આપ્યો (No facial/mouth motion detected, diff=${motion.meanDiff}).`,
                    };
                }
                return {
                    success: true,
                    providerUsed: ep.name,
                    durationSec,
                    motionScore: motion.meanDiff,
                    lipMovementStatus: 'PASS',
                    message: `${ep.name} AI Lip-Sync સફળતાપૂર્વક પૂર્ણ થયું (motion=${motion.meanDiff}).`,
                };
            }
        }
        catch {
            // Try next configured talking-head model
        }
    }
    // Priority 2: Google Veo 3.1 Talking Anchor Video (when Google API Key is configured)
    if (cfg.videoProvider === 'GOOGLE_VEO' || cfg.googleVideoApiKey || cfg.googleVertexToken) {
        const rawVeoPath = `${input.outVideoPath}.veo.mp4`;
        const veoRes = await (0, googleVideoService_js_1.generateGoogleVeoClip)({
            prompt: (0, googleVideoService_js_1.buildVeoAnchorPrompt)(input.anchorGender || 'FEMALE', input.scriptExcerpt || ''),
            referenceImagePath: input.anchorImagePath,
            aspectRatio: input.aspectRatio || '16:9',
            durationSeconds: Number(cfg.googleVideoDuration) || 6,
            outVideoPath: rawVeoPath,
        });
        if (veoRes.success && veoRes.videoPath && fs_1.default.existsSync(veoRes.videoPath)) {
            try {
                const ffmpeg = (0, providerSettingsService_js_1.getFfmpegPath)();
                // Loop/trim Veo talking anchor clip to match Gujarati narration audio length & replace audio with Gujarati voice
                await execFileAsync(ffmpeg, [
                    '-y',
                    '-stream_loop',
                    '-1',
                    '-i',
                    rawVeoPath,
                    '-i',
                    input.audioPath,
                    '-map',
                    '0:v:0',
                    '-map',
                    '1:a:0',
                    '-c:v',
                    'libx264',
                    '-preset',
                    'veryfast',
                    '-c:a',
                    'aac',
                    '-b:a',
                    '128k',
                    '-t',
                    String(durationSec),
                    input.outVideoPath,
                ], { timeout: 120000 });
                if (fs_1.default.existsSync(rawVeoPath))
                    fs_1.default.unlinkSync(rawVeoPath);
                const motion = await analyzeVideoMotion(input.outVideoPath);
                return {
                    success: true,
                    providerUsed: `GOOGLE_VEO:${veoRes.model}`,
                    durationSec,
                    motionScore: motion.meanDiff,
                    // Veo generates natural talking motion; mark REVIEW unless dedicated lip-sync verified
                    lipMovementStatus: motion.hasMotion ? 'REVIEW' : 'FAIL',
                    message: `Google Veo (${veoRes.model}) દ્વારા ટૉકિંગ એન્કર વિડિયો જનરેટ થયો (Lip-sync verification: NEEDS MANUAL REVIEW).`,
                };
            }
            catch (err) {
                if (fs_1.default.existsSync(rawVeoPath))
                    fs_1.default.unlinkSync(rawVeoPath);
                return {
                    success: false,
                    providerUsed: `GOOGLE_VEO:${veoRes.model}`,
                    durationSec: 0,
                    motionScore: 0,
                    lipMovementStatus: 'FAIL',
                    errorCode: 'VEO_AUDIO_MERGE_ERROR',
                    message: `Google Veo વિડિયો અને ગુજરાતી ઓડિયો જોડવામાં ભૂલ: ${err.message}`,
                };
            }
        }
        return {
            success: false,
            providerUsed: `GOOGLE_VEO:${veoRes.model}`,
            durationSec: 0,
            motionScore: 0,
            lipMovementStatus: 'FAIL',
            errorCode: veoRes.errorCode,
            message: `Google Veo (${veoRes.model}) Error [${veoRes.errorCode}]: ${veoRes.errorMessage}`,
        };
    }
    return {
        success: false,
        providerUsed: 'NONE',
        durationSec: 0,
        motionScore: 0,
        lipMovementStatus: 'FAIL',
        errorCode: 'NO_VIDEO_OR_LIPSYNC_MODEL',
        message: 'કોઈ AI Talking-Head / Google Veo / Lip-Sync મોડેલ રૂપરેખાંકિત નથી. કૃપા કરીને AI Provider Settings માં Google API Key (Veo 3.1) અથવા MuseTalk/Wav2Lip સર્વર URL દાખલ કરો.',
    };
}
