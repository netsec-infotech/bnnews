export type AiAnchorMode = 'ANAYA' | 'DHRUV' | 'CONVERSATION';
export type AiVideoFormat = 'YOUTUBE_16_9' | 'REELS_9_16' | 'SHORTS_9_16' | 'FACEBOOK_16_9' | 'FACEBOOK_9_16';
export type AiVideoJobStatus =
  | 'DRAFT'
  | 'SCRIPT_GENERATED'
  | 'AUDIO_GENERATED'
  | 'VIDEO_PROCESSING'
  | 'RENDERING'
  | 'READY_FOR_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'FAILED'
  | 'CANCELLED';

export interface AiAnchor {
  id: string;
  slug: string;
  name: string;
  nameGu: string;
  gender: 'FEMALE' | 'MALE';
  roleTitle: string;
  language: string;
  avatarUrl: string;
  voiceCharacteristics: string;
  visualIdentity: string;
  defaultTtsProvider: string;
  defaultSpeed: number;
  defaultPitch: number;
}

export interface AiVoiceProfile {
  id: string;
  name: string;
  nameGu?: string;
  provider: string;
  gender: 'FEMALE' | 'MALE';
  language: string;
  sampleUrl?: string;
  sampleDurationSec?: number;
  isCloned: boolean;
  consentConfirmed: boolean;
  consentNote?: string;
  createdAt: string;
}

export interface SubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  startTime: string;
  endTime: string;
  text: string;
}

export interface AiVideoProject {
  id: string;
  newsId?: string | null;
  categoryId?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  sourcePublishedAt?: string | null;
  originalHeadline?: string | null;
  originalContent?: string | null;
  isSensitive: boolean;
  headlineGu: string;
  breakingHeadlineGu?: string | null;
  introGu?: string | null;
  scriptGu?: string | null;
  closingGu?: string | null;
  speakerSegments?: Array<{ speaker: string; speakerNameGu: string; text: string; role: string }>;
  scriptStyle: string;
  llmProvider?: string | null;
  anchorMode: AiAnchorMode;
  anchorId?: string | null;
  voiceProfileId?: string | null;
  voiceSpeed: number;
  voicePitch: number;
  voiceEmotion?: string | null;
  format: AiVideoFormat;
  targetDurationSec: number;
  subtitleStyle?: {
    fontFamily?: string;
    fontSize?: number;
    color?: string;
    highlightColor?: string;
    burnIn?: boolean;
  };
  audioUrl?: string | null;
  audioDurationSec?: number | null;
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  subtitleSrtUrl?: string | null;
  subtitlesJson?: SubtitleCue[];
  visualsJson?: Array<{ type: string; description: string; sourceType: string; url?: string; approved?: boolean }>;
  storyboardJson?: Array<{ id: string; type: string; title: string; durationSec: number; script?: string; caption?: string }>;
  timelineTracksJson?: {
    anchor?: Array<{ id: string; label: string; startSec: number; durationSec: number }>;
    video?: Array<{ id: string; label: string; startSec: number; durationSec: number }>;
    audio?: Array<{ id: string; label: string; startSec: number; durationSec: number }>;
    captions?: Array<{ id: string; label: string; startSec: number; durationSec: number }>;
    graphics?: Array<{ id: string; label: string; startSec: number; durationSec: number }>;
  };
  qcReportJson?: {
    passed: boolean;
    fileSizeBytes: number;
    durationSec: number;
    width: number;
    height: number;
    videoCodec: string;
    audioCodec: string;
    meanVolumeDb: number | null;
    checks: Record<string, 'PASS' | 'FAIL'>;
    errors: string[];
  };
  generationLogsJson?: Array<{ ts: string; step: string; status: string; detail: string }>;
  lipSyncProvider?: string | null;
  bgMusicEnabled?: boolean;
  socialCaption?: string | null;
  socialHashtags?: string | null;
  socialDescription?: string | null;
  status: AiVideoJobStatus;
  progress: number;
  errorMessage?: string | null;
  createdAt: string;
  anchor?: AiAnchor | null;
  voiceProfile?: AiVoiceProfile | null;
}

export interface AiVideoJob {
  id: string;
  projectId: string;
  step: string;
  status: AiVideoJobStatus;
  progress: number;
  attemptCount: number;
  errorLog?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  project?: {
    id: string;
    headlineGu: string;
    anchorMode: AiAnchorMode;
    format: AiVideoFormat;
    status: AiVideoJobStatus;
    progress: number;
  };
}
