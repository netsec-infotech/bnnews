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
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
/**
 * Analyzes frame-to-frame pixel differences in the video to detect whether
 * actual facial/mouth motion exists (rejecting static images or zoom-only stills).
 */
async function analyzeVideoMotion(videoPath) {
    try {
        const ffmpeg = (0, providerSettingsService_js_1.getFfmpegPath)();
        // Sample first 6 seconds, compute frame-to-frame difference in center-face region via signalstats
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
 * 1. Tries configured MuseTalk server (POST /lipsync)
 * 2. Tries configured Wav2Lip / SadTalker / LivePortrait / GPU talking-head endpoint
 * 3. NEVER silently substitutes a static photo with zoom/pan as a talking anchor!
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
    return {
        success: false,
        providerUsed: 'NONE',
        durationSec: 0,
        motionScore: 0,
        lipMovementStatus: 'FAIL',
        message: 'વાસ્તવિક AI Talking-Head / Lip-Sync મોડેલ (MuseTalk / Wav2Lip / SadTalker / LivePortrait) રૂપરેખાંકિત અથવા ચાલુ નથી. સ્ટેટિક ફોટોને AI ટૉકિંગ વિડિયો તરીકે માન્ય ગણવામાં આવતો નથી. કૃપા કરીને AI Provider Settings માં Lip-Sync સર્વર URL સેટ કરો અથવા તમારો રેકોર્ડ કરેલ ટૉકિંગ એન્કર વિડિયો (MP4) અપલોડ કરો.',
    };
}
