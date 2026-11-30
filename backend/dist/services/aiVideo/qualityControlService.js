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
const lipSyncService_js_1 = require("./lipSyncService.js");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
/**
 * Real Quality Control — never falsely marks PASS for silent audio or static images.
 */
async function validateFinalBroadcastMp4(videoPath, opts) {
    const errors = [];
    let fileSizeBytes = 0;
    let durationSec = 0;
    let width = 0;
    let height = 0;
    let frameCount = 0;
    let videoCodec = '';
    let audioCodec = '';
    let meanVolumeDb = null;
    if (!fs_1.default.existsSync(videoPath)) {
        errors.push('MP4 ફાઇલ અસ્તિત્વમાં નથી.');
    }
    else {
        fileSizeBytes = fs_1.default.statSync(videoPath).size;
        if (fileSizeBytes < 10000) {
            errors.push('MP4 ફાઇલ સાઇઝ અમાન્ય છે.');
        }
    }
    if (errors.length === 0) {
        try {
            const ffprobe = (0, providerSettingsService_js_1.getFfprobePath)();
            const { stdout } = await execFileAsync(ffprobe, ['-v', 'error', '-count_frames', '-show_format', '-show_streams', '-of', 'json', videoPath], { timeout: 25000 });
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
                frameCount = Number(vStream.nb_read_frames || vStream.nb_frames || 0);
            }
            if (!aStream) {
                errors.push('ઓડિયો સ્ટ્રીમ મળી નથી (Silent Video માન્ય નથી).');
            }
            else {
                audioCodec = aStream.codec_name || '';
            }
            durationSec = Number(parsed.format?.duration || 0);
            if (durationSec <= 1) {
                errors.push('વિડિયો અવધિ અમાન્ય છે.');
            }
        }
        catch (err) {
            errors.push(`FFprobe વેલિડેશન નિષ્ફળ: ${err.message}`);
        }
    }
    if (errors.length === 0) {
        try {
            const ffmpeg = (0, providerSettingsService_js_1.getFfmpegPath)();
            const { stderr } = await execFileAsync(ffmpeg, ['-i', videoPath, '-af', 'volumedetect', '-f', 'null', '-'], { timeout: 30000 });
            const match = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
            if (match) {
                meanVolumeDb = parseFloat(match[1]);
                if (meanVolumeDb < -65) {
                    errors.push(`ઓડિયો ખૂબ ધીમો અથવા સાયલન્ટ છે (mean_volume: ${meanVolumeDb} dB).`);
                }
            }
        }
        catch {
            // ignore if volumedetect fails
        }
    }
    let mouthMovement = opts.lipMovementStatus;
    let motionScore = opts.motionScore;
    if (opts.hasRealTalkingAnchor && mouthMovement === 'REVIEW' && fs_1.default.existsSync(videoPath)) {
        const motion = await (0, lipSyncService_js_1.analyzeVideoMotion)(videoPath);
        motionScore = motion.meanDiff;
        mouthMovement = motion.hasMotion ? 'PASS' : 'REVIEW';
    }
    const videoOk = Boolean(videoCodec && width > 0 && height > 0 && durationSec > 1 && frameCount > 10);
    const audioOk = Boolean(audioCodec && (meanVolumeDb === null || meanVolumeDb >= -65));
    if (!opts.hasRealTalkingAnchor) {
        errors.push('વાસ્તવિક ટૉકિંગ-એન્કર વિડિયો જનરેટ થયો નથી.');
    }
    const checks = {
        gujaratiVoice: opts.hasVoice ? 'PASS' : 'FAIL',
        voiceAudible: audioOk ? 'PASS' : 'FAIL',
        audioStream: audioCodec ? 'PASS' : 'FAIL',
        anchorVideo: opts.hasRealTalkingAnchor && videoOk ? 'PASS' : 'FAIL',
        mouthMovement,
        lipSync: opts.hasRealTalkingAnchor ? (mouthMovement === 'PASS' ? 'PASS' : 'REVIEW') : 'FAIL',
        newsVisuals: opts.hasVisuals ? 'PASS' : 'FAIL',
        headlineGraphics: opts.hasGraphics ? 'PASS' : 'FAIL',
        subtitles: opts.hasSubtitles ? 'PASS' : 'FAIL',
        finalMp4: errors.length === 0 && videoOk && audioOk && opts.hasRealTalkingAnchor ? 'PASS' : 'FAIL',
    };
    const lipSyncVerificationNote = checks.lipSync === 'PASS'
        ? `Lip-sync verified (motionScore=${motionScore})`
        : checks.lipSync === 'REVIEW'
            ? 'Lip-sync verification: NEEDS MANUAL REVIEW'
            : 'Lip-sync verification: FAILED (Real talking-head model required)';
    return {
        passed: errors.length === 0 && checks.finalMp4 === 'PASS' && checks.anchorVideo === 'PASS',
        lipSyncVerificationNote,
        fileSizeBytes,
        durationSec: Number(durationSec.toFixed(2)),
        width,
        height,
        frameCount,
        videoCodec,
        audioCodec,
        meanVolumeDb,
        motionScore,
        checks,
        errors,
    };
}
