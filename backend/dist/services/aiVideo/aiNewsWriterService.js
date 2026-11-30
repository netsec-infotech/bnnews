"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.detectSensitiveNews = detectSensitiveNews;
exports.generateGujaratiBroadcastScript = generateGujaratiBroadcastScript;
const axios_1 = __importDefault(require("axios"));
const generative_ai_1 = require("@google/generative-ai");
const prisma_js_1 = require("../../config/prisma.js");
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const geminiService_js_1 = require("../geminiService.js");
const SENSITIVE_KEYWORDS = [
    'પોલીસ', 'હત્યા', 'અકસ્માત', 'ગુનો', 'કોર્ટ', 'આરોપ', 'કૌભાંડ', 'ધરપકડ',
    'આરોગ્ય', 'હોસ્પિટલ', 'મૃત્યુ', 'રાજકીય', 'ચૂંટણી', 'crime', 'murder',
    'accident', 'court', 'arrest', 'scam', 'politics', 'health', 'police',
];
function detectSensitiveNews(text) {
    const lower = text.toLowerCase();
    return SENSITIVE_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()));
}
function cleanPlainText(htmlOrText) {
    return (htmlOrText || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
function buildConversationSegments(introGu, bodyGu, closingGu, anchorMode) {
    if (anchorMode === 'DHRUV') {
        return [
            { speaker: 'DHRUV', speakerNameGu: 'ધ્રુવ', text: introGu, role: 'INTRO' },
            { speaker: 'DHRUV', speakerNameGu: 'ધ્રુવ', text: bodyGu, role: 'BODY' },
            { speaker: 'DHRUV', speakerNameGu: 'ધ્રુવ', text: closingGu, role: 'CLOSING' },
        ];
    }
    if (anchorMode === 'CONVERSATION') {
        return [
            { speaker: 'ANAYA', speakerNameGu: 'અનાયા', text: introGu, role: 'INTRO' },
            { speaker: 'DHRUV', speakerNameGu: 'ધ્રુવ', text: bodyGu, role: 'BODY' },
            { speaker: 'ANAYA', speakerNameGu: 'અનાયા', text: closingGu, role: 'CLOSING' },
        ];
    }
    return [
        { speaker: 'ANAYA', speakerNameGu: 'અનાયા', text: introGu, role: 'INTRO' },
        { speaker: 'ANAYA', speakerNameGu: 'અનાયા', text: bodyGu, role: 'BODY' },
        { speaker: 'ANAYA', speakerNameGu: 'અનાયા', text: closingGu, role: 'CLOSING' },
    ];
}
function buildFactualFallbackScript(input) {
    const plain = cleanPlainText(input.content);
    const sentences = plain
        .split(/(?<=[.!?।])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 15);
    const maxSentences = input.targetDurationSec && input.targetDurationSec <= 40 ? 3 : input.targetDurationSec && input.targetDurationSec >= 120 ? 8 : 5;
    const bodyCore = sentences.slice(0, maxSentences).join(' ') || plain.substring(0, 600);
    const sourceNote = input.sourceName ? `${input.sourceName} ના અહેવાલ મુજબ, ` : '';
    const headlineGu = input.headline.trim().slice(0, 120);
    const breakingHeadlineGu = headlineGu.slice(0, 80);
    const introGu = 'નમસ્કાર, આપ જોઈ રહ્યા છો BN News Gujarati. આવો જાણીએ આજના મહત્વના સમાચાર.';
    const scriptGu = `${sourceNote}${bodyCore}`;
    const closingGu = 'આ સમાચાર સાથે હાલ પૂરતું. વધુ સમાચાર માટે જોડાયેલા રહો BN News Gujarati સાથે.';
    const mode = input.anchorMode || 'ANAYA';
    return {
        headlineGu,
        breakingHeadlineGu,
        introGu,
        scriptGu,
        closingGu,
        speakerSegments: buildConversationSegments(introGu, scriptGu, closingGu, mode),
        suggestedVisuals: [
            { type: 'ARTICLE_IMAGE', description: 'મૂળ સમાચારની મુખ્ય છબી', sourceType: 'ARTICLE' },
            { type: 'STUDIO_GRAPHICS', description: 'BN News બ્રેકિંગ ન્યૂઝ લોઅર-થર્ડ ગ્રાફિક્સ', sourceType: 'ILLUSTRATIVE' },
        ],
        socialCaption: `${headlineGu} | BN News Gujarati`,
        socialHashtags: '#BNNewsGujarati #GujaratNews #BreakingNews #ગુજરાતસમાચાર',
        isSensitive: detectSensitiveNews(`${input.headline} ${plain}`),
        llmProviderUsed: 'FACTUAL_FORMATTER',
    };
}
function buildPrompt(input) {
    const plain = cleanPlainText(input.content).slice(0, 4000);
    const wordsTarget = Math.max(60, Math.round(((input.targetDurationSec || 60) / 60) * 130));
    return `You are a senior Gujarati television news producer for BN News Gujarati.
Convert the following verified news source into a professional Gujarati TV news broadcast script.

STRICT FACTUALITY RULES:
1. Preserve exact factual meaning from the source.
2. NEVER fabricate quotes, casualty numbers, dates, locations, or unverified facts.
3. Clearly distinguish allegations from confirmed facts (e.g. "આક્ષેપ મુજબ", "અહેવાલ મુજબ").
4. Mention source attribution (${input.sourceName || 'સૂત્રો'}) when appropriate.
5. Use natural spoken Gujarati broadcast sentences (~${wordsTarget} words for ${input.targetDurationSec || 60} seconds).
6. Expand abbreviations and convert numbers/dates/currency into natural spoken Gujarati.
7. Script Style: ${input.scriptStyle || 'Regular News'}.

SOURCE HEADLINE: ${input.headline}
CATEGORY: ${input.categoryName || 'ગુજરાત'}
SOURCE CONTENT: ${plain}

Return ONLY valid JSON with exact keys:
{
  "headlineGu": "short engaging TV headline in Gujarati",
  "breakingHeadlineGu": "shorter ticker headline in Gujarati (max 80 chars)",
  "introGu": "નમસ્કાર, આપ જોઈ રહ્યા છો BN News Gujarati. આવો જાણીએ આજના મહત્વના સમાચાર.",
  "scriptGu": "complete spoken Gujarati news body without fabricating facts",
  "closingGu": "આ સમાચાર સાથે હાલ પૂરતું. વધુ સમાચાર માટે જોડાયેલા રહો BN News Gujarati સાથે.",
  "suggestedVisuals": [
    { "type": "ARTICLE_IMAGE", "description": "visual suggestion in Gujarati", "sourceType": "ARTICLE" }
  ],
  "socialCaption": "engaging Gujarati social caption",
  "socialHashtags": "#BNNewsGujarati #GujaratNews"
}`;
}
async function generateGujaratiBroadcastScript(input) {
    const cfg = await (0, providerSettingsService_js_1.getProviderConfig)();
    const prompt = buildPrompt(input);
    const mode = input.anchorMode || 'ANAYA';
    const sensitive = detectSensitiveNews(`${input.headline} ${input.content}`);
    const parseJsonResponse = (raw, providerName) => {
        try {
            const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
            const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
            if (!jsonMatch)
                return null;
            const parsed = JSON.parse(jsonMatch[0]);
            const introGu = parsed.introGu || 'નમસ્કાર, આપ જોઈ રહ્યા છો BN News Gujarati. આવો જાણીએ આજના મહત્વના સમાચાર.';
            const scriptGu = parsed.scriptGu || cleanPlainText(input.content).slice(0, 600);
            const closingGu = parsed.closingGu || 'આ સમાચાર સાથે હાલ પૂરતું. વધુ સમાચાર માટે જોડાયેલા રહો BN News Gujarati સાથે.';
            return {
                headlineGu: parsed.headlineGu || input.headline,
                breakingHeadlineGu: parsed.breakingHeadlineGu || (parsed.headlineGu || input.headline).slice(0, 80),
                introGu,
                scriptGu,
                closingGu,
                speakerSegments: buildConversationSegments(introGu, scriptGu, closingGu, mode),
                suggestedVisuals: Array.isArray(parsed.suggestedVisuals)
                    ? parsed.suggestedVisuals
                    : [{ type: 'ARTICLE_IMAGE', description: 'મૂળ સમાચાર છબી', sourceType: 'ARTICLE' }],
                socialCaption: parsed.socialCaption || `${parsed.headlineGu || input.headline} | BN News Gujarati`,
                socialHashtags: parsed.socialHashtags || '#BNNewsGujarati #GujaratNews',
                isSensitive: sensitive,
                llmProviderUsed: providerName,
            };
        }
        catch {
            return null;
        }
    };
    // 1. Free-first: Try local Ollama if configured or AUTO
    if (cfg.llmProvider === 'OLLAMA' || cfg.llmProvider === 'AUTO') {
        if (cfg.ollamaUrl) {
            try {
                const res = await axios_1.default.post(`${cfg.ollamaUrl.replace(/\/$/, '')}/api/generate`, { model: cfg.ollamaModel || 'llama3.1', prompt, stream: false }, { timeout: 25000 });
                const text = res.data?.response;
                if (text) {
                    const parsed = parseJsonResponse(text, `OLLAMA:${cfg.ollamaModel}`);
                    if (parsed)
                        return parsed;
                }
            }
            catch {
                if (cfg.llmProvider === 'OLLAMA') {
                    // Graceful fallback to factual formatter if Ollama explicitly selected but down
                    return buildFactualFallbackScript(input);
                }
            }
        }
    }
    // 2. Try existing Google Gemini service if configured
    if (cfg.llmProvider === 'GEMINI' || cfg.llmProvider === 'AUTO') {
        try {
            const geminiSetting = await prisma_js_1.prisma.websiteSetting.findUnique({ where: { key: 'gemini_api_key' } });
            if (geminiSetting?.value?.trim() || process.env.GEMINI_API_KEY) {
                const { apiKey, preferredModel } = await (0, geminiService_js_1.getActiveGeminiConfig)();
                const models = await (0, geminiService_js_1.listAvailableGeminiModels)(apiKey);
                const modelName = preferredModel && preferredModel !== 'auto' ? preferredModel : models[0] || 'gemini-2.5-flash';
                const genAI = new generative_ai_1.GoogleGenerativeAI(apiKey);
                const model = genAI.getGenerativeModel({ model: modelName });
                const result = await model.generateContent(prompt);
                const text = result.response.text();
                const parsed = parseJsonResponse(text, `GEMINI:${modelName}`);
                if (parsed)
                    return parsed;
            }
        }
        catch {
            // Fallback gracefully below
        }
    }
    // 3. Deterministic factual broadcast formatter (zero paid dependency)
    return buildFactualFallbackScript(input);
}
