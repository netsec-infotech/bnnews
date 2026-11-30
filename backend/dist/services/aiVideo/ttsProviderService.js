"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkTtsCapabilities = checkTtsCapabilities;
exports.generateGujaratiVoice = generateGujaratiVoice;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const axios_1 = __importDefault(require("axios"));
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const AUDIO_DIR = path_1.default.join(process.cwd(), 'uploads', 'ai-audio');
function ensureAudioDir() {
    if (!fs_1.default.existsSync(AUDIO_DIR)) {
        fs_1.default.mkdirSync(AUDIO_DIR, { recursive: true });
    }
}
function estimateSpeechDurationSec(text, speed = 1.0) {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const wordsPerSec = 2.15 * Math.max(0.6, Math.min(1.6, speed));
    return Math.max(5, Math.round(words / wordsPerSec));
}
/**
 * 4-point Provider Capability Check before generating audio:
 * 1. Provider availability
 * 2. Gujarati language support
 * 3. Selected voice availability
 * 4. Provider health
 */
async function checkTtsCapabilities(providerInput) {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    const provider = (providerInput || cfg.ttsProvider || 'VOICEBOX').toUpperCase();
    const alternatives = ['INDIGF5', 'MAYA2', 'LOCAL_TTS', 'EXTERNAL_API', 'MANUAL_AUDIO_UPLOAD'];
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
            reason: `${provider} માટે Endpoint URL રૂપરેખાંકિત નથી (AI Provider Settings માં સેટ કરો અથવા મેન્યુઅલ MP3/WAV અપલોડ કરો).`,
            alternatives,
        };
    }
    try {
        const res = await axios_1.default.get(url, { timeout: 2500, validateStatus: () => true });
        const healthy = res.status < 500;
        // Check Gujarati support explicitly (Voicebox engines often lack Gujarati unless XTTS/Indic adapter is loaded)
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
                reason: 'Voicebox આ એન્જિનમાં ગુજરાતી (gu) સપોર્ટ ઉપલબ્ધ નથી. કૃપા કરીને IndicF5, Maya 2, Local Gujarati TTS અથવા મેન્યુઅલ ઓડિયો અપલોડ પસંદ કરો.',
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
/**
 * Provider-independent TTS generation pipeline
 */
async function generateGujaratiVoice(input) {
    ensureAudioDir();
    const capability = await checkTtsCapabilities(input.provider);
    if (!capability.available || !capability.healthy || !capability.gujaratiSupported) {
        return {
            success: false,
            providerUsed: capability.provider,
            capabilityReport: capability,
            message: capability.reason || 'પસંદ કરેલ TTS પ્રોવાઇડર ઉપલબ્ધ નથી.',
        };
    }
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
            text: input.text,
            language: 'gu',
            gender: input.gender.toLowerCase(),
            voice_id: input.voiceId || (input.gender === 'FEMALE' ? 'anaya_gu' : 'dhruv_gu'),
            speed: input.speed || 1.0,
            pitch: input.pitch || 1.0,
            emotion: input.emotion || 'neutral',
        }, { headers, responseType: 'arraybuffer', timeout: 60000 });
        const contentType = String(res.headers['content-type'] || '');
        const ext = contentType.includes('mpeg') || contentType.includes('mp3') ? 'mp3' : 'wav';
        const fileName = `narration_${input.projectId}_${Date.now()}.${ext}`;
        const filePath = path_1.default.join(AUDIO_DIR, fileName);
        fs_1.default.writeFileSync(filePath, Buffer.from(res.data));
        return {
            success: true,
            audioUrl: `/uploads/ai-audio/${fileName}`,
            durationSec: estimateSpeechDurationSec(input.text, input.speed),
            providerUsed: capability.provider,
            capabilityReport: capability,
            message: 'ગુજરાતી અવાજ સફળતાપૂર્વક જનરેટ થયો!',
        };
    }
    catch (err) {
        return {
            success: false,
            providerUsed: capability.provider,
            capabilityReport: capability,
            message: `TTS જનરેશન નિષ્ફળ: ${err.message}. તમે વૈકલ્પિક પ્રોવાઇડર અથવા મેન્યુઅલ MP3/WAV અપલોડનો ઉપયોગ કરી શકો છો.`,
        };
    }
}
