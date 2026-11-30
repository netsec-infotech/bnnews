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
exports.getGoogleVideoDiagnostics = getGoogleVideoDiagnostics;
exports.generateGoogleVeoClip = generateGoogleVeoClip;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const axios_1 = __importDefault(require("axios"));
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const googleVideoQueueService_js_1 = require("./googleVideoQueueService.js");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const ffprobeStatic = require('ffprobe-static');
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const VERTEX_VEO_CANDIDATES = [
    {
        id: 'veo-3.1-fast-generate-001',
        name: 'Veo 3.1 Fast',
        apiMethod: 'predictLongRunning',
        capabilities: ['text_to_video', 'image_to_video', 'audio_generation'],
    },
    {
        id: 'veo-3.1-generate-001',
        name: 'Veo 3.1 Standard',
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
function classifyGoogleError(params) {
    const status = params.httpStatus || 0;
    const code = String(params.rawCode || '').toUpperCase();
    const msg = String(params.rawMessage || '');
    const lower = msg.toLowerCase();
    const retryHeader = params.headers?.['retry-after'];
    const retryAfterSec = retryHeader && !Number.isNaN(Number(retryHeader)) ? Number(retryHeader) : undefined;
    // Extract QuotaFailure details if present in Google RPC details
    let quotaMetric;
    let quotaLimit;
    if (Array.isArray(params.errorDetails)) {
        for (const d of params.errorDetails) {
            if (Array.isArray(d?.violations)) {
                const v = d.violations[0];
                if (v?.quotaMetric)
                    quotaMetric = v.quotaMetric;
                if (v?.quotaValue)
                    quotaLimit = String(v.quotaValue);
            }
        }
    }
    const limitMatch = msg.match(/limit:\s*([^)]+)/i);
    if (limitMatch && !quotaLimit) {
        quotaLimit = limitMatch[1].trim();
    }
    if (lower.includes('free tier') && !quotaMetric) {
        quotaMetric = 'Free Tier Video Input Tokens/Min';
    }
    // 1. Free-tier / 0-limit / hard quota exhaustion -> DO NOT RETRY
    if (lower.includes('limit: 0') ||
        lower.includes('free tier') ||
        lower.includes('quota exceeded') ||
        (retryAfterSec !== undefined && retryAfterSec > 300)) {
        return {
            errorCategory: 'QUOTA_EXCEEDED',
            providerCode: code || 'RESOURCE_EXHAUSTED',
            errorMessage: msg || 'Google AI video quota exhausted.',
            quotaMetric: quotaMetric || 'Video Generation Quota',
            quotaLimit: quotaLimit || '0 / Exhausted',
            retryAfterSec,
            recommendedAction: params.apiType === 'VERTEX_AI'
                ? 'Increase Vertex AI Veo quota in Google Cloud Console (IAM & Admin -> Quotas) or verify billing.'
                : 'Upgrade your Google AI Studio API key to a Pay-as-you-go billing tier at https://ai.dev/rate-limit, or switch to Vertex AI with a billed GCP project.',
            possibleCauses: [
                `Google API returned HTTP ${status || 429} (${code || 'RESOURCE_EXHAUSTED'})`,
                quotaLimit ? `Quota limit reported: ${quotaLimit}` : 'Free-tier video quota is 0 or exhausted',
                retryAfterSec ? `Provider Retry-After: ${retryAfterSec}s (~${Math.round(retryAfterSec / 3600)}h)` : 'Billing tier upgrade required',
            ],
            shouldRetry: false,
            shouldFallback: false,
        };
    }
    // 2. Billing / Permission / Auth
    if (status === 401 || status === 403 || code.includes('PERMISSION_DENIED') || code.includes('UNAUTHENTICATED')) {
        return {
            errorCategory: 'BILLING_REQUIRED',
            providerCode: code || `HTTP_${status}`,
            errorMessage: msg || `Permission / Billing check failed (HTTP ${status}).`,
            recommendedAction: params.apiType === 'VERTEX_AI'
                ? 'Verify Vertex AI API is enabled, billing is active, and OAuth2 token has roles/aiplatform.user.'
                : 'Verify your Gemini API key is valid and billing is enabled.',
            possibleCauses: [
                'Billing not active or IAM permission missing',
                params.apiType === 'VERTEX_AI' ? 'Vertex AI OAuth2 token expired or invalid' : 'Gemini API key restricted or revoked',
            ],
            shouldRetry: false,
            shouldFallback: false,
        };
    }
    // 3. Model limitation / not found / deprecated -> try fallback model
    if (status === 404 ||
        status === 400 ||
        code.includes('NOT_FOUND') ||
        code.includes('INVALID_ARGUMENT') ||
        lower.includes('not found') ||
        lower.includes('deprecated') ||
        lower.includes('not supported')) {
        return {
            errorCategory: 'MODEL_LIMITATION',
            providerCode: code || `HTTP_${status}`,
            errorMessage: msg || `Model ${params.model} is not supported for this request.`,
            recommendedAction: `Switch to a discovered supported model (e.g. gemini-omni-1.2-flash on Gemini API or veo-3.1-fast-generate-001 on Vertex AI).`,
            possibleCauses: [
                `Model "${params.model}" unavailable or unsupported for this API method`,
                'Request parameter outside model limits',
            ],
            shouldRetry: false,
            shouldFallback: true,
        };
    }
    // 4. Concurrency limit
    if (lower.includes('concurrent') || (status === 429 && retryAfterSec !== undefined && retryAfterSec <= 60)) {
        return {
            errorCategory: 'CONCURRENCY_LIMIT',
            providerCode: code || 'CONCURRENCY_LIMIT',
            errorMessage: msg || 'Too many concurrent video generation requests.',
            retryAfterSec: retryAfterSec || 15,
            recommendedAction: 'Request queued — BN News Video Queue limits concurrent jobs to 1.',
            possibleCauses: ['Concurrent generation limit reached on Google project'],
            shouldRetry: true,
            shouldFallback: false,
        };
    }
    // 5. Temporary capacity / 5xx / generic RESOURCE_EXHAUSTED
    if (status >= 500 ||
        code.includes('UNAVAILABLE') ||
        code.includes('RESOURCE_EXHAUSTED') ||
        lower.includes('capacity') ||
        lower.includes('problem processing your request')) {
        return {
            errorCategory: 'TEMPORARY_CAPACITY',
            providerCode: code || 'RESOURCE_EXHAUSTED',
            errorMessage: msg || 'Google video provider temporarily unable to process request.',
            quotaMetric: quotaMetric || 'Model Capacity / Tier Limit',
            quotaLimit,
            retryAfterSec: retryAfterSec || 10,
            recommendedAction: 'Retry with backoff. If RESOURCE_EXHAUSTED persists immediately on every request, your Google AI Studio key is likely on Free Tier (upgrade billing at https://ai.dev/rate-limit).',
            possibleCauses: [
                'Temporary Google model capacity saturation OR Free Tier video quota restriction',
                'Wait 10–30s and retry, or check billing tier in Google AI Studio',
            ],
            shouldRetry: true,
            shouldFallback: true,
        };
    }
    return {
        errorCategory: 'UNKNOWN',
        providerCode: code || `HTTP_${status || 'ERR'}`,
        errorMessage: msg || 'Unknown Google Video AI error.',
        retryAfterSec,
        recommendedAction: 'Inspect Google Video AI Diagnostics panel and server logs.',
        possibleCauses: ['Unexpected response from Google API'],
        shouldRetry: false,
        shouldFallback: false,
    };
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
 * Concise, cost-optimized segment prompt builders (no bloated article dumps)
 */
function buildVeoAnchorPrompt(anchorGender, scriptExcerpt) {
    const presenter = anchorGender === 'MALE'
        ? 'Professional Indian male Gujarati TV news anchor (Dhruv) in dark navy suit'
        : 'Professional Indian female Gujarati TV news anchor (Anaya) in navy blazer';
    return `${presenter} at a modern blue BN News studio desk, speaking calmly to camera with natural lip movement, blinking, broadcast lighting, 16:9. Context: ${scriptExcerpt.slice(0, 120)}`;
}
function buildVeoNewsFootagePrompt(headlineGu, categoryName, contentSnippet) {
    return `Realistic TV news B-roll footage: ${headlineGu}. Category: ${categoryName}. ${contentSnippet.slice(0, 120)}. Cinematic camera motion, broadcast lighting, no text, no watermarks.`;
}
function buildVeoIntroPrompt() {
    return `Modern blue and red television newsroom opening broadcast animation, sleek glass studio, subtle camera push-in, professional lighting, no text.`;
}
exports.VEO_NEGATIVE_PROMPT = 'slideshow, static photo, distorted face, embedded text, watermarks, blurry, low resolution';
/**
 * Model Auto-Detection & Credential Validation.
 * Migrates away from deprecated preview models when stable models exist.
 */
async function validateGoogleVideoConnection() {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    const apiType = cfg.googleApiType || 'GEMINI_API';
    const defaultModel = apiType === 'VERTEX_AI' ? 'veo-3.1-fast-generate-001' : 'gemini-omni-1.2-flash';
    const selectedModel = cfg.googleVideoModel || defaultModel;
    if (apiType === 'VERTEX_AI') {
        const region = cfg.googleRegion || 'us-central1';
        if (!cfg.googleProjectId || !cfg.googleVertexToken) {
            return {
                connected: false,
                provider: 'google',
                connectionStatus: 'disconnected',
                videoGenerationAvailable: false,
                apiType,
                projectId: cfg.googleProjectId || 'NOT_CONFIGURED',
                region,
                selectedModel,
                modelAvailable: false,
                availableModels: [],
                availableVideoModels: [],
                nativeAudioSupported: true,
                referenceImageSupported: true,
                supportedDurations: [4, 6, 8],
                quotaStatus: 'UNKNOWN',
                billingStatus: 'UNKNOWN',
                errorCode: 'VERTEX_CONFIG_MISSING',
                errorMessage: 'Vertex AI માટે Google Cloud Project ID અને OAuth2 Access Token આવશ્યક છે.',
                possibleCauses: ['Configure Google Cloud Project ID and OAuth2 Access Token in Provider Settings'],
            };
        }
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
            projectId: cfg.googleProjectId,
            region,
            selectedModel,
            modelAvailable,
            availableModels,
            availableVideoModels: availableIds,
            nativeAudioSupported: true,
            referenceImageSupported: true,
            supportedDurations: [4, 6, 8],
            quotaStatus: lastHttpErr?.status === 429 ? 'EXHAUSTED' : connected ? 'AVAILABLE' : 'UNKNOWN',
            billingStatus: lastHttpErr?.status === 403 ? 'NOT_ACTIVE' : connected ? 'ACTIVE' : 'UNKNOWN',
            ...(connected && modelAvailable
                ? {}
                : {
                    errorCode: lastHttpErr ? `VERTEX_HTTP_${lastHttpErr.status}` : 'VERTEX_NO_MODELS',
                    errorMessage: connected
                        ? `Vertex AI connected, પરંતુ "${selectedModel}" ઉપલબ્ધ નથી. ઉપલબ્ધ: ${availableIds.join(', ')}`
                        : lastHttpErr?.message || 'Vertex AI પર કોઈ Veo મોડેલ ઉપલબ્ધ નથી.',
                    possibleCauses: [lastHttpErr?.message || 'Check Vertex AI API, IAM permissions, and billing'],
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
            projectId: cfg.googleProjectId || 'AI_STUDIO_KEY',
            region: 'GLOBAL',
            selectedModel,
            modelAvailable: false,
            availableModels: [],
            availableVideoModels: [],
            nativeAudioSupported: false,
            referenceImageSupported: false,
            supportedDurations: [4, 6, 8],
            quotaStatus: 'UNKNOWN',
            billingStatus: 'UNKNOWN',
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
                projectId: cfg.googleProjectId || 'AI_STUDIO_KEY',
                region: 'GLOBAL',
                selectedModel,
                modelAvailable: false,
                availableModels: [],
                availableVideoModels: [],
                nativeAudioSupported: false,
                referenceImageSupported: false,
                supportedDurations: [4, 6, 8],
                quotaStatus: res.status === 429 ? 'EXHAUSTED' : 'UNKNOWN',
                billingStatus: res.status === 403 ? 'NOT_ACTIVE' : 'UNKNOWN',
                errorCode: `GEMINI_HTTP_${res.status}`,
                errorMessage: apiMsg,
                possibleCauses: [apiMsg],
            };
        }
        const rawModels = res.data?.models || [];
        const availableModels = [];
        for (const m of rawModels) {
            const id = String(m.name || '').replace(/^models\//, '');
            const lower = id.toLowerCase();
            const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
            const isPreview = lower.includes('preview');
            if (lower.startsWith('gemini-omni')) {
                availableModels.push({
                    id,
                    name: m.displayName || id,
                    apiMethod: 'interactions',
                    capabilities: ['text_to_video', 'image_to_video', 'audio_generation'],
                    isPreview,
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
                    isPreview,
                });
            }
        }
        // Sort stable models first (e.g. gemini-omni-1.2-flash before 1.1 and before preview)
        availableModels.sort((a, b) => {
            if (!!a.isPreview !== !!b.isPreview)
                return a.isPreview ? 1 : -1;
            return b.id.localeCompare(a.id);
        });
        const availableIds = availableModels.map((m) => m.id);
        const modelAvailable = availableIds.includes(selectedModel);
        const videoGenerationAvailable = availableModels.length > 0;
        const lastReq = googleVideoQueueService_js_1.googleVideoQueue.lastRequest;
        const lastExhausted = lastReq.status === 'FAILED' && lastReq.errorCategory === 'QUOTA_EXCEEDED';
        return {
            connected: videoGenerationAvailable && modelAvailable,
            provider: 'google',
            connectionStatus: videoGenerationAvailable ? 'connected' : 'error',
            videoGenerationAvailable,
            apiType,
            projectId: cfg.googleProjectId || 'AI_STUDIO_KEY',
            region: 'GLOBAL',
            selectedModel,
            modelAvailable,
            availableModels,
            availableVideoModels: availableIds,
            nativeAudioSupported: true,
            referenceImageSupported: true,
            supportedDurations: [4, 6, 8],
            quotaStatus: lastExhausted ? 'EXHAUSTED' : 'AVAILABLE',
            billingStatus: lastExhausted && lastReq.quotaLimit?.includes('0') ? 'NOT_ACTIVE' : 'UNKNOWN',
            ...(modelAvailable
                ? {}
                : {
                    errorCode: videoGenerationAvailable ? 'MODEL_NOT_AVAILABLE' : 'NO_VIDEO_MODELS_ON_KEY',
                    errorMessage: videoGenerationAvailable
                        ? `પસંદ કરેલ મોડેલ "${selectedModel}" ઉપલબ્ધ નથી. ઉપલબ્ધ: ${availableIds.join(', ')}`
                        : 'આ Gemini API Key પર કોઈ વિડિયો જનરેશન મોડેલ ઉપલબ્ધ નથી.',
                    possibleCauses: videoGenerationAvailable
                        ? [`Select "${availableIds[0]}" in Provider Settings`]
                        : ['Enable Gemini Omni or Vertex AI Veo access'],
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
            projectId: cfg.googleProjectId || 'AI_STUDIO_KEY',
            region: 'GLOBAL',
            selectedModel,
            modelAvailable: false,
            availableModels: [],
            availableVideoModels: [],
            nativeAudioSupported: false,
            referenceImageSupported: false,
            supportedDurations: [4, 6, 8],
            quotaStatus: 'UNKNOWN',
            billingStatus: 'UNKNOWN',
            errorCode: err.code || 'NETWORK_ERROR',
            errorMessage: err.message,
            possibleCauses: ['Check server internet connectivity to generativelanguage.googleapis.com'],
        };
    }
}
async function getGoogleVideoDiagnostics() {
    const validation = await validateGoogleVideoConnection();
    const queueStatus = googleVideoQueueService_js_1.googleVideoQueue.getStatus();
    return {
        ...validation,
        ...queueStatus,
        videoGenerationStatus: validation.videoGenerationAvailable && validation.quotaStatus !== 'EXHAUSTED'
            ? 'AVAILABLE'
            : 'TEMPORARILY_UNAVAILABLE',
    };
}
/**
 * Gemini Omni Video Generation via Interactions API
 */
async function generateViaGeminiInteractions(model, apiKey, input) {
    const apiEndpoint = `${GEMINI_BASE}/interactions`;
    let interactionInput = input.prompt;
    if (input.referenceImagePath && fs_1.default.existsSync(input.referenceImagePath)) {
        const ext = path_1.default.extname(input.referenceImagePath).toLowerCase();
        interactionInput = [
            { type: 'text', text: input.prompt },
            {
                type: 'image',
                data: fs_1.default.readFileSync(input.referenceImagePath).toString('base64'),
                mime_type: ext === '.png' ? 'image/png' : 'image/jpeg',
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
        const startRes = await axios_1.default.post(apiEndpoint, payload, {
            headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
            timeout: 30000,
            validateStatus: () => true,
        });
        if (startRes.status >= 400) {
            const apiErr = startRes.data?.error;
            const classified = classifyGoogleError({
                httpStatus: startRes.status,
                rawCode: apiErr?.code || apiErr?.status,
                rawMessage: apiErr?.message || `HTTP ${startRes.status}`,
                headers: startRes.headers,
                errorDetails: apiErr?.details,
                apiType: 'GEMINI_API',
                model,
            });
            return {
                success: false,
                provider: 'google',
                apiType: 'GEMINI_API',
                apiMethod: 'interactions',
                model,
                httpStatus: startRes.status,
                errorCode: classified.providerCode,
                errorCategory: classified.errorCategory,
                errorMessage: classified.errorMessage,
                quotaMetric: classified.quotaMetric,
                quotaLimit: classified.quotaLimit,
                retryAfterSec: classified.retryAfterSec,
                recommendedAction: classified.recommendedAction,
                possibleCauses: classified.possibleCauses,
                stage: 'video_generation',
                retryable: classified.shouldRetry,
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
                errorCategory: 'UNKNOWN',
                errorMessage: 'Gemini Interactions API did not return an interaction ID.',
                stage: 'video_generation',
                retryable: true,
            };
        }
        for (let i = 0; i < 48; i++) {
            await new Promise((r) => setTimeout(r, 5000));
            const pollRes = await axios_1.default.get(`${GEMINI_BASE}/interactions/${encodeURIComponent(interactionId)}`, {
                headers: { 'x-goog-api-key': apiKey },
                timeout: 20000,
                validateStatus: () => true,
            });
            if (pollRes.status >= 400) {
                const apiErr = pollRes.data?.error;
                const classified = classifyGoogleError({
                    httpStatus: pollRes.status,
                    rawCode: apiErr?.code || apiErr?.status,
                    rawMessage: apiErr?.message || `Polling failed (${pollRes.status})`,
                    headers: pollRes.headers,
                    errorDetails: apiErr?.details,
                    apiType: 'GEMINI_API',
                    model,
                });
                return {
                    success: false,
                    provider: 'google',
                    apiType: 'GEMINI_API',
                    apiMethod: 'interactions',
                    model,
                    operationId: interactionId,
                    httpStatus: pollRes.status,
                    errorCode: classified.providerCode,
                    errorCategory: classified.errorCategory,
                    errorMessage: classified.errorMessage,
                    quotaMetric: classified.quotaMetric,
                    quotaLimit: classified.quotaLimit,
                    retryAfterSec: classified.retryAfterSec,
                    recommendedAction: classified.recommendedAction,
                    possibleCauses: classified.possibleCauses,
                    stage: 'video_generation',
                    retryable: classified.shouldRetry,
                };
            }
            const data = pollRes.data || {};
            if (data.status === 'failed' || data.error || (Array.isArray(data.errors) && data.errors.length > 0)) {
                const firstErr = Array.isArray(data.errors) ? data.errors[0] : data.error;
                const classified = classifyGoogleError({
                    httpStatus: 429,
                    rawCode: firstErr?.code || 'RESOURCE_EXHAUSTED',
                    rawMessage: firstErr?.message || 'Gemini Omni interaction failed.',
                    headers: pollRes.headers,
                    errorDetails: firstErr?.details,
                    apiType: 'GEMINI_API',
                    model,
                });
                return {
                    success: false,
                    provider: 'google',
                    apiType: 'GEMINI_API',
                    apiMethod: 'interactions',
                    model,
                    operationId: interactionId,
                    httpStatus: pollRes.status,
                    errorCode: classified.providerCode,
                    errorCategory: classified.errorCategory,
                    errorMessage: classified.errorMessage,
                    quotaMetric: classified.quotaMetric,
                    quotaLimit: classified.quotaLimit,
                    retryAfterSec: classified.retryAfterSec,
                    recommendedAction: classified.recommendedAction,
                    possibleCauses: classified.possibleCauses,
                    stage: 'video_generation',
                    retryable: classified.shouldRetry,
                };
            }
            if (data.status === 'completed') {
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
                        errorCategory: 'UNKNOWN',
                        errorMessage: 'Gemini Interaction completed without video URI or data.',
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
                        errorCategory: 'UNKNOWN',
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
            errorCategory: 'TEMPORARY_CAPACITY',
            errorMessage: 'Gemini Omni video generation exceeded 4-minute polling timeout.',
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
            errorCategory: 'TEMPORARY_CAPACITY',
            errorMessage: err.message,
            stage: 'video_generation',
            retryable: true,
        };
    }
}
/**
 * Vertex AI Veo 3.1 predictLongRunning
 */
async function generateViaVertexVeo(model, projectId, region, token, audioEnabled, input) {
    const base = `https://${region}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${region}/publishers/google/models/${encodeURIComponent(model)}`;
    try {
        const instance = { prompt: input.prompt };
        if (input.referenceImagePath && fs_1.default.existsSync(input.referenceImagePath)) {
            instance.image = {
                bytesBase64Encoded: fs_1.default.readFileSync(input.referenceImagePath).toString('base64'),
                mimeType: input.referenceImagePath.endsWith('.png') ? 'image/png' : 'image/jpeg',
            };
        }
        const start = await axios_1.default.post(`${base}:predictLongRunning`, {
            instances: [instance],
            parameters: {
                aspectRatio: input.aspectRatio || '16:9',
                durationSeconds: input.durationSeconds || 6,
                sampleCount: 1,
                generateAudio: audioEnabled,
            },
        }, { headers: { Authorization: `Bearer ${token}` }, validateStatus: () => true, timeout: 30000 });
        if (start.status >= 400) {
            const apiErr = start.data?.error;
            const classified = classifyGoogleError({
                httpStatus: start.status,
                rawCode: apiErr?.status || `HTTP_${start.status}`,
                rawMessage: apiErr?.message || `Vertex AI error ${start.status}`,
                headers: start.headers,
                errorDetails: apiErr?.details,
                apiType: 'VERTEX_AI',
                model,
            });
            return {
                success: false,
                provider: 'google',
                apiType: 'VERTEX_AI',
                apiMethod: 'predictLongRunning',
                model,
                httpStatus: start.status,
                errorCode: classified.providerCode,
                errorCategory: classified.errorCategory,
                errorMessage: classified.errorMessage,
                quotaMetric: classified.quotaMetric,
                quotaLimit: classified.quotaLimit,
                retryAfterSec: classified.retryAfterSec,
                recommendedAction: classified.recommendedAction,
                possibleCauses: classified.possibleCauses,
                stage: 'video_generation',
                retryable: classified.shouldRetry,
            };
        }
        const opName = start.data?.name;
        for (let i = 0; i < 48; i++) {
            await new Promise((r) => setTimeout(r, 5000));
            const poll = await axios_1.default.post(`${base}:fetchPredictOperation`, { operationName: opName }, { headers: { Authorization: `Bearer ${token}` }, validateStatus: () => true, timeout: 20000 });
            if (poll.data?.done) {
                if (poll.data?.error) {
                    const classified = classifyGoogleError({
                        httpStatus: poll.status,
                        rawCode: String(poll.data.error.code || 'VERTEX_OP_ERROR'),
                        rawMessage: poll.data.error.message,
                        headers: poll.headers,
                        errorDetails: poll.data.error.details,
                        apiType: 'VERTEX_AI',
                        model,
                    });
                    return {
                        success: false,
                        provider: 'google',
                        apiType: 'VERTEX_AI',
                        apiMethod: 'predictLongRunning',
                        model,
                        operationId: opName,
                        errorCode: classified.providerCode,
                        errorCategory: classified.errorCategory,
                        errorMessage: classified.errorMessage,
                        quotaMetric: classified.quotaMetric,
                        quotaLimit: classified.quotaLimit,
                        recommendedAction: classified.recommendedAction,
                        possibleCauses: classified.possibleCauses,
                        stage: 'video_generation',
                        retryable: classified.shouldRetry,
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
                        headers: { Authorization: `Bearer ${token}` },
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
                        errorCategory: 'UNKNOWN',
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
                        errorCategory: 'UNKNOWN',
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
            errorCategory: 'TEMPORARY_CAPACITY',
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
            errorCategory: 'TEMPORARY_CAPACITY',
            errorMessage: err.message,
            stage: 'video_generation',
            retryable: true,
        };
    }
}
/**
 * Smart Retry with Exponential Backoff + Jitter (10s, 30s, 60s, 120s).
 * NEVER retries QUOTA_EXCEEDED, BILLING_REQUIRED, or MODEL_LIMITATION.
 */
async function executeWithSmartRetry(fn) {
    const delays = [10000, 30000, 60000, 120000];
    const maxAttempts = Number(process.env.GOOGLE_VIDEO_MAX_RETRIES) || 2; // 1 initial + 1 smart retry for transient capacity
    let attempts = 0;
    while (true) {
        attempts += 1;
        const res = await fn();
        if (res.success)
            return { result: res, attempts };
        // Stop immediately on hard quota, billing, or model errors
        if (!res.retryable ||
            res.errorCategory === 'QUOTA_EXCEEDED' ||
            res.errorCategory === 'BILLING_REQUIRED' ||
            res.errorCategory === 'MODEL_LIMITATION' ||
            attempts >= maxAttempts) {
            return { result: res, attempts };
        }
        const baseDelay = res.retryAfterSec ? Math.min(res.retryAfterSec * 1000, 120000) : delays[attempts - 1] || 30000;
        const jitter = Math.floor(Math.random() * 2000);
        await new Promise((r) => setTimeout(r, baseDelay + jitter));
    }
}
/**
 * Queued, Validated, Retry-Aware Google AI Video Generation.
 */
async function generateGoogleVeoClip(input) {
    const jobId = googleVideoQueueService_js_1.googleVideoQueue.nextJobId();
    const createdAt = new Date().toISOString();
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    const initialModel = cfg.googleVideoModel || (cfg.googleApiType === 'VERTEX_AI' ? 'veo-3.1-fast-generate-001' : 'gemini-omni-1.2-flash');
    const jobRecord = {
        jobId,
        articleId: input.articleId,
        model: initialModel,
        status: 'QUEUED',
        attempt: 0,
        maxAttempts: 2,
        retryStatus: 'None',
        createdAt,
    };
    googleVideoQueueService_js_1.googleVideoQueue.recordJob(jobRecord);
    try {
        return await googleVideoQueueService_js_1.googleVideoQueue.enqueue(input.articleId, async () => {
            jobRecord.status = 'PROCESSING';
            googleVideoQueueService_js_1.googleVideoQueue.recordJob({ ...jobRecord });
            const validation = await validateGoogleVideoConnection();
            const apiType = cfg.googleApiType || 'GEMINI_API';
            if (!validation.videoGenerationAvailable || validation.availableModels.length === 0) {
                const failRes = {
                    success: false,
                    provider: 'google',
                    apiType,
                    model: initialModel,
                    jobId,
                    errorCode: validation.errorCode || 'NO_VIDEO_MODELS_AVAILABLE',
                    errorCategory: validation.errorCode?.includes('MISSING') ? 'BILLING_REQUIRED' : 'MODEL_LIMITATION',
                    errorMessage: validation.errorMessage || 'No supported Google video models available.',
                    possibleCauses: validation.possibleCauses,
                    recommendedAction: validation.possibleCauses?.[0] || 'Check Google AI Video Diagnostics.',
                    stage: 'video_generation',
                    retryable: false,
                };
                recordDiagnosticAndJob(jobRecord, failRes, apiType, GEMINI_BASE);
                return failRes;
            }
            // Filter out preview models from automatic fallback unless explicitly selected
            const nonPreview = validation.availableModels.filter((m) => !m.isPreview);
            const pool = nonPreview.length > 0 ? nonPreview : validation.availableModels;
            const poolMap = new Map(pool.map((m) => [m.id, m]));
            const orderedIds = Array.from(new Set([
                ...(poolMap.has(cfg.googleVideoModel) ? [cfg.googleVideoModel] : []),
                ...(poolMap.has(cfg.googleFallbackModel) ? [cfg.googleFallbackModel] : []),
                ...pool.map((m) => m.id),
            ]));
            let finalRes = {
                success: false,
                provider: 'google',
                apiType,
                model: orderedIds[0] || initialModel,
                jobId,
                errorCode: 'NO_MODELS',
                errorCategory: 'MODEL_LIMITATION',
                errorMessage: 'કોઈ Google વિડિયો મોડેલ ઉપલબ્ધ નથી.',
                stage: 'video_generation',
                retryable: false,
            };
            for (const modelId of orderedIds) {
                const meta = poolMap.get(modelId);
                jobRecord.model = modelId;
                const reqInput = {
                    ...input,
                    resolution: cfg.googleVideoResolution || input.resolution || '720p',
                    durationSeconds: Number(cfg.googleVideoDuration) || input.durationSeconds || 5,
                    referenceImagePath: cfg.googleReferenceImageEnabled === 'true' ? input.referenceImagePath : null,
                };
                const { result, attempts } = await executeWithSmartRetry(() => {
                    if (apiType === 'VERTEX_AI') {
                        return generateViaVertexVeo(modelId, cfg.googleProjectId, cfg.googleRegion || 'us-central1', cfg.googleVertexToken, cfg.googleAudioEnabled === 'true', reqInput);
                    }
                    return generateViaGeminiInteractions(modelId, cfg.googleVideoApiKey, reqInput);
                });
                jobRecord.attempt = attempts;
                finalRes = { ...result, jobId };
                if (finalRes.success) {
                    recordDiagnosticAndJob(jobRecord, finalRes, apiType, meta.apiMethod === 'interactions' ? `${GEMINI_BASE}/interactions` : 'vertex:predictLongRunning');
                    return finalRes;
                }
                // Stop immediately on quota/billing errors — do not spam fallback models with the same exhausted key
                if (finalRes.errorCategory === 'QUOTA_EXCEEDED' || finalRes.errorCategory === 'BILLING_REQUIRED') {
                    break;
                }
            }
            recordDiagnosticAndJob(jobRecord, finalRes, apiType, apiType === 'VERTEX_AI' ? 'vertex:predictLongRunning' : `${GEMINI_BASE}/interactions`);
            return finalRes;
        });
    }
    catch (err) {
        const failRes = {
            success: false,
            provider: 'google',
            apiType: cfg.googleApiType || 'GEMINI_API',
            model: initialModel,
            jobId,
            errorCode: err.message?.startsWith('QUEUE_FULL') ? 'CONCURRENCY_LIMIT' : 'QUEUE_ERROR',
            errorCategory: 'CONCURRENCY_LIMIT',
            errorMessage: err.message,
            stage: 'video_generation',
            retryable: true,
        };
        recordDiagnosticAndJob(jobRecord, failRes, cfg.googleApiType || 'GEMINI_API', GEMINI_BASE);
        return failRes;
    }
}
function recordDiagnosticAndJob(jobRecord, res, apiType, apiEndpoint) {
    const now = new Date().toISOString();
    jobRecord.status = res.success ? 'COMPLETED' : 'FAILED';
    jobRecord.completedAt = now;
    jobRecord.errorCategory = res.errorCategory;
    jobRecord.errorMessage = res.errorMessage;
    jobRecord.retryStatus = res.errorCategory === 'QUOTA_EXHAUSTED' || res.errorCategory === 'QUOTA_EXCEEDED' ? 'Disabled' : res.retryable ? 'Scheduled' : 'None';
    googleVideoQueueService_js_1.googleVideoQueue.recordJob({ ...jobRecord });
    const diag = {
        status: res.success ? 'SUCCESS' : 'FAILED',
        timestamp: now,
        model: res.model,
        apiType,
        apiEndpoint,
        httpStatus: res.httpStatus,
        errorCategory: res.errorCategory,
        providerCode: res.errorCode,
        errorMessage: res.errorMessage,
        quotaMetric: res.quotaMetric,
        quotaLimit: res.quotaLimit,
        retryAfterSec: res.retryAfterSec,
        recommendedAction: res.recommendedAction,
        operationId: res.operationId,
    };
    googleVideoQueueService_js_1.googleVideoQueue.recordLastRequest(diag);
}
