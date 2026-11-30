"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateGujaratiSubtitles = generateGujaratiSubtitles;
exports.cuesToSrt = cuesToSrt;
exports.saveSrtFile = saveSrtFile;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const SUBTITLE_DIR = path_1.default.join(process.cwd(), 'uploads', 'subtitles');
function formatSrtTimestamp(totalSeconds) {
    const ms = Math.round((totalSeconds % 1) * 1000);
    const whole = Math.floor(totalSeconds);
    const s = whole % 60;
    const m = Math.floor(whole / 60) % 60;
    const h = Math.floor(whole / 3600);
    const pad = (n, len = 2) => String(n).padStart(len, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}
/**
 * Generate timed Gujarati subtitle cues from narration text & total duration
 */
function generateGujaratiSubtitles(fullNarration, totalDurationSec = 60) {
    const clean = (fullNarration || '').replace(/\s+/g, ' ').trim();
    if (!clean)
        return [];
    // Split into natural broadcast phrases (~8-12 words per cue)
    const rawSentences = clean.split(/(?<=[.!?।,])\s+/).filter(Boolean);
    const chunks = [];
    for (const s of rawSentences) {
        const words = s.split(' ');
        if (words.length <= 11) {
            chunks.push(s.trim());
        }
        else {
            for (let i = 0; i < words.length; i += 9) {
                chunks.push(words.slice(i, i + 9).join(' ').trim());
            }
        }
    }
    const totalChars = chunks.reduce((sum, c) => sum + c.length, 0) || 1;
    const duration = Math.max(5, totalDurationSec);
    let cursor = 0;
    return chunks.map((text, idx) => {
        const slice = Math.max(1.5, (text.length / totalChars) * duration);
        const startSec = Number(cursor.toFixed(2));
        const endSec = Number(Math.min(duration, cursor + slice).toFixed(2));
        cursor = endSec;
        return {
            index: idx + 1,
            startSec,
            endSec: endSec <= startSec ? startSec + 1.5 : endSec,
            startTime: formatSrtTimestamp(startSec),
            endTime: formatSrtTimestamp(endSec <= startSec ? startSec + 1.5 : endSec),
            text,
        };
    });
}
function cuesToSrt(cues) {
    return cues
        .map((c, idx) => `${idx + 1}\n${c.startTime} --> ${c.endTime}\n${c.text}\n`)
        .join('\n');
}
function saveSrtFile(projectId, cues) {
    if (!fs_1.default.existsSync(SUBTITLE_DIR)) {
        fs_1.default.mkdirSync(SUBTITLE_DIR, { recursive: true });
    }
    const fileName = `subtitles_${projectId}.srt`;
    const absPath = path_1.default.join(SUBTITLE_DIR, fileName);
    fs_1.default.writeFileSync(absPath, cuesToSrt(cues), 'utf8');
    return `/uploads/subtitles/${fileName}`;
}
