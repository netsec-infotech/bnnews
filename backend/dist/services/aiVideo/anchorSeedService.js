"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensurePermanentAnchorsAndVoices = ensurePermanentAnchorsAndVoices;
const prisma_js_1 = require("../../config/prisma.js");
const client_1 = require("@prisma/client");
/**
 * Ensures the two permanent BN News Gujarati AI Anchors (Anaya & Dhruv)
 * and their default Gujarati voice profiles exist in the database.
 */
async function ensurePermanentAnchorsAndVoices() {
    const anaya = await prisma_js_1.prisma.aiAnchor.upsert({
        where: { slug: 'anaya' },
        update: {},
        create: {
            slug: 'anaya',
            name: 'Anaya',
            nameGu: 'અનાયા (Female AI Anchor)',
            gender: client_1.AiAnchorGender.FEMALE,
            roleTitle: 'મુખ્ય સમાચાર એન્કર — BN News Gujarati',
            language: 'gu',
            avatarUrl: '/uploads/anchors/anaya.jpg',
            voiceCharacteristics: 'Female, clear Gujarati pronunciation, natural speaking pace, warm but authoritative, neutral Gujarati accent for serious, breaking, political, business, and local news.',
            visualIdentity: 'Professional Indian female news presenter in tailored navy blazer, BN News digital newsroom studio backdrop, consistent facial identity.',
            defaultTtsProvider: 'INDIGF5',
            defaultSpeed: 1.0,
            defaultPitch: 1.0,
            isDefault: true,
            isActive: true,
        },
    });
    const dhruv = await prisma_js_1.prisma.aiAnchor.upsert({
        where: { slug: 'dhruv' },
        update: {},
        create: {
            slug: 'dhruv',
            name: 'Dhruv',
            nameGu: 'ધ્રુવ (Male AI Anchor)',
            gender: client_1.AiAnchorGender.MALE,
            roleTitle: 'સિનિયર બુલેટિન એન્કર — BN News Gujarati',
            language: 'gu',
            avatarUrl: '/uploads/anchors/dhruv.jpg',
            voiceCharacteristics: 'Male, deep and clear voice, neutral Gujarati accent, authoritative, calm, professional, natural speaking pace for breaking news and detailed reports.',
            visualIdentity: 'Professional Indian male news presenter in tailored dark navy suit and burgundy tie, BN News digital newsroom studio backdrop, consistent facial identity.',
            defaultTtsProvider: 'INDIGF5',
            defaultSpeed: 1.0,
            defaultPitch: 1.0,
            isDefault: true,
            isActive: true,
        },
    });
    const existingVoices = await prisma_js_1.prisma.aiVoiceProfile.count({ where: { isCloned: false } });
    if (existingVoices === 0) {
        await prisma_js_1.prisma.aiVoiceProfile.createMany({
            data: [
                {
                    name: 'Anaya — Gujarati Broadcast (Female)',
                    nameGu: 'અનાયા — ગુજરાતી ન્યૂઝ અવાજ',
                    provider: 'INDIGF5',
                    providerVoiceId: 'anaya_gu_broadcast',
                    gender: client_1.AiAnchorGender.FEMALE,
                    language: 'gu',
                    isCloned: false,
                    consentConfirmed: true,
                    consentNote: 'Permanent built-in BN News studio anchor voice profile',
                    isActive: true,
                },
                {
                    name: 'Dhruv — Gujarati Broadcast (Male)',
                    nameGu: 'ધ્રુવ — ગુજરાતી ન્યૂઝ અવાજ',
                    provider: 'INDIGF5',
                    providerVoiceId: 'dhruv_gu_broadcast',
                    gender: client_1.AiAnchorGender.MALE,
                    language: 'gu',
                    isCloned: false,
                    consentConfirmed: true,
                    consentNote: 'Permanent built-in BN News studio anchor voice profile',
                    isActive: true,
                },
            ],
        });
    }
    return { anaya, dhruv };
}
