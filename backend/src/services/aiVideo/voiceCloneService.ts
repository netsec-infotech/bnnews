import fs from 'fs';
import path from 'path';
import { prisma } from '../../config/prisma.js';
import { AiAnchorGender } from '@prisma/client';
import { logAuditAction } from '../auditService.js';
import { generateGujaratiVoice } from './ttsProviderService.js';

export interface CreateClonedVoiceInput {
  name: string;
  nameGu?: string;
  gender: 'FEMALE' | 'MALE';
  provider?: string;
  sampleUrl: string;
  sampleDurationSec?: number;
  consentConfirmed: boolean;
  consentNote: string;
  userId?: string;
  ipAddress?: string;
}

export async function listVoiceProfiles() {
  return prisma.aiVoiceProfile.findMany({
    where: { isActive: true },
    orderBy: [{ isCloned: 'asc' }, { createdAt: 'desc' }],
  });
}

export async function createClonedVoiceProfile(input: CreateClonedVoiceInput) {
  if (!input.consentConfirmed) {
    throw new Error(
      'વોઇસ ક્લોનિંગ માટે સંમતિ (Consent Confirmation) ફરજિયાત છે. માત્ર તમારા પોતાના અવાજ અથવા લેખિત પરવાનગી ધરાવતા અવાજનો જ ઉપયોગ કરો.'
    );
  }
  if (!input.consentNote || input.consentNote.trim().length < 5) {
    throw new Error('કૃપા કરીને વોઇસ ક્લોનિંગ સંમતિની નોંધ (Consent Note) દાખલ કરો.');
  }

  const profile = await prisma.aiVoiceProfile.create({
    data: {
      name: input.name.trim(),
      nameGu: input.nameGu?.trim() || input.name.trim(),
      provider: input.provider || 'VOICEBOX',
      gender: input.gender as AiAnchorGender,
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

  await logAuditAction({
    userId: input.userId,
    action: 'VOICE_CLONE_PROFILE_CREATED',
    targetType: 'AI_VOICE_PROFILE',
    targetId: profile.id,
    details: { name: profile.name, consentConfirmed: true, sampleUrl: profile.sampleUrl },
    ipAddress: input.ipAddress,
  });

  return profile;
}

export async function deleteVoiceProfile(id: string, userId?: string, ipAddress?: string) {
  const existing = await prisma.aiVoiceProfile.findUnique({ where: { id } });
  if (!existing) throw new Error('વોઇસ પ્રોફાઇલ મળી નથી');
  if (!existing.isCloned) {
    throw new Error('ડિફોલ્ટ એન્કર વોઇસ પ્રોફાઇલ ડિલીટ કરી શકાતી નથી');
  }

  if (existing.sampleUrl?.startsWith('/uploads/')) {
    const abs = path.join(process.cwd(), existing.sampleUrl.replace(/^\//, ''));
    if (fs.existsSync(abs)) {
      fs.unlinkSync(abs);
    }
  }

  await prisma.aiVoiceProfile.delete({ where: { id } });

  await logAuditAction({
    userId,
    action: 'VOICE_CLONE_PROFILE_DELETED',
    targetType: 'AI_VOICE_PROFILE',
    targetId: id,
    ipAddress,
  });
}

export async function testVoiceProfile(id: string, sampleText: string) {
  const profile = await prisma.aiVoiceProfile.findUnique({ where: { id } });
  if (!profile) throw new Error('વોઇસ પ્રોફાઇલ મળી નથી');

  return generateGujaratiVoice({
    text: sampleText || 'નમસ્કાર, આપ જોઈ રહ્યા છો BN News Gujarati.',
    gender: profile.gender,
    provider: profile.provider,
    voiceId: profile.providerVoiceId || profile.id,
    projectId: `test_${profile.id}`,
  });
}
