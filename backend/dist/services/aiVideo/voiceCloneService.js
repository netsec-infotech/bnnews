"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.listVoiceProfiles = listVoiceProfiles;
exports.createClonedVoiceProfile = createClonedVoiceProfile;
exports.deleteVoiceProfile = deleteVoiceProfile;
exports.testVoiceProfile = testVoiceProfile;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const prisma_js_1 = require("../../config/prisma.js");
const auditService_js_1 = require("../auditService.js");
const ttsProviderService_js_1 = require("./ttsProviderService.js");
async function listVoiceProfiles() {
    return prisma_js_1.prisma.aiVoiceProfile.findMany({
        where: { isActive: true },
        orderBy: [{ isCloned: 'asc' }, { createdAt: 'desc' }],
    });
}
async function createClonedVoiceProfile(input) {
    if (!input.consentConfirmed) {
        throw new Error('વોઇસ ક્લોનિંગ માટે સંમતિ (Consent Confirmation) ફરજિયાત છે. માત્ર તમારા પોતાના અવાજ અથવા લેખિત પરવાનગી ધરાવતા અવાજનો જ ઉપયોગ કરો.');
    }
    if (!input.consentNote || input.consentNote.trim().length < 5) {
        throw new Error('કૃપા કરીને વોઇસ ક્લોનિંગ સંમતિની નોંધ (Consent Note) દાખલ કરો.');
    }
    const profile = await prisma_js_1.prisma.aiVoiceProfile.create({
        data: {
            name: input.name.trim(),
            nameGu: input.nameGu?.trim() || input.name.trim(),
            provider: input.provider || 'VOICEBOX',
            gender: input.gender,
            language: 'gu',
            sampleUrl: input.sampleUrl,
            sampleDurationSec: input.sampleDurationSec || 15,
            isCloned: true,
            consentConfirmed: true,
            consentNote: input.consentNote.trim(),
            consentRecordedBy: input.userId || null,
            consentAt: new Date(),
            isActive: true,
        },
    });
    await (0, auditService_js_1.logAuditAction)({
        userId: input.userId,
        action: 'VOICE_CLONE_PROFILE_CREATED',
        targetType: 'AI_VOICE_PROFILE',
        targetId: profile.id,
        details: { name: profile.name, consentConfirmed: true, sampleUrl: profile.sampleUrl },
        ipAddress: input.ipAddress,
    });
    return profile;
}
async function deleteVoiceProfile(id, userId, ipAddress) {
    const existing = await prisma_js_1.prisma.aiVoiceProfile.findUnique({ where: { id } });
    if (!existing)
        throw new Error('વોઇસ પ્રોફાઇલ મળી નથી');
    if (!existing.isCloned) {
        throw new Error('ડિફોલ્ટ એન્કર વોઇસ પ્રોફાઇલ ડિલીટ કરી શકાતી નથી');
    }
    if (existing.sampleUrl?.startsWith('/uploads/')) {
        const abs = path_1.default.join(process.cwd(), existing.sampleUrl.replace(/^\//, ''));
        if (fs_1.default.existsSync(abs)) {
            fs_1.default.unlinkSync(abs);
        }
    }
    await prisma_js_1.prisma.aiVoiceProfile.delete({ where: { id } });
    await (0, auditService_js_1.logAuditAction)({
        userId,
        action: 'VOICE_CLONE_PROFILE_DELETED',
        targetType: 'AI_VOICE_PROFILE',
        targetId: id,
        ipAddress,
    });
}
async function testVoiceProfile(id, sampleText) {
    const profile = await prisma_js_1.prisma.aiVoiceProfile.findUnique({ where: { id } });
    if (!profile)
        throw new Error('વોઇસ પ્રોફાઇલ મળી નથી');
    return (0, ttsProviderService_js_1.generateGujaratiVoice)({
        text: sampleText || 'નમસ્કાર, આપ જોઈ રહ્યા છો BN News Gujarati.',
        gender: profile.gender,
        provider: profile.provider,
        voiceId: profile.providerVoiceId || profile.id,
        projectId: `test_${profile.id}`,
    });
}
