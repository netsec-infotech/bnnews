"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeUrl = normalizeUrl;
exports.fetchRssSource = fetchRssSource;
exports.fetchAllActiveSources = fetchAllActiveSources;
const rss_parser_1 = __importDefault(require("rss-parser"));
const sanitize_html_1 = __importDefault(require("sanitize-html"));
const axios_1 = __importDefault(require("axios"));
const prisma_js_1 = require("../config/prisma.js");
const client_1 = require("@prisma/client");
const slugify_js_1 = require("../utils/slugify.js");
const parser = new rss_parser_1.default({
    customFields: {
        item: [
            ['media:content', 'media:content'],
            ['media:thumbnail', 'media:thumbnail'],
            ['content:encoded', 'contentEncoded'],
            ['dc:creator', 'creator'],
        ],
    },
    timeout: 15000,
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BNNewsBot/1.0 (+https://bnnews.in)',
        Accept: 'application/rss+xml, application/xml, text/xml, */*',
    },
});
/**
 * Normalizes URL for duplicate checking
 */
function normalizeUrl(url) {
    try {
        const parsed = new URL(url.trim());
        // Strip common tracking query params
        const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'ref'];
        trackingParams.forEach((p) => parsed.searchParams.delete(p));
        // Remove trailing slash
        return parsed.toString().replace(/\/$/, '');
    }
    catch {
        return url.trim().replace(/\/$/, '');
    }
}
/**
 * Extract featured image from RSS item
 */
function extractImageUrl(item) {
    // 1. Check enclosure
    if (item.enclosure?.url && (item.enclosure.type?.includes('image') || /\.(jpg|jpeg|png|webp|gif)/i.test(item.enclosure.url))) {
        return item.enclosure.url;
    }
    // 2. Check media:content
    if (item['media:content']?.$?.url) {
        return item['media:content'].$.url;
    }
    // 3. Check media:thumbnail
    if (item['media:thumbnail']?.$?.url) {
        return item['media:thumbnail'].$.url;
    }
    // 4. Extract from HTML content or description
    const htmlToSearch = item.contentEncoded || item.content || item.description || '';
    const match = htmlToSearch.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (match && match[1]) {
        return match[1];
    }
    return null;
}
/**
 * Decode double-encoded HTML entities (e.g. &lt;p&gt; -> <p>) common in RSS feeds
 */
function decodeHtmlEntities(str) {
    if (!str)
        return '';
    return str
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#x27;/g, "'")
        .replace(/&amp;/g, '&');
}
/**
 * Clean & sanitize HTML content from RSS description while preserving rich media (images, videos, iframes)
 */
function cleanContent(rawHtml) {
    if (!rawHtml)
        return '';
    const decoded = decodeHtmlEntities(rawHtml);
    return (0, sanitize_html_1.default)(decoded, {
        allowedTags: [
            'p', 'b', 'i', 'u', 's', 'strong', 'em', 'span', 'div',
            'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'br', 'blockquote',
            'figure', 'figcaption', 'img', 'iframe', 'video', 'source', 'a',
        ],
        allowedAttributes: {
            img: ['src', 'alt', 'title', 'width', 'height', 'class', 'style'],
            iframe: ['src', 'width', 'height', 'title', 'frameborder', 'allow', 'allowfullscreen', 'class', 'style'],
            video: ['src', 'controls', 'poster', 'width', 'height', 'preload', 'class', 'style'],
            source: ['src', 'type'],
            a: ['href', 'target', 'rel', 'title'],
            '*': ['style', 'class'],
        },
        allowedIframeHostnames: [
            'www.youtube.com',
            'youtube.com',
            'www.youtube-nocookie.com',
            'player.vimeo.com',
            'www.instagram.com',
            'platform.twitter.com',
            'www.facebook.com',
        ],
        transformTags: {
            img: (tagName, attribs) => {
                const src = attribs.src || attribs['data-src'] || attribs['data-lazy-src'] || '';
                return {
                    tagName: 'img',
                    attribs: {
                        ...attribs,
                        src,
                        class: 'rounded-xl my-4 max-w-full h-auto mx-auto block',
                    },
                };
            },
            iframe: (tagName, attribs) => ({
                tagName: 'iframe',
                attribs: {
                    ...attribs,
                    class: 'w-full aspect-video rounded-xl my-4',
                },
            }),
        },
    });
}
/**
 * Scrape full article HTML + images/videos + og:image when RSS feed only provides a 1-line summary
 */
async function fetchFullArticleFromUrl(url) {
    try {
        const res = await axios_1.default.get(url, {
            timeout: 10000,
            maxRedirects: 5,
            responseType: 'text',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'gu-IN,gu;q=0.9,en-US;q=0.8,en;q=0.7',
            },
        });
        const rawPage = typeof res.data === 'string' ? res.data : '';
        if (!rawPage)
            return { html: '', ogImage: null };
        // Extract og:image fallback
        const ogMatch = rawPage.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
            rawPage.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
        const ogImage = ogMatch?.[1] || null;
        // Strip non-content sections
        const stripped = rawPage
            .replace(/<script[\s\S]*?<\/script>/gi, '')
            .replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
            .replace(/<header[\s\S]*?<\/header>/gi, '')
            .replace(/<footer[\s\S]*?<\/footer>/gi, '')
            .replace(/<nav[\s\S]*?<\/nav>/gi, '')
            .replace(/<aside[\s\S]*?<\/aside>/gi, '')
            .replace(/<!--[\s\S]*?-->/g, '');
        // Prefer <article> or <main> container if present
        const articleMatch = stripped.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
        const mainMatch = stripped.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
        const bodyMatch = stripped.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        const scope = articleMatch?.[1] || mainMatch?.[1] || bodyMatch?.[1] || stripped;
        // Extract meaningful blocks: paragraphs, headings, figures, images, iframes, videos
        const blockRegex = /<(p|h2|h3|blockquote|figure|iframe|video)[^>]*>[\s\S]*?<\/\1>|<img[^>]+>/gi;
        const blocks = scope.match(blockRegex) || [];
        const filteredBlocks = blocks.filter((blk) => {
            const lower = blk.toLowerCase();
            // Keep media elements
            if (lower.startsWith('<img') || lower.startsWith('<iframe') || lower.startsWith('<video') || lower.startsWith('<figure')) {
                // Skip tiny icons/trackers
                if (/logo|icon|avatar|pixel|1x1|blank\.gif|ads/i.test(lower))
                    return false;
                return true;
            }
            // For text blocks, ignore very short UI fragments or cookie/copyright lines
            const textOnly = blk.replace(/<[^>]+>/g, '').trim();
            if (textOnly.length < 25)
                return false;
            if (/cookie|copyright|all rights reserved|subscribe|follow us|read more|also read/i.test(lower))
                return false;
            return true;
        });
        if (filteredBlocks.length === 0)
            return { html: '', ogImage };
        // Normalize lazy-loaded img data-src attributes before sanitizing
        const normalizedHtml = filteredBlocks
            .join('\n')
            .replace(/(<img[^>]*?)\sdata-(?:lazy-)?src=(["'][^"']+["'])/gi, '$1 src=$2');
        const cleaned = cleanContent(normalizedHtml);
        return { html: cleaned, ogImage };
    }
    catch {
        return { html: '', ogImage: null };
    }
}
/**
 * Fetch and process a single RSS source
 */
async function fetchRssSource(sourceId) {
    const source = await prisma_js_1.prisma.rssSource.findUnique({
        where: { id: sourceId },
        include: { defaultCategory: true },
    });
    if (!source) {
        throw new Error(`RSS Source with ID ${sourceId} not found`);
    }
    const startTime = new Date();
    let fetchedCount = 0;
    let savedCount = 0;
    try {
        // 1. Parse feed
        const feed = await parser.parseURL(source.feedUrl);
        const items = feed.items || [];
        fetchedCount = items.length;
        // Get fallback category (default category or first active category)
        let categoryId = source.defaultCategoryId;
        if (!categoryId) {
            const firstCat = await prisma_js_1.prisma.category.findFirst({
                where: { isActive: true },
                orderBy: { order: 'asc' },
            });
            if (firstCat) {
                categoryId = firstCat.id;
            }
        }
        if (!categoryId) {
            throw new Error('કોઈ કેટેગરી ઉપલબ્ધ નથી. કૃપા કરીને પહેલા કેટેગરી ઉમેરો.');
        }
        // 2. Process each item safely
        for (const item of items) {
            if (!item.title || (!item.link && !item.guid)) {
                continue;
            }
            const rawUrl = item.link || item.guid || '';
            const canonicalUrl = normalizeUrl(rawUrl);
            const guid = item.guid || canonicalUrl;
            // Duplicate Check 1: In Raw Source Items
            const existingItem = await prisma_js_1.prisma.newsSourceItem.findFirst({
                where: {
                    OR: [
                        { sourceId: source.id, sourceGuid: guid },
                        { sourceUrl: canonicalUrl },
                    ],
                },
            });
            if (existingItem) {
                continue; // Already collected
            }
            // Duplicate Check 2: In News articles
            const existingNews = await prisma_js_1.prisma.news.findFirst({
                where: {
                    OR: [
                        { sourceGuid: guid },
                        { sourceUrl: canonicalUrl },
                    ],
                },
            });
            if (existingNews) {
                continue; // Already processed
            }
            const title = item.title.trim();
            let rawImage = extractImageUrl(item);
            const description = item.contentSnippet || item.summary || item.description || '';
            const cleanDesc = decodeHtmlEntities(description)
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
                .substring(0, 500);
            let fullText = cleanContent(item.contentEncoded ||
                item['content:encoded'] ||
                item.content ||
                item.description ||
                description);
            // If RSS feed only provided a short 1-line summary, fetch full article content + images/videos from source URL
            const rssPlainLen = fullText.replace(/<[^>]+>/g, '').trim().length;
            if (rssPlainLen < 450 && canonicalUrl.startsWith('http')) {
                const scraped = await fetchFullArticleFromUrl(canonicalUrl);
                const scrapedPlainLen = scraped.html.replace(/<[^>]+>/g, '').trim().length;
                if (scrapedPlainLen > rssPlainLen) {
                    fullText = scraped.html;
                }
                if (!rawImage && scraped.ogImage) {
                    rawImage = scraped.ogImage;
                }
            }
            const publishedDate = item.isoDate || item.pubDate ? new Date(item.isoDate || item.pubDate) : new Date();
            // Step A: Save raw source item for permanent audit trail
            const sourceItem = await prisma_js_1.prisma.newsSourceItem.create({
                data: {
                    sourceId: source.id,
                    sourceGuid: guid,
                    sourceUrl: canonicalUrl,
                    title,
                    description: cleanDesc,
                    content: fullText,
                    author: item.creator || item.author || source.attributionName || source.name,
                    rawImageUrl: rawImage,
                    publishedDate,
                    rawMetadata: {
                        feedTitle: feed.title,
                        rawItem: JSON.parse(JSON.stringify(item)),
                    },
                },
            });
            // Step B: Save News article strictly in PENDING state (NEVER PUBLISHED AUTOMATICALLY)
            const slug = (0, slugify_js_1.generateSlug)(title);
            await prisma_js_1.prisma.news.create({
                data: {
                    title,
                    titleGu: title, // Initially populated with RSS title, ready for editor review
                    slug,
                    description: cleanDesc,
                    descriptionGu: cleanDesc,
                    content: fullText || `<p>${cleanDesc}</p>`,
                    featuredImage: rawImage,
                    categoryId,
                    sourceId: source.id,
                    sourceItemId: sourceItem.id,
                    sourceUrl: canonicalUrl,
                    sourceGuid: guid,
                    status: client_1.NewsStatus.PENDING, // STRICT REQUIREMENT: ALWAYS PENDING
                    isBreaking: false,
                    isTrending: false,
                    isFeatured: false,
                    seoTitle: title.substring(0, 70),
                    seoDescription: cleanDesc.substring(0, 160),
                    publishedAt: null, // Only set upon manual approval
                },
            });
            savedCount++;
        }
        // 3. Update RSS Source stats
        await prisma_js_1.prisma.rssSource.update({
            where: { id: source.id },
            data: {
                lastFetchTime: startTime,
                lastSuccessTime: new Date(),
                totalArticlesCount: { increment: savedCount },
                lastError: null,
                status: client_1.SourceStatus.ACTIVE,
            },
        });
        // 4. Log collection success
        await prisma_js_1.prisma.rssLog.create({
            data: {
                sourceId: source.id,
                status: client_1.LogLevel.INFO,
                message: `સફળતાપૂર્વક ${savedCount} નવા સમાચાર સંગ્રહિત થયા (કુલ ફીડ આઇટમ્સ: ${fetchedCount})`,
                itemsFetched: fetchedCount,
                itemsSaved: savedCount,
                details: { durationMs: Date.now() - startTime.getTime() },
            },
        });
        return {
            success: true,
            fetched: fetchedCount,
            saved: savedCount,
            message: `સફળતાપૂર્વક ${savedCount} સમાચાર PENDING સ્થિતિમાં ઉમેરાયા.`,
        };
    }
    catch (err) {
        const errorMsg = err.message || 'RSS ફીડ મેળવવામાં ભૂલ થઈ';
        await prisma_js_1.prisma.rssSource.update({
            where: { id: source.id },
            data: {
                lastFetchTime: startTime,
                lastError: errorMsg,
                status: client_1.SourceStatus.ERROR,
            },
        });
        await prisma_js_1.prisma.rssLog.create({
            data: {
                sourceId: source.id,
                status: client_1.LogLevel.ERROR,
                message: `RSS ફીડ સંગ્રહ નિષ્ફળ: ${errorMsg}`,
                itemsFetched: 0,
                itemsSaved: 0,
                details: { error: errorMsg, stack: err.stack },
            },
        });
        return {
            success: false,
            fetched: 0,
            saved: 0,
            message: errorMsg,
        };
    }
}
/**
 * Fetch news from all active RSS sources sequentially without blocking
 */
async function fetchAllActiveSources() {
    const activeSources = await prisma_js_1.prisma.rssSource.findMany({
        where: { status: { in: [client_1.SourceStatus.ACTIVE, client_1.SourceStatus.ERROR] } },
    });
    let totalSaved = 0;
    for (const src of activeSources) {
        try {
            const res = await fetchRssSource(src.id);
            totalSaved += res.saved;
        }
        catch (err) {
            console.error(`Error processing source ${src.name}:`, err);
        }
    }
    return { totalSources: activeSources.length, totalSaved };
}
