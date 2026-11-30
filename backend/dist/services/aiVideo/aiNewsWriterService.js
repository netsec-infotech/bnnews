"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.detectSensitiveNews = detectSensitiveNews;
exports.extractLocationGu = extractLocationGu;
exports.optimizeForGujaratiSpeech = optimizeForGujaratiSpeech;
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
const GUJARAT_LOCATIONS = [
    'અમદાવાદ', 'સુરત', 'વડોદરા', 'રાજકોટ', 'ભાવનગર', 'જામનગર', 'જૂનાગઢ',
    'ગાંધીનગર', 'આણંદ', 'નડિયાદ', 'ભરૂચ', 'વલસાડ', 'વાપી', 'મહેસાણા',
    'પાલનપુર', 'ભુજ', 'કચ્છ', 'મોરબી', 'પોરબંદર', 'દ્વારકા', 'સોમનાથ',
    'નર્મદા', 'સ્ટેચ્યુ ઓફ યુનિટી', 'દિલ્હી', 'મુંબઈ', 'ગુજરાત', 'ભારત',
];
function detectSensitiveNews(text) {
    const lower = text.toLowerCase();
    return SENSITIVE_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()));
}
function extractLocationGu(text) {
    for (const loc of GUJARAT_LOCATIONS) {
        if (text.includes(loc))
            return loc;
    }
    return null;
}
function cleanPlainText(htmlOrText) {
    return (htmlOrText || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
/**
 * Converts written news text into smooth, spoken Gujarati newsreader sentences
 */
function optimizeForGujaratiSpeech(text) {
    return cleanPlainText(text)
        .replace(/\bGoogle Maps\b/gi, 'ગૂગલ મેપ્સ')
        .replace(/\bAir Quality Index\b/gi, 'એર ક્વોલિટી ઇન્ડેક્સ')
        .replace(/\bAir Quality\b/gi, 'હવાની ગુણવત્તા')
        .replace(/\bAQI\b/g, 'એ.ક્યુ.આઈ.')
        .replace(/\bAI\b/g, 'એ.આઈ.')
        .replace(/\bPM\b/g, 'પ્રધાનમંત્રી')
        .replace(/\bCM\b/g, 'મુખ્યમંત્રી')
        .replace(/\bRBI\b/g, 'આર.બી.આઈ.')
        .replace(/\bGST\b/g, 'જી.એસ.ટી.')
        .replace(/\bISRO\b/g, 'ઇસરો')
        .replace(/\bUpdate\b/gi, 'અપડેટ')
        .replace(/\bDigital\b/gi, 'ડિજિટલ')
        .replace(/\bSmart\b/gi, 'સ્માર્ટ')
        .replace(/\bOnline\b/gi, 'ઓનલાઇન')
        .replace(/\bVideo\b/gi, 'વિડિયો')
        .replace(/\bMobile\b/gi, 'મોબાઇલ')
        .replace(/\bદા\.ત\./g, 'દાખલા તરીકે')
        .replace(/\bરૂ\./g, 'રૂપિયા ')
        .replace(/\bકિ\.મી\./g, 'કિલોમીટર')
        .replace(/[:;–—]/g, ', ')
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
function getDefaultOpening(anchorMode) {
    if (anchorMode === 'DHRUV') {
        return 'નમસ્કાર, તમે જોઈ રહ્યા છો BN News ગુજરાતી. હું ધ્રુવ, આપનું સ્વાગત કરું છું આજના મુખ્ય સમાચાર સાથે. ચાલો, સૌપ્રથમ નજર કરીએ આજના મહત્વના સમાચાર પર.';
    }
    return 'નમસ્કાર, તમે જોઈ રહ્યા છો BN News ગુજરાતી. હું અનાયા, આપનું સ્વાગત કરું છું આજના મુખ્ય સમાચાર સાથે. ચાલો, સૌપ્રથમ નજર કરીએ આજના મહત્વના સમાચાર પર.';
}
const DEFAULT_CLOSING = 'આજના મુખ્ય સમાચાર અહીં પૂર્ણ થાય છે. વધુ અપડેટ્સ માટે BN News ગુજરાતી સાથે જોડાયેલા રહો. નમસ્કાર.';
function buildFactualFallbackScript(input) {
    const plain = optimizeForGujaratiSpeech(input.content);
    const sentences = plain
        .split(/(?<=[.!?।])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 15);
    const maxSentences = input.targetDurationSec && input.targetDurationSec <= 40 ? 3 : input.targetDurationSec && input.targetDurationSec >= 120 ? 8 : 5;
    const bodyCore = sentences.slice(0, maxSentences).join(' ') || plain.substring(0, 600);
    const sourceNote = input.sourceName ? `${input.sourceName} ના અહેવાલ મુજબ, ` : '';
    const headlineGu = optimizeForGujaratiSpeech(input.headline).slice(0, 120);
    const breakingHeadlineGu = headlineGu.slice(0, 80);
    const mode = input.anchorMode || 'ANAYA';
    const introGu = getDefaultOpening(mode);
    const scriptGu = `${sourceNote}${bodyCore}`;
    const closingGu = DEFAULT_CLOSING;
    return {
        headlineGu,
        breakingHeadlineGu,
        locationGu: extractLocationGu(`${input.headline} ${input.content}`),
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
        llmProviderUsed: 'FACTUAL_GUJARATI_SPEECH_FORMATTER',
    };
}
function buildPrompt(input) {
    const plain = cleanPlainText(input.content).slice(0, 4000);
    const wordsTarget = Math.max(60, Math.round(((input.targetDurationSec || 60) / 60) * 130));
    const anchorName = input.anchorMode === 'DHRUV' ? 'ધ્રુવ' : 'અનાયા';
    return `You are a senior Gujarati television news producer for BN News Gujarati.
Convert the following verified news source into a native, spoken Gujarati TV news broadcast script.

STRICT SPEECH & FACTUALITY RULES:
1. Preserve exact factual meaning from the source. NEVER fabricate quotes, casualty numbers, dates, or locations.
2. Rewrite long written sentences into short, crisp, spoken Gujarati TV news sentences (~${wordsTarget} words).
3. Add natural commas for broadcast pauses.
4. Transliterate English words/terms into natural Gujarati script (e.g., Google Maps -> ગૂગલ મેપ્સ, Air Quality -> એર ક્વોલિટી) so the Gujarati voice pronounces everything naturally without Hindi/English accent shifts.
5. Expand abbreviations and convert numbers/dates/currency into natural spoken Gujarati.
6. Mention source attribution (${input.sourceName || 'સૂત્રો'}) when appropriate.

SOURCE HEADLINE: ${input.headline}
CATEGORY: ${input.categoryName || 'ગુજરાત'}
SOURCE CONTENT: ${plain}

Return ONLY valid JSON:
{
  "headlineGu": "short engaging TV headline in Gujarati (max 100 chars)",
  "breakingHeadlineGu": "shorter ticker headline in Gujarati (max 70 chars)",
  "locationGu": "city or region name in Gujarati if mentioned, else null",
  "introGu": "નમસ્કાર, તમે જોઈ રહ્યા છો BN News ગુજરાતી. હું ${anchorName}, આપનું સ્વાગત કરું છું આજના મુખ્ય સમાચાર સાથે. ચાલો, સૌપ્રથમ નજર કરીએ આજના મહત્વના સમાચાર પર.",
  "scriptGu": "complete spoken Gujarati news body optimized for native Gujarati TTS",
  "closingGu": "આજના મુખ્ય સમાચાર અહીં પૂર્ણ થાય છે. વધુ અપડેટ્સ માટે BN News ગુજરાતી સાથે જોડાયેલા રહો. નમસ્કાર.",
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
    const fallbackLoc = extractLocationGu(`${input.headline} ${input.content}`);
    const parseJsonResponse = (raw, providerName) => {
        try {
            const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
            const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
            if (!jsonMatch)
                return null;
            const parsed = JSON.parse(jsonMatch[0]);
            const introGu = parsed.introGu || getDefaultOpening(mode);
            const scriptGu = optimizeForGujaratiSpeech(parsed.scriptGu || cleanPlainText(input.content).slice(0, 600));
            const closingGu = parsed.closingGu || DEFAULT_CLOSING;
            return {
                headlineGu: parsed.headlineGu || input.headline,
                breakingHeadlineGu: parsed.breakingHeadlineGu || (parsed.headlineGu || input.headline).slice(0, 80),
                locationGu: parsed.locationGu || fallbackLoc,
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
                    return buildFactualFallbackScript(input);
                }
            }
        }
    }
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
    return buildFactualFallbackScript(input);
}
