"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProviderConfig = getProviderConfig;
exports.getSafeProviderConfigForClient = getSafeProviderConfigForClient;
exports.updateProviderConfig = updateProviderConfig;
exports.checkFfmpegAvailable = checkFfmpegAvailable;
exports.checkProvidersHealth = checkProvidersHealth;
const axios_1 = __importDefault(require("axios"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const prisma_js_1 = require("../../config/prisma.js");
const encryptionService_js_1 = require("../encryptionService.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const SETTING_KEYS = [
    'llmProvider',
    'ollamaUrl',
    'ollamaModel',
    'llmApiKey',
    'ttsProvider',
    'voiceboxUrl',
    'indicF5Url',
    'maya2Url',
    'localTtsUrl',
    'ttsApiUrl',
    'ttsApiKey',
    'videoProvider',
    'musetalkUrl',
    'gpuRenderUrl',
    'gpuApiKey',
];
const SECRET_KEYS = new Set(['llmApiKey', 'ttsApiKey', 'gpuApiKey']);
const DEFAULTS = {
    llmProvider: process.env.AI_VIDEO_LLM_PROVIDER || 'AUTO',
    ollamaUrl: process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
    ollamaModel: process.env.OLLAMA_MODEL || 'llama3.1',
    llmApiKey: '',
    ttsProvider: process.env.AI_VIDEO_TTS_PROVIDER || 'VOICEBOX',
    voiceboxUrl: process.env.VOICEBOX_URL || 'http://127.0.0.1:8000',
    indicF5Url: process.env.INDICF5_URL || '',
    maya2Url: process.env.MAYA2_URL || '',
    localTtsUrl: process.env.LOCAL_TTS_URL || '',
    ttsApiUrl: process.env.TTS_API_URL || '',
    ttsApiKey: process.env.TTS_API_KEY || '',
    videoProvider: process.env.AI_VIDEO_RENDER_PROVIDER || 'FFMPEG_STUDIO',
    musetalkUrl: process.env.MUSETALK_URL || '',
    gpuRenderUrl: process.env.GPU_RENDER_URL || '',
    gpuApiKey: process.env.GPU_RENDER_API_KEY || '',
};
function dbKey(field) {
    return `ai_video_${field}`;
}
/**
 * Load full provider config (server-side only; decrypts secrets)
 */
async function getProviderConfig() {
    const result = { ...DEFAULTS };
    try {
        const rows = await prisma_js_1.prisma.websiteSetting.findMany({
            where: { key: { in: SETTING_KEYS.map(dbKey) } },
        });
        const map = new Map(rows.map((r) => [r.key, r.value]));
        for (const k of SETTING_KEYS) {
            const val = map.get(dbKey(k));
            if (val !== undefined && val !== '') {
                result[k] = SECRET_KEYS.has(k) ? (0, encryptionService_js_1.decryptToken)(val) : val;
            }
        }
    }
    catch {
        // Fallback to env defaults
    }
    return result;
}
/**
 * Safe sanitized config for admin UI (never exposes raw API keys)
 */
async function getSafeProviderConfigForClient() {
    const cfg = await getProviderConfig();
    return {
        llmProvider: cfg.llmProvider,
        ollamaUrl: cfg.ollamaUrl,
        ollamaModel: cfg.ollamaModel,
        hasLlmApiKey: Boolean(cfg.llmApiKey),
        ttsProvider: cfg.ttsProvider,
        voiceboxUrl: cfg.voiceboxUrl,
        indicF5Url: cfg.indicF5Url,
        maya2Url: cfg.maya2Url,
        localTtsUrl: cfg.localTtsUrl,
        ttsApiUrl: cfg.ttsApiUrl,
        hasTtsApiKey: Boolean(cfg.ttsApiKey),
        videoProvider: cfg.videoProvider,
        musetalkUrl: cfg.musetalkUrl,
        gpuRenderUrl: cfg.gpuRenderUrl,
        hasGpuApiKey: Boolean(cfg.gpuApiKey),
    };
}
/**
 * Save provider config securely into WebsiteSetting
 */
async function updateProviderConfig(input) {
    for (const k of SETTING_KEYS) {
        const raw = input[k];
        if (raw === undefined)
            continue;
        const trimmed = String(raw).trim();
        // Do not overwrite secret with empty placeholder unless explicitly clearing
        if (SECRET_KEYS.has(k) && trimmed === '********')
            continue;
        const storedValue = SECRET_KEYS.has(k) && trimmed ? (0, encryptionService_js_1.encryptToken)(trimmed) : trimmed;
        await prisma_js_1.prisma.websiteSetting.upsert({
            where: { key: dbKey(k) },
            update: { value: storedValue, group: 'ai_video' },
            create: { key: dbKey(k), value: storedValue, group: 'ai_video' },
        });
    }
}
async function pingHttp(url, timeoutMs = 2500) {
    if (!url)
        return { reachable: false, detail: 'URL રૂપરેખાંકિત નથી (Not configured)' };
    try {
        const res = await axios_1.default.get(url, { timeout: timeoutMs, validateStatus: () => true });
        return {
            reachable: res.status < 500,
            detail: `HTTP ${res.status}`,
        };
    }
    catch (err) {
        return { reachable: false, detail: err.code || err.message || 'Unreachable' };
    }
}
async function checkFfmpegAvailable() {
    try {
        const { stdout } = await execFileAsync('ffmpeg', ['-version'], { timeout: 3000 });
        const firstLine = stdout.split('\n')[0]?.trim();
        return { available: true, version: firstLine };
    }
    catch {
        return { available: false };
    }
}
/**
 * Check real availability & health of configured AI, TTS, and Video providers
 */
async function checkProvidersHealth() {
    const cfg = await getProviderConfig();
    const [ollama, voicebox, indicF5, maya2, localTts, musetalk, gpuRender, ffmpeg, geminiRow] = await Promise.all([
        pingHttp(`${cfg.ollamaUrl.replace(/\/$/, '')}/api/tags`),
        pingHttp(cfg.voiceboxUrl),
        pingHttp(cfg.indicF5Url),
        pingHttp(cfg.maya2Url),
        pingHttp(cfg.localTtsUrl),
        pingHttp(cfg.musetalkUrl),
        pingHttp(cfg.gpuRenderUrl),
        checkFfmpegAvailable(),
        prisma_js_1.prisma.websiteSetting.findUnique({ where: { key: 'gemini_api_key' } }).catch(() => null),
    ]);
    const hasGemini = Boolean(geminiRow?.value?.trim() || process.env.GEMINI_API_KEY);
    return {
        llm: {
            ollama: { available: ollama.reachable, url: cfg.ollamaUrl, model: cfg.ollamaModel, detail: ollama.detail },
            gemini: { available: hasGemini, detail: hasGemini ? 'API Key Configured' : 'API Key Missing' },
            factualFormatter: { available: true, detail: 'Built-in deterministic Gujarati broadcast formatter' },
        },
        tts: {
            voicebox: { available: voicebox.reachable, url: cfg.voiceboxUrl, gujaratiSupported: false, detail: voicebox.detail },
            indicF5: { available: indicF5.reachable, url: cfg.indicF5Url, gujaratiSupported: true, detail: indicF5.detail },
            maya2: { available: maya2.reachable, url: cfg.maya2Url, gujaratiSupported: true, detail: maya2.detail },
            localTts: { available: localTts.reachable, url: cfg.localTtsUrl, gujaratiSupported: true, detail: localTts.detail },
            externalApi: { available: Boolean(cfg.ttsApiUrl), url: cfg.ttsApiUrl, gujaratiSupported: true },
        },
        video: {
            ffmpeg: { available: ffmpeg.available, version: ffmpeg.version || 'Not installed on host' },
            musetalk: { available: musetalk.reachable, url: cfg.musetalkUrl, detail: musetalk.detail },
            gpuRender: { available: gpuRender.reachable, url: cfg.gpuRenderUrl, detail: gpuRender.detail },
        },
    };
}
