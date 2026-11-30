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
const axios_1 = __importDefault(require("axios"));
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
/**
 * Structured Veo Prompt Builders (Anchor vs News Footage vs Intro)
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
 * Validates Google API Key, checks available Veo / Video models, audio & reference image support.
 * Never reports CONNECTED if the selected video model is unavailable.
 */
async function validateGoogleVideoConnection() {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    const apiType = cfg.googleApiType || 'GEMINI_API';
    const selectedModel = cfg.googleVideoModel || 'veo-3.1-generate-preview';
    if (apiType === 'VERTEX_AI') {
        if (!cfg.googleProjectId || !cfg.googleVertexToken) {
            return {
                connected: false,
                apiType,
                selectedModel,
                modelAvailable: false,
                availableVideoModels: [],
                nativeAudioSupported: selectedModel.includes('veo-3'),
                referenceImageSupported: true,
                supportedDurations: [4, 6, 8],
                quotaStatus: 'UNKNOWN',
                errorCode: 'VERTEX_CONFIG_MISSING',
                errorMessage: 'Vertex AI માટે Google Cloud Project ID અને OAuth2 Access Token આવશ્યક છે.',
            };
        }
        try {
            const endpoint = `https://${cfg.googleRegion}-aiplatform.googleapis.com/v1/projects/${cfg.googleProjectId}/locations/${cfg.googleRegion}/publishers/google/models/${selectedModel}`;
            const res = await axios_1.default.get(endpoint, {
                headers: { Authorization: `Bearer ${cfg.googleVertexToken}` },
                timeout: 10000,
                validateStatus: () => true,
            });
            if (res.status >= 400) {
                return {
                    connected: false,
                    apiType,
                    selectedModel,
                    modelAvailable: false,
                    availableVideoModels: [],
                    nativeAudioSupported: selectedModel.includes('veo-3'),
                    referenceImageSupported: true,
                    supportedDurations: [4, 6, 8],
                    quotaStatus: res.status === 429 ? 'LIMIT_REACHED' : 'UNKNOWN',
                    errorCode: `VERTEX_HTTP_${res.status}`,
                    errorMessage: res.data?.error?.message || `Vertex AI returned HTTP ${res.status}`,
                };
            }
            return {
                connected: true,
                apiType,
                selectedModel,
                modelAvailable: true,
                availableVideoModels: [selectedModel, cfg.googleFallbackModel].filter(Boolean),
                nativeAudioSupported: selectedModel.includes('veo-3'),
                referenceImageSupported: true,
                supportedDurations: [4, 6, 8],
                quotaStatus: 'AVAILABLE',
            };
        }
        catch (err) {
            return {
                connected: false,
                apiType,
                selectedModel,
                modelAvailable: false,
                availableVideoModels: [],
                nativeAudioSupported: false,
                referenceImageSupported: false,
                supportedDurations: [4, 6, 8],
                quotaStatus: 'UNKNOWN',
                errorCode: err.code || 'VERTEX_NETWORK_ERROR',
                errorMessage: err.message,
            };
        }
    }
    // Gemini API Validation
    if (!cfg.googleVideoApiKey) {
        return {
            connected: false,
            apiType,
            selectedModel,
            modelAvailable: false,
            availableVideoModels: [],
            nativeAudioSupported: false,
            referenceImageSupported: false,
            supportedDurations: [4, 6, 8],
            quotaStatus: 'UNKNOWN',
            errorCode: 'MISSING_API_KEY',
            errorMessage: 'Google API Key રૂપરેખાંકિત નથી. કૃપા કરીને Provider Settings માં Google API Key દાખલ કરો.',
        };
    }
    try {
        const res = await axios_1.default.get(`${GEMINI_BASE}/models?pageSize=100`, {
            headers: { 'x-goog-api-key': cfg.googleVideoApiKey },
            timeout: 10000,
            validateStatus: () => true,
        });
        if (res.status >= 400) {
            return {
                connected: false,
                apiType,
                selectedModel,
                modelAvailable: false,
                availableVideoModels: [],
                nativeAudioSupported: false,
                referenceImageSupported: false,
                supportedDurations: [4, 6, 8],
                quotaStatus: res.status === 429 ? 'LIMIT_REACHED' : 'UNKNOWN',
                errorCode: `GEMINI_HTTP_${res.status}`,
                errorMessage: res.data?.error?.message || `Google API Key ચકાસણી નિષ્ફળ (HTTP ${res.status})`,
            };
        }
        const models = res.data?.models || [];
        const videoModels = models
            .map((m) => String(m.name || '').replace(/^models\//, ''))
            .filter((name) => name.toLowerCase().includes('veo'));
        const modelAvailable = videoModels.includes(selectedModel);
        return {
            connected: modelAvailable,
            apiType,
            selectedModel,
            modelAvailable,
            availableVideoModels: videoModels,
            nativeAudioSupported: selectedModel.includes('veo-3'),
            referenceImageSupported: true,
            supportedDurations: [4, 6, 8],
            quotaStatus: 'AVAILABLE',
            ...(modelAvailable
                ? {}
                : {
                    errorCode: 'MODEL_NOT_AVAILABLE',
                    errorMessage: `API Key માન્ય છે, પરંતુ પસંદ કરેલ મોડેલ "${selectedModel}" આ કી પર ઉપલબ્ધ નથી. ઉપલબ્ધ Veo મોડેલ્સ: ${videoModels.join(', ') || 'None (Billing/Preview access required)'}`,
                }),
        };
    }
    catch (err) {
        return {
            connected: false,
            apiType,
            selectedModel,
            modelAvailable: false,
            availableVideoModels: [],
            nativeAudioSupported: false,
            referenceImageSupported: false,
            supportedDurations: [4, 6, 8],
            quotaStatus: 'UNKNOWN',
            errorCode: err.code || 'NETWORK_ERROR',
            errorMessage: err.message,
        };
    }
}
async function generateViaGeminiModel(model, apiKey, input) {
    const instance = { prompt: input.prompt };
    if (input.referenceImagePath && fs_1.default.existsSync(input.referenceImagePath)) {
        const ext = path_1.default.extname(input.referenceImagePath).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
        instance.image = {
            bytesBase64Encoded: fs_1.default.readFileSync(input.referenceImagePath).toString('base64'),
            mimeType,
        };
    }
    const parameters = {
        aspectRatio: input.aspectRatio || '16:9',
        durationSeconds: input.durationSeconds || 6,
        sampleCount: 1,
        negativePrompt: input.negativePrompt || exports.VEO_NEGATIVE_PROMPT,
    };
    if (input.resolution) {
        parameters.resolution = input.resolution;
    }
    let operationName = '';
    try {
        const startRes = await axios_1.default.post(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:predictLongRunning`, { instances: [instance], parameters }, {
            headers: {
                'x-goog-api-key': apiKey,
                'Content-Type': 'application/json',
            },
            timeout: 30000,
            validateStatus: () => true,
        });
        if (startRes.status >= 400) {
            const apiErr = startRes.data?.error;
            return {
                success: false,
                provider: 'google',
                model,
                errorCode: String(apiErr?.status || `HTTP_${startRes.status}`),
                errorMessage: apiErr?.message || `Google Veo API error HTTP ${startRes.status}`,
                stage: 'video_generation',
                retryable: startRes.status === 429 || startRes.status >= 500,
            };
        }
        operationName = startRes.data?.name;
        if (!operationName) {
            return {
                success: false,
                provider: 'google',
                model,
                errorCode: 'MISSING_OPERATION_NAME',
                errorMessage: 'Google API એ long-running operation ID પરત કર્યો નથી.',
                stage: 'video_generation',
                retryable: true,
            };
        }
        // Poll long-running operation (up to 4 minutes)
        const maxPolls = 48;
        for (let i = 0; i < maxPolls; i++) {
            await new Promise((r) => setTimeout(r, 5000));
            const pollRes = await axios_1.default.get(`${GEMINI_BASE}/${operationName}`, {
                headers: { 'x-goog-api-key': apiKey },
                timeout: 20000,
                validateStatus: () => true,
            });
            if (pollRes.status >= 400) {
                return {
                    success: false,
                    provider: 'google',
                    model,
                    operationId: operationName,
                    errorCode: `POLL_HTTP_${pollRes.status}`,
                    errorMessage: pollRes.data?.error?.message || `Operation polling failed (${pollRes.status})`,
                    stage: 'video_generation',
                    retryable: true,
                };
            }
            if (pollRes.data?.done) {
                if (pollRes.data?.error) {
                    return {
                        success: false,
                        provider: 'google',
                        model,
                        operationId: operationName,
                        errorCode: String(pollRes.data.error.code || 'OPERATION_ERROR'),
                        errorMessage: pollRes.data.error.message || 'Google Veo operation failed.',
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
                    return { success: true, provider: 'google', model, operationId: operationName, videoPath: input.outVideoPath, stage: 'video_generation', retryable: false };
                }
                if (videoUri) {
                    const dlRes = await axios_1.default.get(videoUri, {
                        headers: { 'x-goog-api-key': apiKey },
                        responseType: 'arraybuffer',
                        timeout: 120000,
                        maxRedirects: 5,
                    });
                    fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(dlRes.data));
                    return { success: true, provider: 'google', model, operationId: operationName, videoPath: input.outVideoPath, stage: 'video_generation', retryable: false };
                }
                return {
                    success: false,
                    provider: 'google',
                    model,
                    operationId: operationName,
                    errorCode: 'NO_VIDEO_IN_RESPONSE',
                    errorMessage: 'Google Veo ઓપરેશન પૂર્ણ થયું પરંતુ વિડિયો URI અથવા ડેટા મળ્યો નથી.',
                    stage: 'video_generation',
                    retryable: false,
                };
            }
        }
        return {
            success: false,
            provider: 'google',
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
 * Generates an actual AI video clip using Google Veo 3.1 (with automatic fallback model chain).
 */
async function generateGoogleVeoClip(input) {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    if (cfg.googleApiType === 'VERTEX_AI') {
        if (!cfg.googleProjectId || !cfg.googleVertexToken) {
            return {
                success: false,
                provider: 'google',
                model: cfg.googleVideoModel,
                errorCode: 'VERTEX_CREDENTIALS_MISSING',
                errorMessage: 'Vertex AI માટે Project ID અને OAuth2 Access Token રૂપરેખાંકિત નથી.',
                stage: 'video_generation',
                retryable: false,
            };
        }
        // Vertex AI predictLongRunning
        try {
            const model = cfg.googleVideoModel || 'veo-3.1-generate-preview';
            const base = `https://${cfg.googleRegion}-aiplatform.googleapis.com/v1/projects/${cfg.googleProjectId}/locations/${cfg.googleRegion}/publishers/google/models/${model}`;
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
                    durationSeconds: input.durationSeconds || Number(cfg.googleVideoDuration) || 6,
                    sampleCount: 1,
                },
            }, { headers: { Authorization: `Bearer ${cfg.googleVertexToken}` }, validateStatus: () => true, timeout: 30000 });
            if (start.status >= 400) {
                return {
                    success: false,
                    provider: 'google',
                    model,
                    errorCode: `VERTEX_HTTP_${start.status}`,
                    errorMessage: start.data?.error?.message || `Vertex AI error ${start.status}`,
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
                        return {
                            success: false,
                            provider: 'google',
                            model,
                            operationId: opName,
                            errorCode: String(poll.data.error.code || 'VERTEX_OP_ERROR'),
                            errorMessage: poll.data.error.message,
                            stage: 'video_generation',
                            retryable: false,
                        };
                    }
                    const b64 = poll.data?.response?.videos?.[0]?.bytesBase64Encoded;
                    if (b64) {
                        fs_1.default.writeFileSync(input.outVideoPath, Buffer.from(b64, 'base64'));
                        return { success: true, provider: 'google', model, operationId: opName, videoPath: input.outVideoPath, stage: 'video_generation', retryable: false };
                    }
                }
            }
            return { success: false, provider: 'google', model, operationId: opName, errorCode: 'VERTEX_TIMEOUT', errorMessage: 'Vertex AI operation timed out', stage: 'video_generation', retryable: true };
        }
        catch (err) {
            return { success: false, provider: 'google', model: cfg.googleVideoModel, errorCode: err.code || 'VERTEX_EXCEPTION', errorMessage: err.message, stage: 'video_generation', retryable: true };
        }
    }
    // Gemini API with primary -> fallback model chain
    if (!cfg.googleVideoApiKey) {
        return {
            success: false,
            provider: 'google',
            model: cfg.googleVideoModel,
            errorCode: 'MISSING_GOOGLE_API_KEY',
            errorMessage: 'Google API Key રૂપરેખાંકિત નથી. AI Provider Settings માં Google API Key ઉમેરો.',
            stage: 'video_generation',
            retryable: false,
        };
    }
    const modelsToTry = Array.from(new Set([cfg.googleVideoModel, cfg.googleFallbackModel, 'veo-3.1-generate-preview', 'veo-3.1-fast-generate-preview', 'veo-3.0-generate-001', 'veo-2.0-generate-001'].filter(Boolean)));
    let lastResult = {
        success: false,
        provider: 'google',
        model: cfg.googleVideoModel,
        errorCode: 'NO_MODELS',
        errorMessage: 'કોઈ Google Veo મોડેલ ઉપલબ્ધ નથી.',
        stage: 'video_generation',
        retryable: false,
    };
    for (const model of modelsToTry) {
        const res = await generateViaGeminiModel(model, cfg.googleVideoApiKey, {
            ...input,
            resolution: cfg.googleVideoResolution || input.resolution || '720p',
            durationSeconds: Number(cfg.googleVideoDuration) || input.durationSeconds || 6,
            referenceImagePath: cfg.googleReferenceImageEnabled === 'true' ? input.referenceImagePath : null,
        });
        if (res.success)
            return res;
        lastResult = res;
        // Stop immediately on invalid API key or billing/quota errors rather than spamming every model
        if (res.errorCode === 'UNAUTHENTICATED' || res.errorCode === 'PERMISSION_DENIED')
            break;
    }
    return lastResult;
}
