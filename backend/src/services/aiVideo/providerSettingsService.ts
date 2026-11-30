import axios from 'axios';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import { prisma } from '../../config/prisma.js';
import { encryptToken, decryptToken } from '../encryptionService.js';

const execFileAsync = promisify(execFile);

export function getFfmpegPath(): string {
  try {
    const staticPath = require('ffmpeg-static');
    if (staticPath && fs.existsSync(staticPath)) return staticPath;
  } catch {
    // fallback to PATH
  }
  return 'ffmpeg';
}

export function getFfprobePath(): string {
  try {
    const probe = require('ffprobe-static');
    if (probe?.path && fs.existsSync(probe.path)) return probe.path;
  } catch {
    // fallback to PATH
  }
  return 'ffprobe';
}

export interface AiVideoProviderConfig {
  llmProvider: string;
  ollamaUrl: string;
  ollamaModel: string;
  llmApiKey: string;
  ttsProvider: string;
  voiceboxUrl: string;
  indicF5Url: string;
  maya2Url: string;
  localTtsUrl: string;
  ttsApiUrl: string;
  ttsApiKey: string;
  videoProvider: string;
  musetalkUrl: string;
  gpuRenderUrl: string;
  gpuApiKey: string;
  // Google Veo / Video AI Config
  googleApiType: string;
  googleVideoApiKey: string;
  googleProjectId: string;
  googleRegion: string;
  googleVideoModel: string;
  googleFallbackModel: string;
  googleVideoResolution: string;
  googleVideoDuration: string;
  googleAudioEnabled: string;
  googleReferenceImageEnabled: string;
  googleSampleCount: string;
  googleVertexToken: string;
}

const SETTING_KEYS: (keyof AiVideoProviderConfig)[] = [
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
  'googleApiType',
  'googleVideoApiKey',
  'googleProjectId',
  'googleRegion',
  'googleVideoModel',
  'googleFallbackModel',
  'googleVideoResolution',
  'googleVideoDuration',
  'googleAudioEnabled',
  'googleReferenceImageEnabled',
  'googleSampleCount',
  'googleVertexToken',
];

const SECRET_KEYS = new Set<keyof AiVideoProviderConfig>([
  'llmApiKey',
  'ttsApiKey',
  'gpuApiKey',
  'googleVideoApiKey',
  'googleVertexToken',
]);

const DEFAULTS: AiVideoProviderConfig = {
  llmProvider: process.env.AI_VIDEO_LLM_PROVIDER || 'AUTO',
  ollamaUrl: process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'llama3.1',
  llmApiKey: '',
  ttsProvider: process.env.AI_VIDEO_TTS_PROVIDER || 'EDGE_NEURAL_TTS',
  voiceboxUrl: process.env.VOICEBOX_URL || 'http://127.0.0.1:8000',
  indicF5Url: process.env.INDICF5_URL || '',
  maya2Url: process.env.MAYA2_URL || '',
  localTtsUrl: process.env.LOCAL_TTS_URL || '',
  ttsApiUrl: process.env.TTS_API_URL || '',
  ttsApiKey: process.env.TTS_API_KEY || '',
  videoProvider: process.env.AI_VIDEO_RENDER_PROVIDER || 'GOOGLE_VEO',
  musetalkUrl: process.env.MUSETALK_URL || '',
  gpuRenderUrl: process.env.GPU_RENDER_URL || '',
  gpuApiKey: process.env.GPU_RENDER_API_KEY || '',
  googleApiType: process.env.GOOGLE_VIDEO_API_TYPE || 'GEMINI_API',
  googleVideoApiKey: process.env.GOOGLE_VIDEO_API_KEY || '',
  googleProjectId: process.env.GOOGLE_CLOUD_PROJECT_ID || '',
  googleRegion: process.env.GOOGLE_CLOUD_REGION || 'us-central1',
  googleVideoModel: process.env.GOOGLE_VIDEO_MODEL || 'veo-3.1-generate-preview',
  googleFallbackModel: process.env.GOOGLE_VIDEO_FALLBACK_MODEL || 'veo-3.1-fast-generate-preview',
  googleVideoResolution: process.env.GOOGLE_VIDEO_RESOLUTION || '720p',
  googleVideoDuration: process.env.GOOGLE_VIDEO_DURATION || '6',
  googleAudioEnabled: process.env.GOOGLE_VIDEO_AUDIO_ENABLED || 'true',
  googleReferenceImageEnabled: process.env.GOOGLE_VIDEO_REF_IMAGE || 'true',
  googleSampleCount: '1',
  googleVertexToken: '',
};

function dbKey(field: keyof AiVideoProviderConfig): string {
  return `ai_video_${field}`;
}

export async function getProviderConfig(): Promise<AiVideoProviderConfig> {
  const result: AiVideoProviderConfig = { ...DEFAULTS };
  try {
    const rows = await prisma.websiteSetting.findMany({
      where: { key: { in: SETTING_KEYS.map(dbKey) } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    for (const k of SETTING_KEYS) {
      const val = map.get(dbKey(k));
      if (val !== undefined && val !== '') {
        result[k] = SECRET_KEYS.has(k) ? decryptToken(val) : val;
      }
    }
    // Fallback to existing gemini_api_key if googleVideoApiKey is not separately set
    if (!result.googleVideoApiKey) {
      const gRow = await prisma.websiteSetting.findUnique({ where: { key: 'gemini_api_key' } });
      if (gRow?.value?.trim()) {
        result.googleVideoApiKey = gRow.value.trim();
      } else if (process.env.GEMINI_API_KEY) {
        result.googleVideoApiKey = process.env.GEMINI_API_KEY;
      }
    }
  } catch {
    // Fallback to env defaults
  }
  return result;
}

export async function getSafeProviderConfigForClient() {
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
    googleApiType: cfg.googleApiType,
    hasGoogleVideoApiKey: Boolean(cfg.googleVideoApiKey),
    googleProjectId: cfg.googleProjectId,
    googleRegion: cfg.googleRegion,
    googleVideoModel: cfg.googleVideoModel,
    googleFallbackModel: cfg.googleFallbackModel,
    googleVideoResolution: cfg.googleVideoResolution,
    googleVideoDuration: cfg.googleVideoDuration,
    googleAudioEnabled: cfg.googleAudioEnabled === 'true',
    googleReferenceImageEnabled: cfg.googleReferenceImageEnabled === 'true',
    googleSampleCount: cfg.googleSampleCount,
    hasGoogleVertexToken: Boolean(cfg.googleVertexToken),
  };
}

export async function updateProviderConfig(input: Partial<Record<keyof AiVideoProviderConfig, any>>): Promise<void> {
  for (const k of SETTING_KEYS) {
    const raw = input[k];
    if (raw === undefined) continue;
    const trimmed = String(raw).trim();
    if (SECRET_KEYS.has(k) && (trimmed === '********' || trimmed === '')) continue;
    const storedValue = SECRET_KEYS.has(k) && trimmed ? encryptToken(trimmed) : trimmed;

    await prisma.websiteSetting.upsert({
      where: { key: dbKey(k) },
      update: { value: storedValue, group: 'ai_video' },
      create: { key: dbKey(k), value: storedValue, group: 'ai_video' },
    });
  }
}

async function pingHttp(url: string, timeoutMs = 2500): Promise<{ reachable: boolean; detail: string }> {
  if (!url) return { reachable: false, detail: 'URL રૂપરેખાંકિત નથી' };
  try {
    const res = await axios.get(url, { timeout: timeoutMs, validateStatus: () => true });
    return { reachable: res.status < 500, detail: `HTTP ${res.status}` };
  } catch (err: any) {
    return { reachable: false, detail: err.code || err.message || 'Unreachable' };
  }
}

export async function checkFfmpegAvailable(): Promise<{ available: boolean; path?: string; version?: string }> {
  const bin = getFfmpegPath();
  try {
    const { stdout } = await execFileAsync(bin, ['-version'], { timeout: 5000 });
    const firstLine = stdout.split('\n')[0]?.trim();
    return { available: true, path: bin, version: firstLine };
  } catch {
    return { available: false };
  }
}

export async function checkProvidersHealth() {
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
    prisma.websiteSetting.findUnique({ where: { key: 'gemini_api_key' } }).catch(() => null),
  ]);

  const hasGemini = Boolean(geminiRow?.value?.trim() || process.env.GEMINI_API_KEY || cfg.googleVideoApiKey);

  return {
    llm: {
      ollama: { available: ollama.reachable, url: cfg.ollamaUrl, model: cfg.ollamaModel, detail: ollama.detail },
      gemini: { available: hasGemini, detail: hasGemini ? 'API Key Configured' : 'API Key Missing' },
      factualFormatter: { available: true, detail: 'Built-in Gujarati broadcast formatter' },
    },
    tts: {
      edgeNeuralTts: {
        available: true,
        gujaratiSupported: true,
        voices: ['gu-IN-DhwaniNeural (Anaya)', 'gu-IN-NiranjanNeural (Dhruv)'],
        detail: 'Free Built-in Gujarati Neural TTS Active',
      },
      voicebox: { available: voicebox.reachable, url: cfg.voiceboxUrl, gujaratiSupported: false, detail: voicebox.detail },
      indicF5: { available: indicF5.reachable, url: cfg.indicF5Url, gujaratiSupported: true, detail: indicF5.detail },
      maya2: { available: maya2.reachable, url: cfg.maya2Url, gujaratiSupported: true, detail: maya2.detail },
      localTts: { available: localTts.reachable, url: cfg.localTtsUrl, gujaratiSupported: true, detail: localTts.detail },
      externalApi: { available: Boolean(cfg.ttsApiUrl), url: cfg.ttsApiUrl, gujaratiSupported: true },
    },
    video: {
      googleVeo: {
        configured: Boolean(cfg.googleVideoApiKey || cfg.googleVertexToken),
        apiType: cfg.googleApiType,
        model: cfg.googleVideoModel,
        fallbackModel: cfg.googleFallbackModel,
      },
      ffmpeg: { available: ffmpeg.available, version: ffmpeg.version || 'Not installed', path: ffmpeg.path },
      musetalk: { available: musetalk.reachable, url: cfg.musetalkUrl, detail: musetalk.detail },
      gpuRender: { available: gpuRender.reachable, url: cfg.gpuRenderUrl, detail: gpuRender.detail },
    },
  };
}
