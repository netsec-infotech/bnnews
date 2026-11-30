"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeGujaratiForSpeech = normalizeGujaratiForSpeech;
exports.probeAudioDurationSec = probeAudioDurationSec;
exports.checkTtsCapabilities = checkTtsCapabilities;
exports.generateGujaratiVoice = generateGujaratiVoice;
exports.concatenateAudioFiles = concatenateAudioFiles;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const axios_1 = __importDefault(require("axios"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const AUDIO_DIR = path_1.default.join(process.cwd(), 'uploads', 'ai-audio');
function ensureAudioDir() {
    if (!fs_1.default.existsSync(AUDIO_DIR)) {
        fs_1.default.mkdirSync(AUDIO_DIR, { recursive: true });
    }
}
/**
 * Gujarati text normalization for natural spoken TV broadcast pronunciation
 */
function normalizeGujaratiForSpeech(raw) {
    return (raw || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\bદા\.ત\./g, 'દાખલા તરીકે')
        .replace(/\bરૂ\./g, 'રૂપિયા ')
        .replace(/\bકિ\.મી\./g, 'કિલોમીટર')
        .replace(/\bPM\b/g, 'પ્રધાનમંત્રી')
        .replace(/\bCM\b/g, 'મુખ્યમંત્રી')
        .replace(/\bRBI\b/g, 'આરબીઆઈ')
        .replace(/\bGST\b/g, 'જીએસટી')
        .replace(/\s+/g, ' ')
        .trim();
}
async function probeAudioDurationSec(filePath) {
    try {
        const ffprobe = (0, providerSettingsService_js_1.getFfprobePath)();
        const { stdout } = await execFileAsync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath], { timeout: 8000 });
        const dur = parseFloat(stdout.trim());
        if (!Number.isNaN(dur) && dur > 0)
            return Number(dur.toFixed(2));
    }
    catch {
        // fallback below
    }
    return 10;
}
async function checkTtsCapabilities(providerInput) {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    const provider = (providerInput || cfg.ttsProvider || 'EDGE_NEURAL_TTS').toUpperCase();
    const alternatives = ['EDGE_NEURAL_TTS', 'INDIGF5', 'MAYA2', 'LOCAL_TTS', 'EXTERNAL_API', 'MANUAL_AUDIO_UPLOAD'];
    if (provider === 'EDGE_NEURAL_TTS') {
        return {
            provider: 'EDGE_NEURAL_TTS',
            available: true,
            gujaratiSupported: true,
            voiceSupported: true,
            healthy: true,
            alternatives,
        };
    }
    const endpointMap = {
        VOICEBOX: cfg.voiceboxUrl,
        INDIGF5: cfg.indicF5Url,
        MAYA2: cfg.maya2Url,
        LOCAL_TTS: cfg.localTtsUrl,
        EXTERNAL_API: cfg.ttsApiUrl,
    };
    const url = endpointMap[provider] || '';
    if (!url) {
        return {
            provider,
            available: false,
            gujaratiSupported: provider !== 'VOICEBOX',
            voiceSupported: false,
            healthy: false,
            reason: `${provider} માટે Endpoint URL રૂપરેખાંકિત નથી (EDGE_NEURAL_TTS નો ઉપયોગ કરો અથવા URL સેટ કરો).`,
            alternatives,
        };
    }
    try {
        const res = await axios_1.default.get(url, { timeout: 2500, validateStatus: () => true });
        const healthy = res.status < 500;
        let gujaratiSupported = provider !== 'VOICEBOX';
        if (provider === 'VOICEBOX' && res.data && Array.isArray(res.data.languages)) {
            gujaratiSupported = res.data.languages.includes('gu') || res.data.languages.includes('gujarati');
        }
        if (!gujaratiSupported) {
            return {
                provider,
                available: healthy,
                gujaratiSupported: false,
                voiceSupported: true,
                healthy,
                reason: 'Voicebox માં ગુજરાતી (gu) સપોર્ટ ઉપલબ્ધ નથી. EDGE_NEURAL_TTS અથવા IndicF5 પસંદ કરો.',
                alternatives,
            };
        }
        return {
            provider,
            available: healthy,
            gujaratiSupported: true,
            voiceSupported: true,
            healthy,
            alternatives,
        };
    }
    catch (err) {
        return {
            provider,
            available: false,
            gujaratiSupported: provider !== 'VOICEBOX',
            voiceSupported: false,
            healthy: false,
            reason: `${provider} સર્વર (${url}) ઉપલબ્ધ નથી (${err.code || err.message}).`,
            alternatives,
        };
    }
}
async function synthesizeWithEdgeNeuralTts(text, gender, speed = 1.0, pitch = 1.0, outPath) {
    const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
    const tts = new MsEdgeTTS();
    // Permanent Gujarati Neural Presenter Voices:
    // Anaya -> gu-IN-DhwaniNeural (Female)
    // Dhruv -> gu-IN-NiranjanNeural (Male)
    const voiceName = gender === 'MALE' ? 'gu-IN-NiranjanNeural' : 'gu-IN-DhwaniNeural';
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const ratePct = Math.round((speed - 1) * 100);
    const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;
    const pitchHz = Math.round((pitch - 1) * 30);
    const pitchStr = `${pitchHz >= 0 ? '+' : ''}${pitchHz}Hz`;
    const { audioStream } = tts.toStream(text, { rate: rateStr, pitch: pitchStr });
    const chunks = [];
    for await (const chunk of audioStream) {
        chunks.push(Buffer.from(chunk));
    }
    const finalBuf = Buffer.concat(chunks);
    if (finalBuf.length < 512) {
        throw new Error('ગુજરાતી Neural TTS ખાલી ઓડિયો રિટર્ન કર્યો.');
    }
    fs_1.default.writeFileSync(outPath, finalBuf);
}
/**
 * Provider-independent Gujarati Voice Generation with automatic free Neural TTS fallback
 */
async function generateGujaratiVoice(input) {
    ensureAudioDir();
    const normalizedText = normalizeGujaratiForSpeech(input.text);
    if (!normalizedText) {
        return {
            success: false,
            providerUsed: 'NONE',
            capabilityReport: await checkTtsCapabilities(input.provider),
            message: 'ઓડિયો જનરેટ કરવા માટે ગુજરાતી સ્ક્રિપ્ટ ખાલી છે.',
        };
    }
    const capability = await checkTtsCapabilities(input.provider);
    const tag = input.segmentTag ? `_${input.segmentTag}` : '';
    const fileName = `narration_${input.projectId}${tag}_${Date.now()}.mp3`;
    const filePath = path_1.default.join(AUDIO_DIR, fileName);
    // 1. Try primary configured HTTP provider if healthy & supports Gujarati
    if (capability.provider !== 'EDGE_NEURAL_TTS' && capability.available && capability.healthy && capability.gujaratiSupported) {
        const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
        const endpointMap = {
            VOICEBOX: cfg.voiceboxUrl,
            INDIGF5: cfg.indicF5Url,
            MAYA2: cfg.maya2Url,
            LOCAL_TTS: cfg.localTtsUrl,
            EXTERNAL_API: cfg.ttsApiUrl,
        };
        const baseUrl = endpointMap[capability.provider];
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (cfg.ttsApiKey && capability.provider === 'EXTERNAL_API') {
                headers.Authorization = `Bearer ${cfg.ttsApiKey}`;
            }
            const res = await axios_1.default.post(`${baseUrl.replace(/\/$/, '')}/synthesize`, {
                text: normalizedText,
                language: 'gu',
                gender: input.gender.toLowerCase(),
                voice_id: input.voiceId || (input.gender === 'FEMALE' ? 'anaya_gu' : 'dhruv_gu'),
                speed: input.speed || 1.0,
                pitch: input.pitch || 1.0,
                emotion: input.emotion || 'neutral',
            }, { headers, responseType: 'arraybuffer', timeout: 60000 });
            fs_1.default.writeFileSync(filePath, Buffer.from(res.data));
            const dur = await probeAudioDurationSec(filePath);
            return {
                success: true,
                audioUrl: `/uploads/ai-audio/${fileName}`,
                durationSec: Math.round(dur),
                providerUsed: capability.provider,
                capabilityReport: capability,
                message: `ગુજરાતી અવાજ ${capability.provider} દ્વારા સફળતાપૂર્વક જનરેટ થયો!`,
            };
        }
        catch {
            // Fall through to built-in free Gujarati Neural TTS
        }
    }
    // 2. Built-in Free Gujarati Neural TTS (gu-IN-DhwaniNeural / gu-IN-NiranjanNeural)
    try {
        await synthesizeWithEdgeNeuralTts(normalizedText, input.gender, input.speed || 1.0, input.pitch || 1.0, filePath);
        const dur = await probeAudioDurationSec(filePath);
        const voiceLabel = input.gender === 'MALE' ? 'Dhruv (gu-IN-NiranjanNeural)' : 'Anaya (gu-IN-DhwaniNeural)';
        return {
            success: true,
            audioUrl: `/uploads/ai-audio/${fileName}`,
            durationSec: Math.max(3, Math.round(dur)),
            providerUsed: `EDGE_NEURAL_TTS:${voiceLabel}`,
            capabilityReport: await checkTtsCapabilities('EDGE_NEURAL_TTS'),
            message: `ગુજરાતી અવાજ (${voiceLabel}) સફળતાપૂર્વક જનરેટ થયો!`,
        };
    }
    catch (err) {
        return {
            success: false,
            providerUsed: capability.provider,
            capabilityReport: capability,
            message: `ગુજરાતી TTS નિષ્ફળ: ${err.message}. કૃપા કરીને મેન્યુઅલ MP3/WAV અપલોડ કરો અથવા ફરી પ્રયાસ કરો.`,
        };
    }
}
/**
 * Concatenate multiple segment MP3 files into one seamless narration track using FFmpeg
 */
async function concatenateAudioFiles(audioPaths, outPath) {
    const ffmpeg = (0, providerSettingsService_js_1.getFfmpegPath)();
    const listFile = `${outPath}.txt`;
    const lines = audioPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n');
    fs_1.default.writeFileSync(listFile, lines, 'utf8');
    try {
        await execFileAsync(ffmpeg, ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c:a', 'libmp3lame', '-b:a', '128k', outPath], { timeout: 60000 });
    }
    finally {
        if (fs_1.default.existsSync(listFile))
            fs_1.default.unlinkSync(listFile);
    }
}
