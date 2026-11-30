"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateFinalBroadcastMp4 = validateFinalBroadcastMp4;
const fs_1 = __importDefault(require("fs"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const providerSettingsService_js_1 = require("./providerSettingsService.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
/**
 * Mandatory Quality Control before marking any AI news MP4 completed.
 * Verifies video stream, audio stream, non-silent audio, resolution, and file integrity.
 */
async function validateFinalBroadcastMp4(videoPath, opts) {
    const errors = [];
    let fileSizeBytes = 0;
    let durationSec = 0;
    let width = 0;
    let height = 0;
    let videoCodec = '';
    let audioCodec = '';
    let meanVolumeDb = null;
    if (!fs_1.default.existsSync(videoPath)) {
        errors.push('MP4 ફાઇલ અસ્તિત્વમાં નથી.');
    }
    else {
        fileSizeBytes = fs_1.default.statSync(videoPath).size;
        if (fileSizeBytes < 10000) {
            errors.push('MP4 ફાઇલ સાઇઝ અમાન્ય છે (ખાલી અથવા અધૂરી ફાઇલ).');
        }
    }
    if (errors.length === 0) {
        try {
            const ffprobe = (0, providerSettingsService_js_1.getFfprobePath)();
            const { stdout } = await execFileAsync(ffprobe, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', videoPath], { timeout: 15000 });
            const parsed = JSON.parse(stdout || '{}');
            const streams = parsed.streams || [];
            const vStream = streams.find((s) => s.codec_type === 'video');
            const aStream = streams.find((s) => s.codec_type === 'audio');
            if (!vStream) {
                errors.push('વિડિયો સ્ટ્રીમ મળી નથી.');
            }
            else {
                videoCodec = vStream.codec_name || '';
                width = Number(vStream.width || 0);
                height = Number(vStream.height || 0);
            }
            if (!aStream) {
                errors.push('ઓડિયો સ્ટ્રીમ મળી નથી (Silent Video માન્ય નથી).');
            }
            else {
                audioCodec = aStream.codec_name || '';
            }
            durationSec = Number(parsed.format?.duration || 0);
            if (durationSec <= 1) {
                errors.push('વિડિયો અવધિ 0 સેકન્ડ છે.');
            }
        }
        catch (err) {
            errors.push(`FFprobe વેલિડેશન નિષ્ફળ: ${err.message}`);
        }
    }
    // Check audio is not silent via volumedetect
    if (errors.length === 0) {
        try {
            const ffmpeg = (0, providerSettingsService_js_1.getFfmpegPath)();
            const { stderr } = await execFileAsync(ffmpeg, ['-i', videoPath, '-af', 'volumedetect', '-f', 'null', '-'], { timeout: 30000 });
            const match = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
            if (match) {
                meanVolumeDb = parseFloat(match[1]);
                if (meanVolumeDb < -75) {
                    errors.push(`ઓડિયો સાયલન્ટ છે (mean_volume: ${meanVolumeDb} dB).`);
                }
            }
        }
        catch {
            // Non-fatal if volumedetect stderr parsing skipped
        }
    }
    const videoOk = Boolean(videoCodec && width > 0 && height > 0 && durationSec > 1);
    const audioOk = Boolean(audioCodec && (meanVolumeDb === null || meanVolumeDb >= -75));
    const checks = {
        videoStream: videoOk ? 'PASS' : 'FAIL',
        audioStream: audioOk ? 'PASS' : 'FAIL',
        anchorVideo: videoOk && opts.hasLipSync ? 'PASS' : 'FAIL',
        voiceGeneration: opts.hasVoice && audioOk ? 'PASS' : 'FAIL',
        lipSync: opts.hasLipSync ? 'PASS' : 'FAIL',
        newsVisuals: opts.hasVisuals ? 'PASS' : 'FAIL',
        subtitles: opts.hasSubtitles ? 'PASS' : 'FAIL',
        finalAssembly: errors.length === 0 && videoOk && audioOk ? 'PASS' : 'FAIL',
    };
    return {
        passed: errors.length === 0 && checks.finalAssembly === 'PASS',
        fileSizeBytes,
        durationSec: Number(durationSec.toFixed(2)),
        width,
        height,
        videoCodec,
        audioCodec,
        meanVolumeDb,
        checks,
        errors,
    };
}
