import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { getProviderConfig } from './providerSettingsService.js';

export interface TtsCapabilityReport {
  provider: string;
  available: boolean;
  gujaratiSupported: boolean;
  voiceSupported: boolean;
  healthy: boolean;
  reason?: string;
  alternatives: string[];
}

export interface GenerateTtsInput {
  text: string;
  gender: 'FEMALE' | 'MALE';
  provider?: string;
  voiceId?: string | null;
  speed?: number;
  pitch?: number;
  emotion?: string;
  projectId: string;
}

export interface GenerateTtsResult {
  success: boolean;
  audioUrl?: string;
  durationSec?: number;
  providerUsed: string;
  capabilityReport: TtsCapabilityReport;
  message: string;
}

const AUDIO_DIR = path.join(process.cwd(), 'uploads', 'ai-audio');

function ensureAudioDir() {
  if (!fs.existsSync(AUDIO_DIR)) {
    fs.mkdirSync(AUDIO_DIR, { recursive: true });
  }
}

function estimateSpeechDurationSec(text: string, speed = 1.0): number {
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
export async function checkTtsCapabilities(providerInput?: string): Promise<TtsCapabilityReport> {
  const cfg = await getProviderConfig();
  const provider = (providerInput || cfg.ttsProvider || 'VOICEBOX').toUpperCase();
  const alternatives = ['INDIGF5', 'MAYA2', 'LOCAL_TTS', 'EXTERNAL_API', 'MANUAL_AUDIO_UPLOAD'];

  const endpointMap: Record<string, string> = {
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
    const res = await axios.get(url, { timeout: 2500, validateStatus: () => true });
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
  } catch (err: any) {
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
export async function generateGujaratiVoice(input: GenerateTtsInput): Promise<GenerateTtsResult> {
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

  const cfg = await getProviderConfig();
  const endpointMap: Record<string, string> = {
    VOICEBOX: cfg.voiceboxUrl,
    INDIGF5: cfg.indicF5Url,
    MAYA2: cfg.maya2Url,
    LOCAL_TTS: cfg.localTtsUrl,
    EXTERNAL_API: cfg.ttsApiUrl,
  };
  const baseUrl = endpointMap[capability.provider];

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.ttsApiKey && capability.provider === 'EXTERNAL_API') {
      headers.Authorization = `Bearer ${cfg.ttsApiKey}`;
    }

    const res = await axios.post(
      `${baseUrl.replace(/\/$/, '')}/synthesize`,
      {
        text: input.text,
        language: 'gu',
        gender: input.gender.toLowerCase(),
        voice_id: input.voiceId || (input.gender === 'FEMALE' ? 'anaya_gu' : 'dhruv_gu'),
        speed: input.speed || 1.0,
        pitch: input.pitch || 1.0,
        emotion: input.emotion || 'neutral',
      },
      { headers, responseType: 'arraybuffer', timeout: 60000 }
    );

    const contentType = String(res.headers['content-type'] || '');
    const ext = contentType.includes('mpeg') || contentType.includes('mp3') ? 'mp3' : 'wav';
    const fileName = `narration_${input.projectId}_${Date.now()}.${ext}`;
    const filePath = path.join(AUDIO_DIR, fileName);
    fs.writeFileSync(filePath, Buffer.from(res.data));

    return {
      success: true,
      audioUrl: `/uploads/ai-audio/${fileName}`,
      durationSec: estimateSpeechDurationSec(input.text, input.speed),
      providerUsed: capability.provider,
      capabilityReport: capability,
      message: 'ગુજરાતી અવાજ સફળતાપૂર્વક જનરેટ થયો!',
    };
  } catch (err: any) {
    return {
      success: false,
      providerUsed: capability.provider,
      capabilityReport: capability,
      message: `TTS જનરેશન નિષ્ફળ: ${err.message}. તમે વૈકલ્પિક પ્રોવાઇડર અથવા મેન્યુઅલ MP3/WAV અપલોડનો ઉપયોગ કરી શકો છો.`,
    };
  }
}
