"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VEO_NEGATIVE_PROMPT = void 0;
exports.buildVeoAnchorPrompt = buildVeoAnchorPrompt;
exports.buildVeoNewsFootagePrompt = buildVeoNewsFootagePrompt;
exports.buildVeoIntroPrompt = buildVeoIntroPrompt;
exports.validateGoogleVideoConnection = validateGoogleVideoConnection;
exports.generateGoogleVeoClip = generateGoogleVeoClip;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const axios_1 = __importDefault(require("axios"));
const providerSettingsService_js_1 = require("./providerSettingsService.js");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const ffprobeStatic = require('ffprobe-static');
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const VERTEX_VEO_CANDIDATES = [
    {
        id: 'veo-3.1-generate-001',
        name: 'Veo 3.1 Standard',
        apiMethod: 'predictLongRunning',
        capabilities: ['text_to_video', 'image_to_video', 'audio_generation'],
    },
    {
        id: 'veo-3.1-fast-generate-001',
        name: 'Veo 3.1 Fast',
        apiMethod: 'predictLongRunning',
        capabilities: ['text_to_video', 'image_to_video', 'audio_generation'],
    },
    {
        id: 'veo-3.1-lite-generate-001',
        name: 'Veo 3.1 Lite',
        apiMethod: 'predictLongRunning',
        capabilities: ['text_to_video', 'image_to_video'],
    },
];
function inferPossibleCauses(statusCode, errorCode, apiType) {
    const code = String(errorCode || statusCode).toUpperCase();
    if (code.includes('RESOURCE_EXHAUSTED') || code.includes('429')) {
        return [
            'Google AI Studio / Cloud API quota exhausted or free-tier video limit reached',
            'Project billing may need to be upgraded to Pay-as-you-go for video generation',
            'Too many concurrent video generation requests — wait and retry',
        ];
    }
    if (code.includes('403') || code.includes('PERMISSION_DENIED')) {
        return apiType === 'VERTEX_AI'
            ? [
                'Vertex AI API (aiplatform.googleapis.com) is disabled on the project',
                'IAM permission (roles/aiplatform.user) is missing on the OAuth token / service account',
                'Model access is not enabled in Vertex AI Model Garden',
                'Google Cloud project billing is not configured',
                'Selected region does not support this Veo model',
            ]
            : [
                'API key lacks permission or billing is not enabled on the Google AI project',
                'Video generation is restricted in your current region or project tier',
            ];
    }
    if (code.includes('401') || code.includes('UNAUTHENTICATED')) {
        return [
            apiType === 'VERTEX_AI'
                ? 'Vertex AI OAuth2 Access Token is expired or invalid (generate fresh token via gcloud auth print-access-token)'
                : 'Google Gemini API Key is invalid or revoked',
        ];
    }
    if (code.includes('404') || code.includes('NOT_FOUND')) {
        return [
            'Selected model ID is deprecated or not available in this API / region',
            'Click "Discover Models" / "Test Google Video AI" to detect live available models',
        ];
    }
    return ['Check Google AI Studio / Cloud Console logs, billing, and model availability'];
}
async function verifyGeneratedMp4(filePath) {
    if (!fs_1.default.existsSync(filePath)) {
        return { valid: false, durationSec: 0, hasAudio: false, error: 'Generated video file does not exist on disk.' };
    }
    const stat = fs_1.default.statSync(filePath);
    if (stat.size < 1024) {
        return { valid: false, durationSec: 0, hasAudio: false, error: `Generated file is too small (${stat.size} bytes).` };
    }
    try {
        const ffprobePath = ffprobeStatic?.path || ffprobeStatic;
        const { stdout } = await execFileAsync(ffprobePath, [
            '-v', 'quiet',
            '-print_format', 'json',
            '-show_format',
            '-show_streams',
            filePath,
        ]);
        const info = JSON.parse(stdout || '{}');
        const streams = Array.isArray(info.streams) ? info.streams : [];
        const videoStream = streams.find((s) => s.codec_type === 'video');
        const audioStream = streams.find((s) => s.codec_type === 'audio');
        if (!videoStream) {
            return { valid: false, durationSec: 0, hasAudio: false, error: 'MP4 validation failed: no video codec stream found.' };
        }
        const durationSec = Number(info.format?.duration || videoStream.duration || 0);
        const nbFrames = Number(videoStream.nb_frames || 0);
        if (durationSec <= 0 && nbFrames <= 1) {
            return { valid: false, durationSec: 0, hasAudio: !!audioStream, error: 'MP4 validation failed: zero duration / single frame.' };
        }
        return { valid: true, durationSec: Math.round(durationSec * 10) / 10, hasAudio: !!audioStream };
    }
    catch (err) {
        return { valid: false, durationSec: 0, hasAudio: false, error: `ffprobe validation failed: ${err.message}` };
    }
}
/**
 * Structured Prompt Builders (Anchor vs News Footage vs Intro)
 */
function buildVeoAnchorPrompt(anchorGender, scriptExcerpt) {
    const presenter = anchorGender === 'MALE'
        ? 'A professional Indian male Gujarati television news presenter (Dhruv) in a tailored dark navy suit and burgundy tie'
        : 'A professional Indian female Gujarati television news presenter (Anaya) in a tailored navy blue blazer and crisp white blouse';
    return `${presenter} sitting at a modern glass newsroom desk in a blue BN News television studio.
Looking directly into the camera, delivering Gujarati news with a confident, calm, natural news-anchor presentation style.
Natural facial expressions, subtle head movement, natural blinking, professional posture, realistic mouth movement while speaking.
Medium camera shot, crisp studio broadcast lighting, photorealistic television broadcast quality.
Context: ${scriptExcerpt.slice(0, 180)}`;
}
function buildVeoNewsFootagePrompt(headlineGu, categoryName, contentSnippet) {
    return `Realistic television news B-roll footage illustrating: ${headlineGu}.
Category: ${categoryName}. Context: ${contentSnippet.slice(0, 200)}.
Cinematic broadcast documentary camera movement, realistic environment, natural daylight or city lighting, high-definition newsroom footage.
Do not show any news anchor, do not add any on-screen text, no watermarks, no split screens.`;
}
function buildVeoIntroPrompt() {
    return `Modern blue and red television newsroom opening broadcast animation, sleek architectural glass studio, subtle camera push-in, clean professional lighting, dynamic broadcast atmosphere, no text.`;
}
exports.VEO_NEGATIVE_PROMPT = 'exaggerated gestures, artificial animation, slideshow, static photo appearance, distorted face, extra limbs, embedded text, watermarks, blurry, low resolution';
/**
 * Model Auto-Detection & Credential Validation.
 * Never hardcodes fake model availability — queries the real provider API.
 */
async function validateGoogleVideoConnection() {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    const apiType = cfg.googleApiType || 'GEMINI_API';
    const defaultModel = apiType === 'VERTEX_AI' ? 'veo-3.1-generate-001' : 'gemini-omni-1.2-flash';
    const selectedModel = cfg.googleVideoModel || defaultModel;
    if (apiType === 'VERTEX_AI') {
        if (!cfg.googleProjectId || !cfg.googleVertexToken) {
            return {
                connected: false,
                provider: 'google',
                connectionStatus: 'disconnected',
                videoGenerationAvailable: false,
                apiType,
                selectedModel,
                modelAvailable: false,
                availableModels: [],
                availableVideoModels: [],
                nativeAudioSupported: selectedModel.includes('veo-3'),
                referenceImageSupported: true,
                supportedDurations: [4, 6, 8],
                quotaStatus: 'UNKNOWN',
                errorCode: 'VERTEX_CONFIG_MISSING',
                errorMessage: 'Vertex AI માટે Google Cloud Project ID અને OAuth2 Access Token આવશ્યક છે.',
                possibleCauses: [
                    'Enter your Google Cloud Project ID and OAuth2 Access Token in Provider Settings',
                ],
            };
        }
        const region = cfg.googleRegion || 'us-central1';
        const candidates = Array.from(new Set([selectedModel, ...VERTEX_VEO_CANDIDATES.map((m) => m.id)].filter(Boolean)));
        const availableModels = [];
        let lastHttpErr = null;
        for (const modelId of candidates) {
            try {
                const endpoint = `https://${region}-aiplatform.googleapis.com/v1/projects/${cfg.googleProjectId}/locations/${region}/publishers/google/models/${encodeURIComponent(modelId)}`;
                const res = await axios_1.default.get(endpoint, {
                    headers: { Authorization: `Bearer ${cfg.googleVertexToken}` },
                    timeout: 8000,
                    validateStatus: () => true,
                });
                if (res.status >= 200 && res.status < 300) {
                    const meta = VERTEX_VEO_CANDIDATES.find((c) => c.id === modelId);
                    availableModels.push(meta || {
                        id: modelId,
                        name: modelId,
                        apiMethod: 'predictLongRunning',
                        capabilities: ['text_to_video', 'image_to_video', 'audio_generation'],
                    });
                }
                else {
                    lastHttpErr = {
                        status: res.status,
                        message: res.data?.error?.message || `Vertex AI returned HTTP ${res.status}`,
                    };
                    if (res.status === 401 || res.status === 403)
                        break;
                }
            }
            catch (err) {
                lastHttpErr = { status: 0, message: err.message };
            }
        }
        const availableIds = availableModels.map((m) => m.id);
        const modelAvailable = availableIds.includes(selectedModel);
        const connected = availableModels.length > 0;
        return {
            connected,
            provider: 'google',
            connectionStatus: connected ? 'connected' : 'error',
            videoGenerationAvailable: connected,
            apiType,
            selectedModel,
            modelAvailable,
            availableModels,
            availableVideoModels: availableIds,
            nativeAudioSupported: true,
            referenceImageSupported: true,
            supportedDurations: [4, 6, 8],
            quotaStatus: lastHttpErr?.status === 429 ? 'LIMIT_REACHED' : connected ? 'AVAILABLE' : 'UNKNOWN',
            ...(connected && modelAvailable
                ? {}
                : {
                    errorCode: lastHttpErr ? `VERTEX_HTTP_${lastHttpErr.status}` : 'VERTEX_NO_MODELS',
                    errorMessage: connected
                        ? `Vertex AI connected, પરંતુ "${selectedModel}" ઉપલબ્ધ નથી. ઉપલબ્ધ મોડેલ્સ: ${availableIds.join(', ')}`
                        : lastHttpErr?.message || 'Vertex AI પર કોઈ Veo મોડેલ ઉપલબ્ધ નથી.',
                    possibleCauses: inferPossibleCauses(lastHttpErr?.status || 404, `VERTEX_${lastHttpErr?.status || 404}`, 'VERTEX_AI'),
                }),
        };
    }
    // Gemini API Model Auto-Detection
    if (!cfg.googleVideoApiKey) {
        return {
            connected: false,
            provider: 'google',
            connectionStatus: 'disconnected',
            videoGenerationAvailable: false,
            apiType,
            selectedModel,
            modelAvailable: false,
            availableModels: [],
            availableVideoModels: [],
            nativeAudioSupported: false,
            referenceImageSupported: false,
            supportedDurations: [4, 6, 8],
            quotaStatus: 'UNKNOWN',
            errorCode: 'MISSING_API_KEY',
            errorMessage: 'Google API Key રૂપરેખાંકિત નથી. કૃપા કરીને Provider Settings માં Google API Key દાખલ કરો.',
            possibleCauses: ['Enter your Gemini API Key in Provider Settings and click Save'],
        };
    }
    try {
        const res = await axios_1.default.get(`${GEMINI_BASE}/models?pageSize=200`, {
            headers: { 'x-goog-api-key': cfg.googleVideoApiKey },
            timeout: 12000,
            validateStatus: () => true,
        });
        if (res.status >= 400) {
            const apiMsg = res.data?.error?.message || `Google API Key ચકાસણી નિષ્ફળ (HTTP ${res.status})`;
            return {
                connected: false,
                provider: 'google',
                connectionStatus: 'error',
                videoGenerationAvailable: false,
                apiType,
                selectedModel,
                modelAvailable: false,
                availableModels: [],
                availableVideoModels: [],
                nativeAudioSupported: false,
                referenceImageSupported: false,
                supportedDurations: [4, 6, 8],
                quotaStatus: res.status === 429 ? 'LIMIT_REACHED' : 'UNKNOWN',
                errorCode: `GEMINI_HTTP_${res.status}`,
                errorMessage: apiMsg,
                possibleCauses: inferPossibleCauses(res.status, `HTTP_${res.status}`, 'GEMINI_API'),
            };
        }
        const rawModels = res.data?.models || [];
        const availableModels = [];
        for (const m of rawModels) {
            const id = String(m.name || '').replace(/^models\//, '');
            const lower = id.toLowerCase();
            const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
            if (lower.startsWith('gemini-omni')) {
                availableModels.push({
                    id,
                    name: m.displayName || id,
                    apiMethod: 'interactions',
                    capabilities: ['text_to_video', 'image_to_video', 'audio_generation'],
                });
            }
            else if (lower.includes('veo') && methods.includes('predictLongRunning')) {
                availableModels.push({
                    id,
                    name: m.displayName || id,
                    apiMethod: 'predictLongRunning',
                    capabilities: lower.includes('veo-3')
                        ? ['text_to_video', 'image_to_video', 'audio_generation']
                        : ['text_to_video', 'image_to_video'],
                });
            }
        }
        const availableIds = availableModels.map((m) => m.id);
        const modelAvailable = availableIds.includes(selectedModel);
        const videoGenerationAvailable = availableModels.length > 0;
        return {
            connected: videoGenerationAvailable && modelAvailable,
            provider: 'google',
            connectionStatus: videoGenerationAvailable ? 'connected' : 'error',
            videoGenerationAvailable,
            apiType,
            selectedModel,
            modelAvailable,
            availableModels,
            availableVideoModels: availableIds,
            nativeAudioSupported: true,
            referenceImageSupported: true,
            supportedDurations: [4, 6, 8],
            quotaStatus: 'AVAILABLE',
            ...(modelAvailable
                ? {}
                : {
                    errorCode: videoGenerationAvailable ? 'MODEL_NOT_AVAILABLE' : 'NO_VIDEO_MODELS_ON_KEY',
                    errorMessage: videoGenerationAvailable
                        ? `API Key માન્ય છે, પરંતુ પસંદ કરેલ મોડેલ "${selectedModel}" આ કી પર ઉપલબ્ધ નથી. ઉપલબ્ધ મોડેલ્સ: ${availableIds.join(', ')}`
                        : 'API Key માન્ય છે, પરંતુ આ Gemini API Key પર કોઈ વિડિયો જનરેશન મોડેલ ઉપલબ્ધ નથી.',
                    possibleCauses: videoGenerationAvailable
                        ? [`Select an available model such as "${availableIds[0]}" in Provider Settings`]
                        : ['Enable Gemini Omni or Vertex AI Veo access on your Google Cloud / AI Studio project'],
                }),
        };
    }
    catch (err) {
        return {
            connected: false,
            provider: 'google',
            connectionStatus: 'error',
            videoGenerationAvailable: false,
            apiType,
            selectedModel,
            modelAvailable: false,
            availableModels: [],
            availableVideoModels: [],
            nativeAudioSupported: false,
            referenceImageSupported: false,
            supportedDurations: [4, 6, 8],
            quotaStatus: 'UNKNOWN',
            errorCode: err.code || 'NETWORK_ERROR',
            errorMessage: err.message,
            possibleCauses: ['Check server internet connectivity to generativelanguage.googleapis.com'],
        };
    }
}
/**
 * Option B1: Gemini Omni Video Generation via Interactions API
 * POST /v1beta/interactions -> GET /v1beta/interactions/{id}
 */
async function generateViaGeminiInteractions(model, apiKey, input) {
    let interactionInput = input.prompt;
    if (input.referenceImagePath && fs_1.default.existsSync(input.referenceImagePath)) {
        const ext = path_1.default.extname(input.referenceImagePath).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
        interactionInput = [
            { type: 'text', text: input.prompt },
            {
                type: 'image',
                data: fs_1.default.readFileSync(input.referenceImagePath).toString('base64'),
                mime_type: mimeType,
            },
        ];
    }
    const payload = {
        model,
        input: interactionInput,
        response_format: {
            type: 'video',
            delivery: 'uri',
            resolution: input.resolution || '720p',
        },
        background: true,
        store: true,
    };
    let interactionId = '';
    try {
        const startRes = await axios_1.default.post(`${GEMINI_BASE}/interactions`, payload, {
            headers: {
                'x-goog-api-key': apiKey,
                'Content-Type': 'application/json',
            },
            timeout: 30000,
            validateStatus: () => true,
        });
        if (startRes.status >= 400) {
            const apiErr = startRes.data?.error;
            const errCode = String(apiErr?.status || apiErr?.code || `HTTP_${startRes.status}`);
            return {
                success: false,
                provider: 'google',
                apiType: 'GEMINI_API',
                apiMethod: 'interactions',
                model,
                errorCode: errCode,
                errorMessage: apiErr?.message || `Gemini Interactions API error HTTP ${startRes.status}`,
                possibleCauses: inferPossibleCauses(startRes.status, errCode, 'GEMINI_API'),
                stage: 'video_generation',
                retryable: startRes.status === 429 || startRes.status >= 500,
            };
        }
        interactionId = startRes.data?.id || '';
        if (!interactionId) {
            return {
                success: false,
                provider: 'google',
                apiType: 'GEMINI_API',
                apiMethod: 'interactions',
                model,
                errorCode: 'MISSING_INTERACTION_ID',
                errorMessage: 'Gemini Interactions API એ interaction ID પરત કર્યો નથી.',
                stage: 'video_generation',
                retryable: true,
            };
        }
        // Poll interaction status (up to 4 minutes)
        const maxPolls = 48;
        for (let i = 0; i < maxPolls; i++) {
            await new Promise((r) => setTimeout(r, 5000));
            const pollRes = await axios_1.default.get(`${GEMINI_BASE}/interactions/${encodeURIComponent(interactionId)}`, {
                headers: { 'x-goog-api-key': apiKey },
                timeout: 20000,
                validateStatus: () => true,
            });
            if (pollRes.status >= 400) {
                return {
                    success: false,
                    provider: 'google',
                    apiType: 'GEMINI_API',
                    apiMethod: 'interactions',
                    model,
                    operationId: interactionId,
                    errorCode: `POLL_HTTP_${pollRes.status}`,
                    errorMessage: pollRes.data?.error?.message || `Interaction polling failed (${pollRes.status})`,
                    possibleCauses: inferPossibleCauses(pollRes.status, `POLL_HTTP_${pollRes.status}`, 'GEMINI_API'),
                    stage: 'video_generation',
                    retryable: true,
                };
            }
            const data = pollRes.data || {};
            if (data.status === 'failed' || data.error || (Array.isArray(data.errors) && data.errors.length > 0)) {
                const firstErr = Array.isArray(data.errors) ? data.errors[0] : data.error;
                const errCode = String(firstErr?.code || 'INTERACTION_FAILED');
                return {
                    success: false,
                    provider: 'google',
                    apiType: 'GEMINI_API',
                    apiMethod: 'interactions',
                    model,
                    operationId: interactionId,
                    errorCode: errCode,
                    errorMessage: firstErr?.message || 'Gemini Omni video generation failed.',
                    possibleCauses: inferPossibleCauses(0, errCode, 'GEMINI_API'),
                    stage: 'video_generation',
                    retryable: errCode === 'RESOURCE_EXHAUSTED',
                };
            }
            if (data.status === 'completed') {
                // Extract video URI or base64 data from steps/outputs/output_video
                let videoUri;
                let b64;
                const steps = Array.isArray(data.steps) ? data.steps : [];
                const outputs = Array.isArray(data.outputs) ? data.outputs : [];
                const candidates = [...outputs];
                for (const s of steps) {
                    if (Array.isArray(s.content))
                        candidates.push(...s.content);
                }
                if (data.output_video)
                    candidates.push(data.output_video);
                for (const item of candidates) {
                    if (item?.type === 'video' || String(item?.mime_type || '').startsWith('video/')) {
                        if (item.uri)
                            videoUri = item.uri;
                        if (item.data)
                            b64 = item.data;
                    }
                }
                if (b64) {
                    fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(b64, 'base64'));
                }
                else if (videoUri) {
                    const dlRes = await axios_1.default.get(videoUri, {
                        headers: { 'x-goog-api-key': apiKey },
                        responseType: 'arraybuffer',
                        timeout: 120000,
                        maxRedirects: 5,
                    });
                    fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(dlRes.data));
                }
                else {
                    return {
                        success: false,
                        provider: 'google',
                        apiType: 'GEMINI_API',
                        apiMethod: 'interactions',
                        model,
                        operationId: interactionId,
                        errorCode: 'NO_VIDEO_IN_RESPONSE',
                        errorMessage: 'Gemini Interaction પૂર્ણ થયું પરંતુ વિડિયો URI અથવા ડેટા મળ્યો નથી.',
                        stage: 'video_generation',
                        retryable: false,
                    };
                }
                const check = await verifyGeneratedMp4(input.outVideoPath);
                if (!check.valid) {
                    return {
                        success: false,
                        provider: 'google',
                        apiType: 'GEMINI_API',
                        apiMethod: 'interactions',
                        model,
                        operationId: interactionId,
                        errorCode: 'INVALID_MP4_OUTPUT',
                        errorMessage: check.error || 'Generated file is not a valid playable MP4.',
                        stage: 'video_generation',
                        retryable: false,
                    };
                }
                return {
                    success: true,
                    provider: 'google',
                    apiType: 'GEMINI_API',
                    apiMethod: 'interactions',
                    model,
                    operationId: interactionId,
                    videoPath: input.outVideoPath,
                    durationSec: check.durationSec,
                    hasAudio: check.hasAudio,
                    stage: 'video_generation',
                    retryable: false,
                };
            }
        }
        return {
            success: false,
            provider: 'google',
            apiType: 'GEMINI_API',
            apiMethod: 'interactions',
            model,
            operationId: interactionId,
            errorCode: 'OPERATION_TIMEOUT',
            errorMessage: 'Gemini Omni વિડિયો જનરેશન સમયમર્યાદા (4 મિનિટ) વટાવી ગઈ.',
            stage: 'video_generation',
            retryable: true,
        };
    }
    catch (err) {
        return {
            success: false,
            provider: 'google',
            apiType: 'GEMINI_API',
            apiMethod: 'interactions',
            model,
            operationId: interactionId || undefined,
            errorCode: err.code || 'GOOGLE_REQUEST_EXCEPTION',
            errorMessage: err.message,
            possibleCauses: inferPossibleCauses(0, err.code || 'NETWORK', 'GEMINI_API'),
            stage: 'video_generation',
            retryable: true,
        };
    }
}
/**
 * Option B2: Gemini API Veo model (only called if ListModels confirmed predictLongRunning support)
 */
async function generateViaGeminiPredictLongRunning(model, apiKey, input) {
    const instance = { prompt: input.prompt };
    if (input.referenceImagePath && fs_1.default.existsSync(input.referenceImagePath)) {
        const ext = path_1.default.extname(input.referenceImagePath).toLowerCase();
        instance.image = {
            bytesBase64Encoded: fs_1.default.readFileSync(input.referenceImagePath).toString('base64'),
            mimeType: ext === '.png' ? 'image/png' : 'image/jpeg',
        };
    }
    const parameters = {
        aspectRatio: input.aspectRatio || '16:9',
        durationSeconds: input.durationSeconds || 6,
        sampleCount: 1,
        negativePrompt: input.negativePrompt || exports.VEO_NEGATIVE_PROMPT,
    };
    if (input.resolution)
        parameters.resolution = input.resolution;
    let operationName = '';
    try {
        const startRes = await axios_1.default.post(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:predictLongRunning`, { instances: [instance], parameters }, { headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' }, timeout: 30000, validateStatus: () => true });
        if (startRes.status >= 400) {
            const apiErr = startRes.data?.error;
            const errCode = String(apiErr?.status || `HTTP_${startRes.status}`);
            return {
                success: false,
                provider: 'google',
                apiType: 'GEMINI_API',
                apiMethod: 'predictLongRunning',
                model,
                errorCode: errCode,
                errorMessage: apiErr?.message || `Google Veo API error HTTP ${startRes.status}`,
                possibleCauses: inferPossibleCauses(startRes.status, errCode, 'GEMINI_API'),
                stage: 'video_generation',
                retryable: startRes.status === 429 || startRes.status >= 500,
            };
        }
        operationName = startRes.data?.name || '';
        for (let i = 0; i < 48; i++) {
            await new Promise((r) => setTimeout(r, 5000));
            const pollRes = await axios_1.default.get(`${GEMINI_BASE}/${operationName}`, {
                headers: { 'x-goog-api-key': apiKey },
                timeout: 20000,
                validateStatus: () => true,
            });
            if (pollRes.data?.done) {
                if (pollRes.data?.error) {
                    const errCode = String(pollRes.data.error.code || 'OPERATION_ERROR');
                    return {
                        success: false,
                        provider: 'google',
                        apiType: 'GEMINI_API',
                        apiMethod: 'predictLongRunning',
                        model,
                        operationId: operationName,
                        errorCode: errCode,
                        errorMessage: pollRes.data.error.message || 'Google Veo operation failed.',
                        possibleCauses: inferPossibleCauses(0, errCode, 'GEMINI_API'),
                        stage: 'video_generation',
                        retryable: false,
                    };
                }
                const resp = pollRes.data?.response || {};
                const sample = resp?.generateVideoResponse?.generatedSamples?.[0] ||
                    resp?.generatedVideos?.[0] ||
                    resp?.predictions?.[0];
                const videoUri = sample?.video?.uri || sample?.uri;
                const b64 = sample?.video?.bytesBase64Encoded || sample?.bytesBase64Encoded;
                if (b64) {
                    fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(b64, 'base64'));
                }
                else if (videoUri) {
                    const dlRes = await axios_1.default.get(videoUri, {
                        headers: { 'x-goog-api-key': apiKey },
                        responseType: 'arraybuffer',
                        timeout: 120000,
                        maxRedirects: 5,
                    });
                    fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(dlRes.data));
                }
                else {
                    return {
                        success: false,
                        provider: 'google',
                        apiType: 'GEMINI_API',
                        apiMethod: 'predictLongRunning',
                        model,
                        operationId: operationName,
                        errorCode: 'NO_VIDEO_IN_RESPONSE',
                        errorMessage: 'Google Veo ઓપરેશન પૂર્ણ થયું પરંતુ વિડિયો મળ્યો નથી.',
                        stage: 'video_generation',
                        retryable: false,
                    };
                }
                const check = await verifyGeneratedMp4(input.outVideoPath);
                if (!check.valid) {
                    return {
                        success: false,
                        provider: 'google',
                        apiType: 'GEMINI_API',
                        apiMethod: 'predictLongRunning',
                        model,
                        operationId: operationName,
                        errorCode: 'INVALID_MP4_OUTPUT',
                        errorMessage: check.error || 'Generated file is not a valid playable MP4.',
                        stage: 'video_generation',
                        retryable: false,
                    };
                }
                return {
                    success: true,
                    provider: 'google',
                    apiType: 'GEMINI_API',
                    apiMethod: 'predictLongRunning',
                    model,
                    operationId: operationName,
                    videoPath: input.outVideoPath,
                    durationSec: check.durationSec,
                    hasAudio: check.hasAudio,
                    stage: 'video_generation',
                    retryable: false,
                };
            }
        }
        return {
            success: false,
            provider: 'google',
            apiType: 'GEMINI_API',
            apiMethod: 'predictLongRunning',
            model,
            operationId: operationName,
            errorCode: 'OPERATION_TIMEOUT',
            errorMessage: 'Google Veo વિડિયો જનરેશન સમયમર્યાદા (4 મિનિટ) વટાવી ગઈ.',
            stage: 'video_generation',
            retryable: true,
        };
    }
    catch (err) {
        return {
            success: false,
            provider: 'google',
            apiType: 'GEMINI_API',
            apiMethod: 'predictLongRunning',
            model,
            operationId: operationName || undefined,
            errorCode: err.code || 'GOOGLE_REQUEST_EXCEPTION',
            errorMessage: err.message,
            stage: 'video_generation',
            retryable: true,
        };
    }
}
/**
 * Generates an actual AI video clip using the validated Google Video AI provider
 * (Option A: Vertex AI Veo 3.1, Option B: Gemini API Omni / available models).
 * Never calls unverified hardcoded legacy model IDs.
 */
async function generateGoogleVeoClip(input) {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    // Pre-flight validation: never waste requests on unconfigured or unavailable models
    const validation = await validateGoogleVideoConnection();
    if (cfg.googleApiType === 'VERTEX_AI') {
        if (!validation.videoGenerationAvailable) {
            return {
                success: false,
                provider: 'google',
                apiType: 'VERTEX_AI',
                apiMethod: 'predictLongRunning',
                model: cfg.googleVideoModel || 'veo-3.1-generate-001',
                errorCode: validation.errorCode || 'VERTEX_UNAVAILABLE',
                errorMessage: validation.errorMessage || 'Vertex AI Veo models unavailable.',
                possibleCauses: validation.possibleCauses,
                stage: 'video_generation',
                retryable: false,
            };
        }
        const candidates = Array.from(new Set([cfg.googleVideoModel, cfg.googleFallbackModel, ...validation.availableVideoModels].filter((m) => validation.availableVideoModels.includes(m))));
        const model = candidates[0] || validation.availableVideoModels[0];
        const region = cfg.googleRegion || 'us-central1';
        try {
            const base = `https://${region}-aiplatform.googleapis.com/v1/projects/${cfg.googleProjectId}/locations/${region}/publishers/google/models/${encodeURIComponent(model)}`;
            const instance = { prompt: input.prompt };
            if (cfg.googleReferenceImageEnabled === 'true' && input.referenceImagePath && fs_1.default.existsSync(input.referenceImagePath)) {
                instance.image = {
                    bytesBase64Encoded: fs_1.default.readFileSync(input.referenceImagePath).toString('base64'),
                    mimeType: input.referenceImagePath.endsWith('.png') ? 'image/png' : 'image/jpeg',
                };
            }
            const start = await axios_1.default.post(`${base}:predictLongRunning`, {
                instances: [instance],
                parameters: {
                    aspectRatio: input.aspectRatio || '16:9',
                    durationSeconds: input.durationSeconds || Number(cfg.googleVideoDuration) || 6,
                    sampleCount: 1,
                    generateAudio: cfg.googleAudioEnabled === 'true',
                },
            }, { headers: { Authorization: `Bearer ${cfg.googleVertexToken}` }, validateStatus: () => true, timeout: 30000 });
            if (start.status >= 400) {
                return {
                    success: false,
                    provider: 'google',
                    apiType: 'VERTEX_AI',
                    apiMethod: 'predictLongRunning',
                    model,
                    errorCode: `VERTEX_HTTP_${start.status}`,
                    errorMessage: start.data?.error?.message || `Vertex AI error ${start.status}`,
                    possibleCauses: inferPossibleCauses(start.status, `HTTP_${start.status}`, 'VERTEX_AI'),
                    stage: 'video_generation',
                    retryable: start.status === 429 || start.status >= 500,
                };
            }
            const opName = start.data?.name;
            for (let i = 0; i < 48; i++) {
                await new Promise((r) => setTimeout(r, 5000));
                const poll = await axios_1.default.post(`${base}:fetchPredictOperation`, { operationName: opName }, { headers: { Authorization: `Bearer ${cfg.googleVertexToken}` }, validateStatus: () => true, timeout: 20000 });
                if (poll.data?.done) {
                    if (poll.data?.error) {
                        const errCode = String(poll.data.error.code || 'VERTEX_OP_ERROR');
                        return {
                            success: false,
                            provider: 'google',
                            apiType: 'VERTEX_AI',
                            apiMethod: 'predictLongRunning',
                            model,
                            operationId: opName,
                            errorCode: errCode,
                            errorMessage: poll.data.error.message,
                            possibleCauses: inferPossibleCauses(0, errCode, 'VERTEX_AI'),
                            stage: 'video_generation',
                            retryable: false,
                        };
                    }
                    const vid = poll.data?.response?.videos?.[0];
                    const b64 = vid?.bytesBase64Encoded;
                    const uri = vid?.gcsUri || vid?.uri;
                    if (b64) {
                        fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(b64, 'base64'));
                    }
                    else if (uri && uri.startsWith('http')) {
                        const dlRes = await axios_1.default.get(uri, {
                            headers: { Authorization: `Bearer ${cfg.googleVertexToken}` },
                            responseType: 'arraybuffer',
                            timeout: 120000,
                        });
                        fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(dlRes.data));
                    }
                    else {
                        return {
                            success: false,
                            provider: 'google',
                            apiType: 'VERTEX_AI',
                            apiMethod: 'predictLongRunning',
                            model,
                            operationId: opName,
                            errorCode: 'NO_VIDEO_IN_RESPONSE',
                            errorMessage: 'Vertex AI operation completed without video bytes or HTTP URI.',
                            stage: 'video_generation',
                            retryable: false,
                        };
                    }
                    const check = await verifyGeneratedMp4(input.outVideoPath);
                    if (!check.valid) {
                        return {
                            success: false,
                            provider: 'google',
                            apiType: 'VERTEX_AI',
                            apiMethod: 'predictLongRunning',
                            model,
                            operationId: opName,
                            errorCode: 'INVALID_MP4_OUTPUT',
                            errorMessage: check.error || 'Generated file is not a valid playable MP4.',
                            stage: 'video_generation',
                            retryable: false,
                        };
                    }
                    return {
                        success: true,
                        provider: 'google',
                        apiType: 'VERTEX_AI',
                        apiMethod: 'predictLongRunning',
                        model,
                        operationId: opName,
                        videoPath: input.outVideoPath,
                        durationSec: check.durationSec,
                        hasAudio: check.hasAudio,
                        stage: 'video_generation',
                        retryable: false,
                    };
                }
            }
            return {
                success: false,
                provider: 'google',
                apiType: 'VERTEX_AI',
                apiMethod: 'predictLongRunning',
                model,
                operationId: opName,
                errorCode: 'VERTEX_TIMEOUT',
                errorMessage: 'Vertex AI operation timed out',
                stage: 'video_generation',
                retryable: true,
            };
        }
        catch (err) {
            return {
                success: false,
                provider: 'google',
                apiType: 'VERTEX_AI',
                apiMethod: 'predictLongRunning',
                model,
                errorCode: err.code || 'VERTEX_EXCEPTION',
                errorMessage: err.message,
                possibleCauses: inferPossibleCauses(0, err.code || 'NETWORK', 'VERTEX_AI'),
                stage: 'video_generation',
                retryable: true,
            };
        }
    }
    // Option B: Gemini API (use ONLY genuinely discovered available models)
    if (!cfg.googleVideoApiKey) {
        return {
            success: false,
            provider: 'google',
            apiType: 'GEMINI_API',
            model: cfg.googleVideoModel || 'gemini-omni-1.2-flash',
            errorCode: 'MISSING_GOOGLE_API_KEY',
            errorMessage: 'Google API Key રૂપરેખાંકિત નથી. AI Provider Settings માં Google API Key ઉમેરો.',
            possibleCauses: ['Enter your Gemini API Key in Provider Settings'],
            stage: 'video_generation',
            retryable: false,
        };
    }
    if (!validation.videoGenerationAvailable || validation.availableModels.length === 0) {
        return {
            success: false,
            provider: 'google',
            apiType: 'GEMINI_API',
            model: cfg.googleVideoModel || 'gemini-omni-1.2-flash',
            errorCode: validation.errorCode || 'NO_VIDEO_MODELS_AVAILABLE',
            errorMessage: validation.errorMessage || 'આ Google API Key પર કોઈ વિડિયો જનરેશન મોડેલ ઉપલબ્ધ નથી.',
            possibleCauses: validation.possibleCauses,
            stage: 'video_generation',
            retryable: false,
        };
    }
    // Order candidates: primary (if available) -> fallback (if available) -> remaining discovered models
    const discoveredMap = new Map(validation.availableModels.map((m) => [m.id, m]));
    const orderedIds = Array.from(new Set([
        ...(discoveredMap.has(cfg.googleVideoModel) ? [cfg.googleVideoModel] : []),
        ...(discoveredMap.has(cfg.googleFallbackModel) ? [cfg.googleFallbackModel] : []),
        ...validation.availableVideoModels,
    ]));
    let lastResult = {
        success: false,
        provider: 'google',
        apiType: 'GEMINI_API',
        model: orderedIds[0] || cfg.googleVideoModel,
        errorCode: 'NO_MODELS',
        errorMessage: 'કોઈ Google વિડિયો મોડેલ ઉપલબ્ધ નથી.',
        stage: 'video_generation',
        retryable: false,
    };
    for (const modelId of orderedIds) {
        const meta = discoveredMap.get(modelId);
        const reqInput = {
            ...input,
            resolution: cfg.googleVideoResolution || input.resolution || '720p',
            durationSeconds: Number(cfg.googleVideoDuration) || input.durationSeconds || 6,
            referenceImagePath: cfg.googleReferenceImageEnabled === 'true' ? input.referenceImagePath : null,
        };
        const res = meta.apiMethod === 'interactions'
            ? await generateViaGeminiInteractions(modelId, cfg.googleVideoApiKey, reqInput)
            : await generateViaGeminiPredictLongRunning(modelId, cfg.googleVideoApiKey, reqInput);
        if (res.success)
            return res;
        lastResult = res;
        if (res.errorCode === 'UNAUTHENTICATED' || res.errorCode === 'PERMISSION_DENIED')
            break;
    }
    return lastResult;
}
