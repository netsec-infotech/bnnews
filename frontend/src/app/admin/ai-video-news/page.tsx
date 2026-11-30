'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Video,
  Sparkles,
  FileText,
  Users,
  Mic,
  FolderOpen,
  Cpu,
  Settings,
  Play,
  Download,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Trash2,
  Send,
  Upload,
  Search,
  Clock,
  XCircle,
  Volume2,
  ShieldAlert,
  ChevronRight,
  ChevronLeft,
  Radio,
} from 'lucide-react';
import api from '../../../lib/api';
import { getMediaUrl } from '../../../lib/media';
import StudioPreviewPlayer from '../../../components/admin/aiVideo/StudioPreviewPlayer';
import TimelineEditor from '../../../components/admin/aiVideo/TimelineEditor';
import {
  AiAnchor,
  AiAnchorMode,
  AiVideoFormat,
  AiVideoJob,
  AiVideoProject,
  AiVoiceProfile,
} from '../../../components/admin/aiVideo/types';

type StudioTab =
  | 'dashboard'
  | 'create'
  | 'scripts'
  | 'anchors'
  | 'voices'
  | 'library'
  | 'queue'
  | 'settings';

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'bg-gray-100 text-gray-700' },
  SCRIPT_GENERATED: { label: 'Script Generated', cls: 'bg-blue-100 text-blue-800' },
  AUDIO_GENERATED: { label: 'Audio Generated', cls: 'bg-indigo-100 text-indigo-800' },
  VIDEO_PROCESSING: { label: 'Video Processing', cls: 'bg-amber-100 text-amber-800' },
  RENDERING: { label: 'Rendering', cls: 'bg-purple-100 text-purple-800' },
  READY_FOR_REVIEW: { label: 'Ready for Review', cls: 'bg-cyan-100 text-cyan-800' },
  APPROVED: { label: 'Approved', cls: 'bg-emerald-100 text-emerald-800' },
  PUBLISHED: { label: 'Published', cls: 'bg-green-100 text-green-800' },
  FAILED: { label: 'Failed', cls: 'bg-red-100 text-red-800' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-gray-200 text-gray-600' },
};

const SCRIPT_STYLES = [
  'Breaking News',
  'Regular News',
  'Detailed Report',
  'Explainer',
  'Interview',
  'Business News',
  'Sports News',
  'Political News',
  'Local News',
  'Technology News',
];

export default function AiVideoNewsStudioPage() {
  const [activeTab, setActiveTab] = useState<StudioTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Dashboard state
  const [kpi, setKpi] = useState({
    totalVideos: 0,
    pendingReview: 0,
    publishedVideos: 0,
    failedJobs: 0,
    totalDurationSec: 0,
    todayVideos: 0,
  });
  const [activityChart, setActivityChart] = useState<Array<{ date: string; count: number }>>([]);
  const [projects, setProjects] = useState<AiVideoProject[]>([]);
  const [anchors, setAnchors] = useState<AiAnchor[]>([]);
  const [voices, setVoices] = useState<AiVoiceProfile[]>([]);
  const [jobs, setJobs] = useState<AiVideoJob[]>([]);

  // Create Video Wizard State
  const [wizardStep, setWizardStep] = useState(1);
  const [newsSearch, setNewsSearch] = useState('');
  const [newsSourceType, setNewsSourceType] = useState('ALL');
  const [newsList, setNewsList] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedNews, setSelectedNews] = useState<any | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualHeadline, setManualHeadline] = useState('');
  const [manualContent, setManualContent] = useState('');
  const [manualCategoryId, setManualCategoryId] = useState('');

  // Generation settings
  const [anchorMode, setAnchorMode] = useState<AiAnchorMode>('ANAYA');
  const [videoFormat, setVideoFormat] = useState<AiVideoFormat>('YOUTUBE_16_9');
  const [targetDuration, setTargetDuration] = useState(60);
  const [scriptStyle, setScriptStyle] = useState('Regular News');
  const [selectedVoiceId, setSelectedVoiceId] = useState('');
  const [voiceSpeed, setVoiceSpeed] = useState(1.0);
  const [voicePitch, setVoicePitch] = useState(1.0);
  const [generatingScript, setGeneratingScript] = useState(false);
  const [generatingAudio, setGeneratingAudio] = useState(false);
  const [renderingVideo, setRenderingVideo] = useState(false);
  const [activeProject, setActiveProject] = useState<AiVideoProject | null>(null);

  // Voice Cloning Form & Mic Recorder
  const [cloneName, setCloneName] = useState('');
  const [cloneGender, setCloneGender] = useState<'FEMALE' | 'MALE'>('FEMALE');
  const [cloneConsent, setCloneConsent] = useState(false);
  const [cloneConsentNote, setCloneConsentNote] = useState('');
  const [cloneFile, setCloneFile] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Library Filters
  const [filterStatus, setFilterStatus] = useState('');
  const [filterAnchor, setFilterAnchor] = useState('');
  const [filterFormat, setFilterFormat] = useState('');

  // Provider Settings & Health
  const [providerConfig, setProviderConfig] = useState<any>({});
  const [providerHealth, setProviderHealth] = useState<any>(null);
  const [savingProviders, setSavingProviders] = useState(false);
  const [googleValidation, setGoogleValidation] = useState<any>(null);
  const [googleDiagnostics, setGoogleDiagnostics] = useState<any>(null);
  const [testingGoogle, setTestingGoogle] = useState(false);
  const [testingGoogleVideo, setTestingGoogleVideo] = useState(false);
  const [voiceTestAudioUrl, setVoiceTestAudioUrl] = useState<string | null>(null);
  const [testingStandardVoice, setTestingStandardVoice] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [dashRes, anchorsRes, voicesRes, projRes, jobsRes] = await Promise.all([
        api.get('/ai-video-news/dashboard'),
        api.get('/ai-video-news/anchors'),
        api.get('/ai-video-news/voices'),
        api.get('/ai-video-news/videos'),
        api.get('/ai-video-news/jobs'),
      ]);
      if (dashRes.data?.success) {
        setKpi(dashRes.data.data.kpi);
        setActivityChart(dashRes.data.data.activityChart || []);
      }
      if (anchorsRes.data?.success) setAnchors(anchorsRes.data.data || []);
      if (voicesRes.data?.success) setVoices(voicesRes.data.data || []);
      if (projRes.data?.success) setProjects(projRes.data.data || []);
      if (jobsRes.data?.success) setJobs(jobsRes.data.data || []);
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'સ્ટુડિયો ડેટા લોડ કરવામાં ભૂલ આવી');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadNewsSources = useCallback(async () => {
    try {
      const res = await api.get('/ai-video-news/news-sources', {
        params: { search: newsSearch, sourceType: newsSourceType },
      });
      if (res.data?.success) {
        setNewsList(res.data.data.articles || []);
        setCategories(res.data.data.categories || []);
      }
    } catch {
      // handled gracefully
    }
  }, [newsSearch, newsSourceType]);

  const loadProviders = useCallback(async () => {
    try {
      const [cfgRes, healthRes] = await Promise.all([
        api.get('/ai-video-news/providers'),
        api.get('/ai-video-news/providers/health'),
      ]);
      if (cfgRes.data?.success) setProviderConfig(cfgRes.data.data);
      if (healthRes.data?.success) setProviderHealth(healthRes.data.data);
    } catch {
      // non-admin roles may not access provider secrets
    }
  }, []);

  useEffect(() => {
    loadAll();
    loadNewsSources();
    loadProviders();
  }, [loadAll, loadNewsSources, loadProviders]);

  // Poll queue while jobs are processing
  useEffect(() => {
    const hasRunning = jobs.some((j) => j.status === 'VIDEO_PROCESSING' || j.status === 'RENDERING');
    if (!hasRunning) return;
    const t = setInterval(loadAll, 4000);
    return () => clearInterval(t);
  }, [jobs, loadAll]);

  const handleGenerateScript = async () => {
    setErrorBanner(null);
    setSuccessBanner(null);
    const headline = manualMode ? manualHeadline : selectedNews?.titleGu || selectedNews?.title;
    const content = manualMode
      ? manualContent
      : selectedNews?.content || selectedNews?.descriptionGu || selectedNews?.description;

    if (!headline || !content) {
      setErrorBanner('કૃપા કરીને સમાચાર પસંદ કરો અથવા શીર્ષક અને વિગત દાખલ કરો.');
      return;
    }

    setGeneratingScript(true);
    try {
      const res = await api.post('/ai-video-news/generate-script', {
        newsId: manualMode ? null : selectedNews?.id,
        categoryId: manualMode ? manualCategoryId || null : selectedNews?.categoryId,
        headline,
        content,
        sourceName: manualMode ? 'Editor Manual Entry' : selectedNews?.source?.attributionName || selectedNews?.source?.name || 'BN News',
        sourceUrl: manualMode ? null : selectedNews?.sourceUrl,
        sourcePublishedAt: manualMode ? null : selectedNews?.publishedAt,
        anchorMode,
        format: videoFormat,
        targetDurationSec: targetDuration,
        scriptStyle,
      });
      if (res.data?.success) {
        setActiveProject(res.data.data);
        setWizardStep(2);
        setSuccessBanner(`ગુજરાતી સ્ક્રિપ્ટ તૈયાર છે (${res.data.data.llmProvider || 'AI Writer'}).`);
        loadAll();
      }
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'સ્ક્રિપ્ટ જનરેટ કરવામાં ભૂલ આવી');
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleSaveProjectEdits = async (patch?: Partial<AiVideoProject>) => {
    if (!activeProject) return;
    try {
      const res = await api.put(`/ai-video-news/videos/${activeProject.id}`, {
        headlineGu: activeProject.headlineGu,
        breakingHeadlineGu: activeProject.breakingHeadlineGu,
        introGu: activeProject.introGu,
        scriptGu: activeProject.scriptGu,
        closingGu: activeProject.closingGu,
        anchorMode,
        format: videoFormat,
        targetDurationSec: targetDuration,
        voiceProfileId: selectedVoiceId || activeProject.voiceProfileId,
        voiceSpeed,
        voicePitch,
        subtitlesJson: activeProject.subtitlesJson,
        subtitleStyle: activeProject.subtitleStyle,
        visualsJson: activeProject.visualsJson,
        socialCaption: activeProject.socialCaption,
        socialHashtags: activeProject.socialHashtags,
        ...patch,
      });
      if (res.data?.success) {
        setActiveProject(res.data.data);
        setSuccessBanner('ફેરફારો સુરક્ષિત રીતે સેવ થઈ ગયા.');
        loadAll();
      }
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'સેવ કરવામાં ભૂલ આવી');
    }
  };

  const handleGenerateAudio = async () => {
    if (!activeProject) return;
    setGeneratingAudio(true);
    setErrorBanner(null);
    try {
      await handleSaveProjectEdits();
      const res = await api.post('/ai-video-news/generate-audio', {
        projectId: activeProject.id,
        voiceProfileId: selectedVoiceId || undefined,
        speed: voiceSpeed,
        pitch: voicePitch,
      });
      if (res.data?.success) {
        setActiveProject(res.data.data);
        setSuccessBanner(res.data.message);
        loadAll();
      }
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'TTS ઓડિયો જનરેશન ઉપલબ્ધ નથી — તમે નીચે મેન્યુઅલ MP3/WAV અપલોડ કરી શકો છો.');
    } finally {
      setGeneratingAudio(false);
    }
  };

  const handleUploadProjectMedia = async (file: File, kind: 'audio' | 'video') => {
    if (!activeProject) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    try {
      const res = await api.post(`/ai-video-news/videos/${activeProject.id}/upload-media`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        setActiveProject(res.data.data);
        setSuccessBanner(res.data.message);
        loadAll();
      }
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'ફાઇલ અપલોડ નિષ્ફળ');
    }
  };

  const handleRenderVideo = async () => {
    if (!activeProject) return;
    setRenderingVideo(true);
    setErrorBanner(null);
    try {
      await handleSaveProjectEdits();
      const res = await api.post('/ai-video-news/generate-video', {
        projectId: activeProject.id,
        step: activeProject.audioUrl ? 'VIDEO_RENDER' : 'FULL_PIPELINE',
      });
      if (res.data?.success) {
        setSuccessBanner('સંપૂર્ણ AI વિડિયો (Intro + Gujarati Voice + Lip-Sync + News Footage + Subtitles + QC) રેન્ડરિંગ શરૂ થઈ ગયું છે!');
        loadAll();
      }
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'વિડિયો રેન્ડર શરૂ કરવામાં ભૂલ');
    } finally {
      setRenderingVideo(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      const res = await api.post(`/ai-video-news/videos/${id}/approve`);
      if (res.data?.success) {
        if (activeProject?.id === id) setActiveProject(res.data.data);
        setSuccessBanner('વિડિયો સંપાદકીય રીતે મંજૂર થયો!');
        loadAll();
      }
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'મંજૂર કરવામાં ભૂલ');
    }
  };

  const handlePublish = async (id: string) => {
    try {
      const res = await api.post(`/ai-video-news/videos/${id}/publish`);
      if (res.data?.success) {
        if (activeProject?.id === id) setActiveProject(res.data.data);
        setSuccessBanner('AI વિડિયો BN News પોર્ટલ પર પ્રકાશિત થયો!');
        loadAll();
      }
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'પ્રકાશિત કરવામાં ભૂલ');
    }
  };

  const toggleMicRecording = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'audio/webm' });
        setCloneFile(new File([blob], `voice_sample_${Date.now()}.webm`, { type: 'audio/webm' }));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch {
      setErrorBanner('માઇક્રોફોન પરવાનગી ઉપલબ્ધ નથી.');
    }
  };

  const handleCreateClonedVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    if (!cloneFile) {
      setErrorBanner('કૃપા કરીને 10-30 સેકન્ડનું ઓડિયો સેમ્પલ અપલોડ અથવા રેકોર્ડ કરો.');
      return;
    }
    if (!cloneConsent) {
      setErrorBanner('વોઇસ ક્લોનિંગ માટે સંમતિ (Consent Confirmation) ફરજિયાત છે.');
      return;
    }
    const fd = new FormData();
    fd.append('sample', cloneFile);
    fd.append('name', cloneName);
    fd.append('gender', cloneGender);
    fd.append('consentConfirmed', String(cloneConsent));
    fd.append('consentNote', cloneConsentNote);

    try {
      const res = await api.post('/ai-video-news/voices/clone', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        setSuccessBanner('વોઇસ ક્લોન પ્રોફાઇલ સુરક્ષિત રીતે ઉમેરાઈ ગઈ!');
        setCloneName('');
        setCloneConsent(false);
        setCloneConsentNote('');
        setCloneFile(null);
        loadAll();
      }
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'વોઇસ ક્લોન કરવામાં ભૂલ');
    }
  };

  const filteredLibrary = projects.filter((p) => {
    if (filterStatus && p.status !== filterStatus) return false;
    if (filterAnchor && p.anchorMode !== filterAnchor) return false;
    if (filterFormat && p.format !== filterFormat) return false;
    return true;
  });

  const tabs: Array<{ id: StudioTab; label: string; icon: any }> = [
    { id: 'dashboard', label: 'ડેશબોર્ડ', icon: Video },
    { id: 'create', label: 'નવો વિડિયો બનાવો', icon: Sparkles },
    { id: 'scripts', label: 'ન્યૂઝ સ્ક્રિપ્ટ્સ', icon: FileText },
    { id: 'anchors', label: 'AI એન્કર્સ', icon: Users },
    { id: 'voices', label: 'વોઇસ સ્ટુડિયો', icon: Mic },
    { id: 'library', label: 'વિડિયો લાયબ્રેરી', icon: FolderOpen },
    { id: 'queue', label: 'પ્રોસેસિંગ કતાર', icon: Cpu },
    { id: 'settings', label: 'પ્રોવાઇડર સેટિંગ્સ', icon: Settings },
  ];

  return (
    <div className="space-y-5 font-gujarati">
      {/* Studio Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ED1C2E] text-white text-[11px] font-bold">
              <Radio className="w-3 h-3" /> STUDIO
            </span>
            <h1 className="text-xl font-bold text-[#171F50]">AI વિડીયો ન્યૂઝ સ્ટુડિયો (AI Video News Studio)</h1>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            અનાયા (Anaya) અને ધ્રુવ (Dhruv) AI ન્યૂઝ એન્કર્સ સાથે આપોઆપ ગુજરાતી ટીવી બુલેટિન અને રીલ્સ નિર્માણ
          </p>
        </div>
        <button
          onClick={() => {
            setActiveTab('create');
            setWizardStep(1);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ED1C2E] hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-xs"
        >
          <Sparkles className="w-4 h-4" />
          <span>નવો AI ન્યૂઝ વિડિયો બનાવો</span>
        </button>
      </div>

      {/* Studio Navigation Tabs */}
      <div className="bg-white border border-gray-200 rounded-xl p-1.5 flex flex-wrap gap-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                active ? 'bg-[#171F50] text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#ED1C2E]' : ''}`} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Alerts */}
      {errorBanner && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ED1C2E] shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button onClick={() => setErrorBanner(null)} className="font-bold">✕</button>
        </div>
      )}
      {successBanner && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button onClick={() => setSuccessBanner(null)} className="font-bold">✕</button>
        </div>
      )}

      {/* ==================== TAB 1: DASHBOARD ==================== */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'કુલ વિડિયો', val: kpi.totalVideos, cls: 'border-l-4 border-l-[#202A72]' },
              { label: 'સમીક્ષા બાકી', val: kpi.pendingReview, cls: 'border-l-4 border-l-cyan-600' },
              { label: 'પ્રકાશિત વિડિયો', val: kpi.publishedVideos, cls: 'border-l-4 border-l-emerald-600' },
              { label: 'નિષ્ફળ જોબ્સ', val: kpi.failedJobs, cls: 'border-l-4 border-l-[#ED1C2E]' },
              { label: 'કુલ અવધિ (મિનિટ)', val: `${Math.round(kpi.totalDurationSec / 60)}m`, cls: 'border-l-4 border-l-amber-500' },
              { label: 'આજના વિડિયો', val: kpi.todayVideos, cls: 'border-l-4 border-l-indigo-600' },
            ].map((item) => (
              <div key={item.label} className={`bg-white border border-gray-200 rounded-lg p-3.5 ${item.cls}`}>
                <p className="text-[11px] text-gray-500 font-semibold">{item.label}</p>
                <p className="text-2xl font-bold text-[#171F50] mt-1">{item.val}</p>
              </div>
            ))}
          </div>

          {/* Activity Chart */}
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <h2 className="text-sm font-bold text-[#171F50] mb-3">છેલ્લા ૭ દિવસની પ્રોડક્શન પ્રવૃત્તિ</h2>
            <div className="flex items-end gap-3 h-28 pt-2">
              {activityChart.map((d) => {
                const max = Math.max(1, ...activityChart.map((x) => x.count));
                const hPct = Math.max(10, Math.round((d.count / max) * 100));
                return (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] font-bold text-[#171F50]">{d.count}</span>
                    <div className="w-full bg-gray-100 rounded-t h-16 flex items-end overflow-hidden">
                      <div className="w-full bg-[#202A72] rounded-t" style={{ height: `${hPct}%` }} />
                    </div>
                    <span className="text-[10px] text-gray-500">{d.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Latest Generated Videos */}
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#171F50]">તાજેતરના AI વિડિયો પ્રોજેક્ટ્સ</h2>
              <button onClick={loadAll} className="text-xs font-bold text-[#202A72] inline-flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5" /> રિફ્રેશ
              </button>
            </div>
            {loading ? (
              <p className="text-xs text-gray-400 py-8 text-center">લોડ થઈ રહ્યું છે...</p>
            ) : projects.length === 0 ? (
              <div className="text-center py-10 text-xs text-gray-500 space-y-2">
                <p>હજી સુધી કોઈ AI ન્યૂઝ વિડિયો બનાવવામાં આવ્યો નથી.</p>
                <button
                  onClick={() => setActiveTab('create')}
                  className="px-4 py-2 bg-[#ED1C2E] text-white rounded-lg font-bold"
                >
                  પ્રથમ વિડિયો બનાવો
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.slice(0, 6).map((p) => {
                  const badge = STATUS_BADGES[p.status] || STATUS_BADGES.DRAFT;
                  return (
                    <div key={p.id} className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50/40 flex flex-col">
                      <div className="relative h-36 bg-[#171F50]">
                        <img
                          src={p.thumbnailUrl ? getMediaUrl(p.thumbnailUrl) : p.anchorMode === 'DHRUV' ? '/anchors/dhruv.jpg' : '/anchors/anaya.jpg'}
                          alt={p.headlineGu}
                          className="w-full h-full object-cover"
                        />
                        <span className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="text-xs font-bold text-gray-900 line-clamp-2">{p.headlineGu}</h3>
                          <p className="text-[11px] text-gray-500 mt-1">
                            એન્કર: {p.anchorMode} | {p.format} | {p.audioDurationSec || p.targetDurationSec}s
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">સ્ત્રોત: {p.sourceName || 'BN News'}</p>
                        </div>
                        <div className="space-y-1.5">
                          <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-[#ED1C2E] h-full" style={{ width: `${p.progress}%` }} />
                          </div>
                          <button
                            onClick={() => {
                              setActiveProject(p);
                              setAnchorMode(p.anchorMode);
                              setVideoFormat(p.format);
                              setTargetDuration(p.targetDurationSec);
                              setActiveTab('create');
                              setWizardStep(2);
                            }}
                            className="w-full py-1.5 bg-[#171F50] text-white rounded text-[11px] font-bold hover:bg-[#202A72]"
                          >
                            સ્ટુડિયોમાં ખોલો
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: CREATE VIDEO WIZARD ==================== */}
      {activeTab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            {/* Stepper */}
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3 text-[11px] font-bold">
              {[
                { n: 1, t: '૧. સમાચાર પસંદ કરો' },
                { n: 2, t: '૨. ગુજરાતી સ્ક્રિપ્ટ' },
                { n: 3, t: '૩. એન્કર અને સેટિંગ્સ' },
                { n: 4, t: '૪. અવાજ અને વિઝ્યુઅલ્સ' },
                { n: 5, t: '૫. સબટાઇટલ્સ અને રેન્ડર' },
              ].map((s) => (
                <button
                  key={s.n}
                  onClick={() => setWizardStep(s.n)}
                  className={`px-2.5 py-1 rounded ${
                    wizardStep === s.n ? 'bg-[#ED1C2E] text-white' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {s.t}
                </button>
              ))}
            </div>

            {/* Step 1: Select News */}
            {wizardStep === 1 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setManualMode(false)}
                      className={`px-3 py-1.5 rounded text-xs font-bold ${!manualMode ? 'bg-[#171F50] text-white' : 'bg-gray-100 text-gray-700'}`}
                    >
                      BN News / RSS ડેટાબેઝ
                    </button>
                    <button
                      onClick={() => setManualMode(true)}
                      className={`px-3 py-1.5 rounded text-xs font-bold ${manualMode ? 'bg-[#171F50] text-white' : 'bg-gray-100 text-gray-700'}`}
                    >
                      મેન્યુઅલ સમાચાર દાખલ કરો
                    </button>
                  </div>
                </div>

                {!manualMode ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                        <input
                          value={newsSearch}
                          onChange={(e) => setNewsSearch(e.target.value)}
                          placeholder="સમાચાર શોધો..."
                          className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-xs"
                        />
                      </div>
                      <select
                        value={newsSourceType}
                        onChange={(e) => setNewsSourceType(e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white"
                      >
                        <option value="ALL">તમામ સ્ત્રોતો</option>
                        <option value="PUBLISHED">પ્રકાશિત સમાચાર</option>
                        <option value="RSS_PENDING">RSS પેન્ડિંગ સમાચાર</option>
                        <option value="BREAKING">બ્રેકિંગ સમાચાર</option>
                      </select>
                      <button
                        onClick={loadNewsSources}
                        className="px-3 py-2 bg-[#202A72] text-white rounded-lg text-xs font-bold"
                      >
                        શોધો
                      </button>
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg">
                      {newsList.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => setSelectedNews(n)}
                          className={`w-full text-left p-3 hover:bg-blue-50/50 transition-colors ${
                            selectedNews?.id === n.id ? 'bg-red-50 border-l-4 border-l-[#ED1C2E]' : ''
                          }`}
                        >
                          <p className="text-xs font-bold text-gray-900">{n.titleGu || n.title}</p>
                          <p className="text-[11px] text-gray-500 mt-1">
                            {n.category?.nameGu || 'સમાચાર'} | સ્ત્રોત: {n.source?.attributionName || n.source?.name || 'BN News'} | {new Date(n.createdAt).toLocaleDateString('gu-IN')}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <input
                      value={manualHeadline}
                      onChange={(e) => setManualHeadline(e.target.value)}
                      placeholder="સમાચારની મુખ્ય હેડલાઇન..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-bold"
                    />
                    <select
                      value={manualCategoryId}
                      onChange={(e) => setManualCategoryId(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white"
                    >
                      <option value="">કેટેગરી પસંદ કરો</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.nameGu}</option>
                      ))}
                    </select>
                    <textarea
                      rows={5}
                      value={manualContent}
                      onChange={(e) => setManualContent(e.target.value)}
                      placeholder="સમાચારની સત્ય અને ચકાસાયેલી વિગત અહીં લખો..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                  <select
                    value={anchorMode}
                    onChange={(e) => setAnchorMode(e.target.value as AiAnchorMode)}
                    className="px-2.5 py-2 border border-gray-300 rounded-lg text-xs bg-white font-semibold"
                  >
                    <option value="ANAYA">અનાયા (Female)</option>
                    <option value="DHRUV">ધ્રુવ (Male)</option>
                    <option value="CONVERSATION">બંને (Conversation)</option>
                  </select>
                  <select
                    value={videoFormat}
                    onChange={(e) => setVideoFormat(e.target.value as AiVideoFormat)}
                    className="px-2.5 py-2 border border-gray-300 rounded-lg text-xs bg-white font-semibold"
                  >
                    <option value="YOUTUBE_16_9">YouTube (16:9)</option>
                    <option value="REELS_9_16">IG Reels (9:16)</option>
                    <option value="SHORTS_9_16">YT Shorts (9:16)</option>
                    <option value="FACEBOOK_16_9">Facebook (16:9)</option>
                    <option value="FACEBOOK_9_16">Facebook (9:16)</option>
                  </select>
                  <select
                    value={targetDuration}
                    onChange={(e) => setTargetDuration(Number(e.target.value))}
                    className="px-2.5 py-2 border border-gray-300 rounded-lg text-xs bg-white font-semibold"
                  >
                    <option value={30}>30 સેકન્ડ</option>
                    <option value={60}>60 સેકન્ડ</option>
                    <option value={90}>90 સેકન્ડ</option>
                    <option value={120}>2 મિનિટ</option>
                    <option value={180}>3 મિનિટ</option>
                  </select>
                  <select
                    value={scriptStyle}
                    onChange={(e) => setScriptStyle(e.target.value)}
                    className="px-2.5 py-2 border border-gray-300 rounded-lg text-xs bg-white font-semibold"
                  >
                    {SCRIPT_STYLES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={handleGenerateScript}
                  disabled={generatingScript}
                  className="w-full py-2.5 bg-[#ED1C2E] hover:bg-red-700 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{generatingScript ? 'ગુજરાતી બ્રોડકાસ્ટ સ્ક્રિપ્ટ બની રહી છે...' : 'AI ગુજરાતી સ્ક્રિપ્ટ જનરેટ કરો'}</span>
                </button>
              </div>
            )}

            {/* Step 2: Script Editor & Fact Check */}
            {wizardStep === 2 && activeProject && (
              <div className="space-y-3">
                <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 flex items-center gap-2 font-semibold">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>AI-generated content — editorial verification required. પ્રકાશિત કરતા પહેલા તથ્યોની ચકાસણી કરો.</span>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700">ગુજરાતી હેડલાઇન</label>
                  <input
                    value={activeProject.headlineGu}
                    onChange={(e) => setActiveProject({ ...activeProject, headlineGu: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700">બ્રેકિંગ ટિકર હેડલાઇન</label>
                  <input
                    value={activeProject.breakingHeadlineGu || ''}
                    onChange={(e) => setActiveProject({ ...activeProject, breakingHeadlineGu: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700">વિડિયો પ્રસ્તાવના (Intro)</label>
                  <textarea
                    rows={2}
                    value={activeProject.introGu || ''}
                    onChange={(e) => setActiveProject({ ...activeProject, introGu: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700">સંપૂર્ણ સમાચાર સ્ક્રિપ્ટ (Complete News Script)</label>
                  <textarea
                    rows={6}
                    value={activeProject.scriptGu || ''}
                    onChange={(e) => setActiveProject({ ...activeProject, scriptGu: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg text-xs leading-relaxed"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700">સમાપન (Closing)</label>
                  <textarea
                    rows={2}
                    value={activeProject.closingGu || ''}
                    onChange={(e) => setActiveProject({ ...activeProject, closingGu: e.target.value })}
                    className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  />
                </div>

                <div className="flex justify-between pt-2">
                  <button onClick={() => setWizardStep(1)} className="px-3 py-2 bg-gray-100 rounded-lg text-xs font-bold inline-flex items-center gap-1">
                    <ChevronLeft className="w-3.5 h-3.5" /> પાછળ
                  </button>
                  <button
                    onClick={async () => {
                      await handleSaveProjectEdits();
                      setWizardStep(3);
                    }}
                    className="px-4 py-2 bg-[#171F50] text-white rounded-lg text-xs font-bold inline-flex items-center gap-1"
                  >
                    <span>સેવ કરો અને આગળ વધો</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Anchor & Production Settings */}
            {wizardStep === 3 && activeProject && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#171F50]">AI એન્કર અને ફોર્મેટ પસંદ કરો</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { mode: 'ANAYA' as AiAnchorMode, title: 'અનાયા (Anaya)', sub: 'Female TV Anchor', img: '/anchors/anaya.jpg' },
                    { mode: 'DHRUV' as AiAnchorMode, title: 'ધ્રુવ (Dhruv)', sub: 'Male TV Anchor', img: '/anchors/dhruv.jpg' },
                    { mode: 'CONVERSATION' as AiAnchorMode, title: 'બંને એન્કર્સ', sub: 'Conversation Mode', img: '/anchors/anaya.jpg' },
                  ].map((item) => (
                    <button
                      key={item.mode}
                      type="button"
                      onClick={() => {
                        setAnchorMode(item.mode);
                        setActiveProject({ ...activeProject, anchorMode: item.mode });
                      }}
                      className={`border rounded-xl p-2.5 text-left transition-all ${
                        anchorMode === item.mode ? 'border-[#ED1C2E] bg-red-50/40 ring-2 ring-[#ED1C2E]/20' : 'border-gray-200'
                      }`}
                    >
                      <img src={item.img} alt={item.title} className="w-full h-24 object-cover rounded-lg mb-2" />
                      <p className="text-xs font-bold text-[#171F50]">{item.title}</p>
                      <p className="text-[11px] text-gray-500">{item.sub}</p>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-gray-700">વિડિયો ફોર્મેટ</label>
                    <select
                      value={videoFormat}
                      onChange={(e) => {
                        const f = e.target.value as AiVideoFormat;
                        setVideoFormat(f);
                        setActiveProject({ ...activeProject, format: f });
                      }}
                      className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white"
                    >
                      <option value="YOUTUBE_16_9">YouTube (1920x1080 — 16:9)</option>
                      <option value="REELS_9_16">Instagram Reels (1080x1920 — 9:16)</option>
                      <option value="SHORTS_9_16">YouTube Shorts (1080x1920 — 9:16)</option>
                      <option value="FACEBOOK_16_9">Facebook (1920x1080 — 16:9)</option>
                      <option value="FACEBOOK_9_16">Facebook Vertical (1080x1920 — 9:16)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700">વોઇસ પ્રોફાઇલ</label>
                    <select
                      value={selectedVoiceId}
                      onChange={(e) => setSelectedVoiceId(e.target.value)}
                      className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white"
                    >
                      <option value="">ડિફોલ્ટ એન્કર અવાજ</option>
                      {voices.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.nameGu || v.name} ({v.provider})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-gray-700">સ્પીડ ({voiceSpeed}x)</label>
                    <input
                      type="range"
                      min={0.7}
                      max={1.4}
                      step={0.05}
                      value={voiceSpeed}
                      onChange={(e) => setVoiceSpeed(Number(e.target.value))}
                      className="w-full mt-2 accent-[#ED1C2E]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700">પિચ ({voicePitch})</label>
                    <input
                      type="range"
                      min={0.8}
                      max={1.2}
                      step={0.05}
                      value={voicePitch}
                      onChange={(e) => setVoicePitch(Number(e.target.value))}
                      className="w-full mt-2 accent-[#202A72]"
                    />
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button onClick={() => setWizardStep(2)} className="px-3 py-2 bg-gray-100 rounded-lg text-xs font-bold">પાછળ</button>
                  <button
                    onClick={async () => {
                      await handleSaveProjectEdits();
                      setWizardStep(4);
                    }}
                    className="px-4 py-2 bg-[#171F50] text-white rounded-lg text-xs font-bold"
                  >
                    આગળ: અવાજ અને વિઝ્યુઅલ્સ
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Voice Generation / Upload & Visuals */}
            {wizardStep === 4 && activeProject && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#171F50]">ગુજરાતી અવાજ જનરેટ કરો અથવા ઓડિયો અપલોડ કરો</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleGenerateAudio}
                    disabled={generatingAudio}
                    className="px-4 py-2 bg-[#202A72] hover:bg-[#171F50] text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{generatingAudio ? 'અવાજ બની રહ્યો છે...' : 'AI ગુજરાતી અવાજ જનરેટ કરો'}</span>
                  </button>

                  <label className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>મેન્યુઅલ MP3/WAV અપલોડ કરો</span>
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadProjectMedia(f, 'audio');
                      }}
                    />
                  </label>
                </div>

                {activeProject.audioUrl && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
                    <p className="text-xs font-bold text-emerald-800">ઓડિયો તૈયાર છે:</p>
                    <audio controls src={getMediaUrl(activeProject.audioUrl)} className="w-full h-9" />
                  </div>
                )}

                <div className="border-t pt-3 space-y-2">
                  <h4 className="text-xs font-bold text-[#171F50]">સૂચવેલા સમાચાર વિઝ્યુઅલ્સ (News Visuals)</h4>
                  {(activeProject.visualsJson || []).map((v, idx) => (
                    <div key={idx} className="p-2.5 border border-gray-200 rounded-lg flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-[#202A72]">{v.type}</span>
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-gray-100 text-[10px]">{v.sourceType}</span>
                        <p className="text-gray-600 mt-0.5">{v.description}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between pt-2">
                  <button onClick={() => setWizardStep(3)} className="px-3 py-2 bg-gray-100 rounded-lg text-xs font-bold">પાછળ</button>
                  <button onClick={() => setWizardStep(5)} className="px-4 py-2 bg-[#171F50] text-white rounded-lg text-xs font-bold">
                    આગળ: સબટાઇટલ્સ અને રેન્ડર
                  </button>
                </div>
              </div>
            )}

            {/* Step 5: Subtitles, Render, Approve, Publish */}
            {wizardStep === 5 && activeProject && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#171F50]">ગુજરાતી સબટાઇટલ્સ અને વિડિયો રેન્ડરિંગ</h3>

                <div className="max-h-52 overflow-y-auto space-y-2 border border-gray-200 rounded-lg p-2.5">
                  {(activeProject.subtitlesJson || []).map((cue, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs">
                      <span className="font-mono text-[10px] text-gray-400 w-24 shrink-0">
                        {cue.startSec}s - {cue.endSec}s
                      </span>
                      <input
                        value={cue.text}
                        onChange={(e) => {
                          const copy = [...(activeProject.subtitlesJson || [])];
                          copy[idx] = { ...copy[idx], text: e.target.value };
                          setActiveProject({ ...activeProject, subtitlesJson: copy });
                        }}
                        className="flex-1 px-2 py-1 border border-gray-200 rounded text-xs"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleRenderVideo}
                    disabled={renderingVideo}
                    className="px-4 py-2 bg-[#ED1C2E] hover:bg-red-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Play className="w-4 h-4" />
                    <span>{renderingVideo ? 'રેન્ડર થઈ રહ્યું છે...' : 'ફાઇનલ MP4 વિડિયો રેન્ડર કરો'}</span>
                  </button>

                  <label className="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>મેન્યુઅલ MP4 અપલોડ</span>
                    <input
                      type="file"
                      accept="video/mp4,video/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadProjectMedia(f, 'video');
                      }}
                    />
                  </label>

                  <a
                    href={`${api.defaults.baseURL}/ai-video-news/videos/${activeProject.id}/download/srt`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>SRT ડાઉનલોડ</span>
                  </a>

                  <button
                    onClick={() => handleApprove(activeProject.id)}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>મંજૂર કરો (Approve)</span>
                  </button>

                  <button
                    onClick={() => handlePublish(activeProject.id)}
                    className="px-4 py-2 bg-[#202A72] hover:bg-[#171F50] text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>BN News પર પ્રકાશિત કરો</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Live Studio Preview & 12-Step QC Panel */}
          <div className="lg:col-span-5 space-y-4">
            {activeProject ? (
              <>
                <StudioPreviewPlayer project={activeProject} />

                {/* QC Verification Report */}
                {activeProject.qcReportJson && (
                  <div className={`border rounded-xl p-3.5 text-xs space-y-2 ${activeProject.qcReportJson.passed ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                    <div className="flex items-center justify-between font-bold">
                      <span className={activeProject.qcReportJson.passed ? 'text-emerald-800' : 'text-red-800'}>
                        {activeProject.qcReportJson.passed ? '✅ Quality Control: ALL PASS' : '❌ Quality Control: FAILED'}
                      </span>
                      <span className="font-mono text-[10px] text-gray-600">
                        {activeProject.qcReportJson.width}x{activeProject.qcReportJson.height} · {activeProject.qcReportJson.durationSec}s · {(activeProject.qcReportJson.fileSizeBytes / 1024 / 1024).toFixed(2)} MB
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                      {Object.entries(activeProject.qcReportJson.checks || {}).map(([k, v]) => (
                        <div key={k} className={`px-2 py-1 rounded font-bold ${v === 'PASS' ? 'bg-white text-emerald-700' : 'bg-white text-red-700'}`}>
                          {k}: {v}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5-Track Row-Based Timeline Editor */}
                <TimelineEditor
                  project={activeProject}
                  onChange={(updated) => setActiveProject(updated)}
                />
              </>
            ) : (
              <div className="bg-[#171F50] text-white rounded-xl p-6 text-center space-y-3">
                <img src="/anchors/anaya.jpg" alt="Anaya" className="w-full aspect-video object-cover rounded-lg opacity-90" />
                <p className="text-xs text-blue-200">
                  સમાચાર પસંદ કરીને સ્ક્રિપ્ટ જનરેટ કરો એટલે અહીં લાઇવ ન્યૂઝરૂમ સ્ટુડિયો પ્રિવ્યૂ અને 5-ટ્રેક ટાઇમલાઇન દેખાશે.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: NEWS SCRIPTS ==================== */}
      {activeTab === 'scripts' && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#171F50]">તૈયાર ગુજરાતી ન્યૂઝ સ્ક્રિપ્ટ્સ</h2>
          <div className="divide-y divide-gray-100">
            {projects.map((p) => (
              <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-gray-900">{p.headlineGu}</p>
                  <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">{p.scriptGu}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {p.scriptStyle} | LLM: {p.llmProvider || 'FACTUAL'} | એન્કર: {p.anchorMode}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setActiveProject(p);
                    setActiveTab('create');
                    setWizardStep(2);
                  }}
                  className="px-3 py-1.5 bg-[#171F50] text-white rounded-lg text-xs font-bold shrink-0"
                >
                  સ્ક્રિપ્ટ સંપાદિત કરો
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: AI ANCHORS ==================== */}
      {activeTab === 'anchors' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {anchors.map((a) => (
            <div key={a.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs">
              <img
                src={a.slug === 'dhruv' ? '/anchors/dhruv.jpg' : '/anchors/anaya.jpg'}
                alt={a.name}
                className="w-full h-56 object-cover"
              />
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#171F50]">{a.nameGu}</h3>
                  <span className="px-2 py-0.5 rounded bg-red-50 text-[#ED1C2E] text-[10px] font-bold">
                    {a.gender} • PERMANENT
                  </span>
                </div>
                <p className="text-xs font-semibold text-gray-600">{a.roleTitle}</p>
                <p className="text-xs text-gray-600"><strong>Voice:</strong> {a.voiceCharacteristics}</p>
                <p className="text-xs text-gray-600"><strong>Visual Identity:</strong> {a.visualIdentity}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== TAB 5: VOICE STUDIO ==================== */}
      {activeTab === 'voices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreateClonedVoice} className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#171F50]">વોઇસ ક્લોનિંગ મોડ્યુલ (Voice Cloning)</h2>
            <input
              required
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              placeholder="વોઇસ પ્રોફાઇલનું નામ (દા.ત. મારો ગુજરાતી અવાજ)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
            />
            <select
              value={cloneGender}
              onChange={(e) => setCloneGender(e.target.value as 'FEMALE' | 'MALE')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white"
            >
              <option value="FEMALE">Female (મહિલા)</option>
              <option value="MALE">Male (પુરુષ)</option>
            </select>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleMicRecording}
                className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                  recording ? 'bg-[#ED1C2E] text-white animate-pulse' : 'bg-gray-100 text-gray-800'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{recording ? 'રેકોર્ડિંગ રોકો' : 'માઇકથી રેકોર્ડ કરો (10-30s)'}</span>
              </button>

              <label className="px-3 py-2 bg-gray-100 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>સેમ્પલ અપલોડ કરો</span>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => setCloneFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            {cloneFile && <p className="text-[11px] text-emerald-700 font-semibold">પસંદ કરેલ ફાઇલ: {cloneFile.name}</p>}

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
              <label className="flex items-start gap-2 text-xs text-amber-900 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={cloneConsent}
                  onChange={(e) => setCloneConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  હું ખાતરી આપું છું કે આ મારો પોતાનો અવાજ છે અથવા સ્પષ્ટ લેખિત પરવાનગી મેળવેલ છે. કોઈ સેલિબ્રિટી કે જાહેર વ્યક્તિનો અવાજ પરવાનગી વિના ક્લોન કરી શકાય નહીં.
                </span>
              </label>
              <input
                required
                value={cloneConsentNote}
                onChange={(e) => setCloneConsentNote(e.target.value)}
                placeholder="સંમતિ નોંધ (Consent Record, દા.ત. Self Voice / Authorized Presenter)"
                className="w-full px-2.5 py-1.5 border border-amber-300 rounded text-xs bg-white"
              />
            </div>

            <button type="submit" className="w-full py-2.5 bg-[#171F50] text-white rounded-lg text-xs font-bold">
              વોઇસ પ્રોફાઇલ બનાવો
            </button>

            <div className="border-t pt-3 space-y-2">
              <p className="text-xs font-bold text-[#171F50]">ગુજરાતી ન્યૂઝ એન્કર વોઇસ ટેસ્ટ</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={testingStandardVoice}
                  onClick={async () => {
                    setTestingStandardVoice(true);
                    try {
                      const r = await api.post('/ai-video-news/voices/test-standard', { gender: 'FEMALE' });
                      if (r.data?.audioUrl) setVoiceTestAudioUrl(r.data.audioUrl);
                      setSuccessBanner(r.data?.message || 'Anaya અવાજ ટેસ્ટ તૈયાર!');
                    } catch (err: any) {
                      setErrorBanner(err.response?.data?.message || 'વોઇસ ટેસ્ટ નિષ્ફળ');
                    } finally {
                      setTestingStandardVoice(false);
                    }
                  }}
                  className="px-3 py-1.5 bg-[#ED1C2E] text-white rounded text-xs font-bold disabled:opacity-50"
                >
                  Test Anaya (Female)
                </button>
                <button
                  type="button"
                  disabled={testingStandardVoice}
                  onClick={async () => {
                    setTestingStandardVoice(true);
                    try {
                      const r = await api.post('/ai-video-news/voices/test-standard', { gender: 'MALE' });
                      if (r.data?.audioUrl) setVoiceTestAudioUrl(r.data.audioUrl);
                      setSuccessBanner(r.data?.message || 'Dhruv અવાજ ટેસ્ટ તૈયાર!');
                    } catch (err: any) {
                      setErrorBanner(err.response?.data?.message || 'વોઇસ ટેસ્ટ નિષ્ફળ');
                    } finally {
                      setTestingStandardVoice(false);
                    }
                  }}
                  className="px-3 py-1.5 bg-[#202A72] text-white rounded text-xs font-bold disabled:opacity-50"
                >
                  Test Dhruv (Male)
                </button>
              </div>
              {voiceTestAudioUrl && (
                <audio controls src={getMediaUrl(voiceTestAudioUrl)} className="w-full h-8" />
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#171F50]">ઉપલબ્ધ વોઇસ પ્રોફાઇલ્સ</h2>
            <div className="divide-y divide-gray-100">
              {voices.map((v) => (
                <div key={v.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-gray-900">{v.nameGu || v.name}</p>
                    <p className="text-[11px] text-gray-500">
                      Provider: {v.provider} | {v.gender} | {v.isCloned ? 'Cloned (Consent Verified)' : 'Built-in Studio Anchor'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {v.sampleUrl && (
                      <audio controls src={getMediaUrl(v.sampleUrl)} className="h-7 w-36" />
                    )}
                    {v.isCloned && (
                      <button
                        onClick={async () => {
                          await api.delete(`/ai-video-news/voices/${v.id}`);
                          loadAll();
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 6: VIDEO LIBRARY ==================== */}
      {activeTab === 'library' && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-3 py-1.5 border rounded-lg text-xs bg-white">
              <option value="">તમામ સ્ટેટસ</option>
              {Object.keys(STATUS_BADGES).map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <select value={filterAnchor} onChange={(e) => setFilterAnchor(e.target.value)} className="px-3 py-1.5 border rounded-lg text-xs bg-white">
              <option value="">તમામ એન્કર્સ</option>
              <option value="ANAYA">Anaya</option>
              <option value="DHRUV">Dhruv</option>
              <option value="CONVERSATION">Conversation</option>
            </select>
            <select value={filterFormat} onChange={(e) => setFilterFormat(e.target.value)} className="px-3 py-1.5 border rounded-lg text-xs bg-white">
              <option value="">તમામ ફોર્મેટ્સ</option>
              <option value="YOUTUBE_16_9">YouTube 16:9</option>
              <option value="REELS_9_16">Reels 9:16</option>
              <option value="SHORTS_9_16">Shorts 9:16</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredLibrary.map((p) => (
              <div key={p.id} className="border border-gray-200 rounded-xl p-3 space-y-2">
                <p className="text-xs font-bold text-gray-900 line-clamp-2">{p.headlineGu}</p>
                <p className="text-[11px] text-gray-500">{p.anchorMode} | {p.format} | {p.status}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    onClick={() => {
                      setActiveProject(p);
                      setActiveTab('create');
                      setWizardStep(5);
                    }}
                    className="px-2.5 py-1 bg-[#171F50] text-white rounded text-[11px] font-bold"
                  >
                    પ્રિવ્યૂ / એડિટ
                  </button>
                  {p.videoUrl && (
                    <a
                      href={getMediaUrl(p.videoUrl)}
                      download
                      className="px-2.5 py-1 bg-gray-100 rounded text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" /> MP4
                    </a>
                  )}
                  <button onClick={() => handleApprove(p.id)} className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[11px] font-bold">
                    Approve
                  </button>
                  <button onClick={() => handlePublish(p.id)} className="px-2.5 py-1 bg-[#ED1C2E] text-white rounded text-[11px] font-bold">
                    Publish
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 7: PROCESSING QUEUE ==================== */}
      {activeTab === 'queue' && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#171F50]">પ્રોસેસિંગ કતાર (Background Jobs)</h2>
            <button onClick={loadAll} className="text-xs font-bold text-[#202A72] inline-flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" /> રિફ્રેશ
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {jobs.map((j) => (
              <div key={j.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-gray-900">{j.project?.headlineGu || j.projectId}</p>
                  <p className="text-[11px] text-gray-500">
                    Step: {j.step} | Status: <strong>{j.status}</strong> ({j.progress}%)
                  </p>
                  {j.errorLog && <p className="text-[11px] text-red-600">{j.errorLog}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      await api.post(`/ai-video-news/jobs/${j.id}/retry`);
                      loadAll();
                    }}
                    className="px-2.5 py-1 bg-[#202A72] text-white rounded text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Retry
                  </button>
                  <button
                    onClick={async () => {
                      await api.post(`/ai-video-news/jobs/${j.id}/cancel`);
                      loadAll();
                    }}
                    className="px-2.5 py-1 bg-red-100 text-red-700 rounded text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <XCircle className="w-3 h-3" /> Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 8: PROVIDER SETTINGS ==================== */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#171F50]">Google AI Video Provider (Veo 3.1 / Vertex AI)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-3 bg-blue-50/50 border border-blue-200 rounded-lg">
              <div>
                <label className="font-bold text-gray-700">API Type</label>
                <select
                  value={providerConfig.googleApiType || 'GEMINI_API'}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setProviderConfig({
                      ...providerConfig,
                      googleApiType: nextType,
                      googleVideoModel: nextType === 'VERTEX_AI' ? 'veo-3.1-generate-001' : 'gemini-omni-1.2-flash',
                      googleFallbackModel: nextType === 'VERTEX_AI' ? 'veo-3.1-fast-generate-001' : 'gemini-omni-1.1-flash',
                    });
                  }}
                  className="w-full mt-1 px-3 py-2 border rounded-lg bg-white"
                >
                  <option value="GEMINI_API">Gemini API (API Key)</option>
                  <option value="VERTEX_AI">Google Cloud Vertex AI</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-gray-700">
                  Google API Key {providerConfig.hasGoogleVideoApiKey ? '(Saved Securely)' : ''}
                </label>
                <input
                  type="password"
                  placeholder={providerConfig.hasGoogleVideoApiKey ? '********' : 'Enter Google API Key (Encrypted)'}
                  onChange={(e) => setProviderConfig({ ...providerConfig, googleVideoApiKey: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">Video Model</label>
                <select
                  value={providerConfig.googleVideoModel || (providerConfig.googleApiType === 'VERTEX_AI' ? 'veo-3.1-generate-001' : 'gemini-omni-1.2-flash')}
                  onChange={(e) => setProviderConfig({ ...providerConfig, googleVideoModel: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg bg-white"
                >
                  {googleValidation?.availableModels?.length ? (
                    googleValidation.availableModels.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.id} • {m.apiMethod})
                      </option>
                    ))
                  ) : providerConfig.googleApiType === 'VERTEX_AI' ? (
                    <>
                      <option value="veo-3.1-generate-001">Veo 3.1 Standard (veo-3.1-generate-001)</option>
                      <option value="veo-3.1-fast-generate-001">Veo 3.1 Fast (veo-3.1-fast-generate-001)</option>
                      <option value="veo-3.1-lite-generate-001">Veo 3.1 Lite (veo-3.1-lite-generate-001)</option>
                    </>
                  ) : (
                    <>
                      <option value="gemini-omni-1.2-flash">Gemini Omni 1.2 Flash (gemini-omni-1.2-flash)</option>
                      <option value="gemini-omni-1.1-flash">Gemini Omni 1.1 Flash (gemini-omni-1.1-flash)</option>
                      <option value="gemini-omni-flash-preview">Gemini Omni Flash Preview (gemini-omni-flash-preview)</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="font-bold text-gray-700">Fallback Video Model</label>
                <select
                  value={providerConfig.googleFallbackModel || (providerConfig.googleApiType === 'VERTEX_AI' ? 'veo-3.1-fast-generate-001' : 'gemini-omni-1.1-flash')}
                  onChange={(e) => setProviderConfig({ ...providerConfig, googleFallbackModel: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg bg-white"
                >
                  {googleValidation?.availableModels?.length ? (
                    googleValidation.availableModels.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.id})
                      </option>
                    ))
                  ) : providerConfig.googleApiType === 'VERTEX_AI' ? (
                    <>
                      <option value="veo-3.1-fast-generate-001">Veo 3.1 Fast (veo-3.1-fast-generate-001)</option>
                      <option value="veo-3.1-lite-generate-001">Veo 3.1 Lite (veo-3.1-lite-generate-001)</option>
                    </>
                  ) : (
                    <>
                      <option value="gemini-omni-1.1-flash">Gemini Omni 1.1 Flash (gemini-omni-1.1-flash)</option>
                      <option value="gemini-omni-flash-preview">Gemini Omni Flash Preview (gemini-omni-flash-preview)</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="font-bold text-gray-700">Resolution & Duration</label>
                <div className="flex gap-2 mt-1">
                  <select
                    value={providerConfig.googleVideoResolution || '720p'}
                    onChange={(e) => setProviderConfig({ ...providerConfig, googleVideoResolution: e.target.value })}
                    className="flex-1 px-2 py-2 border rounded-lg bg-white"
                  >
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                  </select>
                  <select
                    value={providerConfig.googleVideoDuration || '6'}
                    onChange={(e) => setProviderConfig({ ...providerConfig, googleVideoDuration: e.target.value })}
                    className="flex-1 px-2 py-2 border rounded-lg bg-white"
                  >
                    <option value="4">4s</option>
                    <option value="6">6s</option>
                    <option value="8">8s</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-gray-700">Vertex Project ID & Region (Optional)</label>
                <div className="flex gap-2 mt-1">
                  <input
                    placeholder="Project ID"
                    value={providerConfig.googleProjectId || ''}
                    onChange={(e) => setProviderConfig({ ...providerConfig, googleProjectId: e.target.value })}
                    className="flex-1 px-2 py-2 border rounded-lg bg-white"
                  />
                  <input
                    placeholder="us-central1"
                    value={providerConfig.googleRegion || 'us-central1'}
                    onChange={(e) => setProviderConfig({ ...providerConfig, googleRegion: e.target.value })}
                    className="w-28 px-2 py-2 border rounded-lg bg-white"
                  />
                </div>
              </div>
            </div>

            <h2 className="text-sm font-bold text-[#171F50] pt-2">LLM, Voice & Lip-Sync Configuration</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-gray-700">LLM Writer Provider</label>
                <select
                  value={providerConfig.llmProvider || 'AUTO'}
                  onChange={(e) => setProviderConfig({ ...providerConfig, llmProvider: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg bg-white"
                >
                  <option value="AUTO">AUTO (Ollama → Gemini → Factual)</option>
                  <option value="OLLAMA">Local Ollama (Free)</option>
                  <option value="GEMINI">Google Gemini</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-gray-700">Ollama URL</label>
                <input
                  value={providerConfig.ollamaUrl || ''}
                  onChange={(e) => setProviderConfig({ ...providerConfig, ollamaUrl: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">Ollama Model</label>
                <input
                  value={providerConfig.ollamaModel || ''}
                  onChange={(e) => setProviderConfig({ ...providerConfig, ollamaModel: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">TTS Provider</label>
                <select
                  value={providerConfig.ttsProvider || 'EDGE_NEURAL_TTS'}
                  onChange={(e) => setProviderConfig({ ...providerConfig, ttsProvider: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg bg-white"
                >
                  <option value="EDGE_NEURAL_TTS">Free Gujarati Neural TTS (Anaya / Dhruv)</option>
                  <option value="INDIGF5">IndicF5 (Gujarati)</option>
                  <option value="MAYA2">Maya 2 Native</option>
                  <option value="LOCAL_TTS">Local Gujarati TTS</option>
                  <option value="VOICEBOX">Voicebox</option>
                  <option value="EXTERNAL_API">External TTS API</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-gray-700">Voicebox URL</label>
                <input
                  value={providerConfig.voiceboxUrl || ''}
                  onChange={(e) => setProviderConfig({ ...providerConfig, voiceboxUrl: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">IndicF5 / Maya 2 URL</label>
                <input
                  value={providerConfig.indicF5Url || ''}
                  onChange={(e) => setProviderConfig({ ...providerConfig, indicF5Url: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">MuseTalk Lip-Sync URL (Optional)</label>
                <input
                  value={providerConfig.musetalkUrl || ''}
                  onChange={(e) => setProviderConfig({ ...providerConfig, musetalkUrl: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700">TTS API Key {providerConfig.hasTtsApiKey ? '(Saved)' : ''}</label>
                <input
                  type="password"
                  placeholder={providerConfig.hasTtsApiKey ? '********' : 'Enter API Key (Encrypted at rest)'}
                  onChange={(e) => setProviderConfig({ ...providerConfig, ttsApiKey: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={async () => {
                  setSavingProviders(true);
                  try {
                    await api.put('/ai-video-news/providers/settings', providerConfig);
                    setSuccessBanner('AI Provider સેટિંગ્સ સુરક્ષિત રીતે સેવ થઈ ગયા!');
                    loadProviders();
                    const v = await api.get('/ai-video-news/providers/google/validate');
                    setGoogleValidation(v.data?.data);
                  } catch (err: any) {
                    setErrorBanner(err.response?.data?.message || 'સેટિંગ્સ સેવ કરવામાં ભૂલ');
                  } finally {
                    setSavingProviders(false);
                  }
                }}
                disabled={savingProviders}
                className="px-4 py-2.5 bg-[#171F50] text-white rounded-lg text-xs font-bold"
              >
                {savingProviders ? 'સેવ થઈ રહ્યું છે...' : 'સેટિંગ્સ સેવ કરો & Auto-Detect'}
              </button>

              <button
                type="button"
                disabled={testingGoogle}
                onClick={async () => {
                  setTestingGoogle(true);
                  try {
                    const [v, diag] = await Promise.all([
                      api.get('/ai-video-news/providers/google/validate'),
                      api.get('/ai-video-news/providers/google/diagnostics'),
                    ]);
                    setGoogleValidation(v.data?.data);
                    setGoogleDiagnostics(diag.data?.data);
                  } catch (err: any) {
                    setErrorBanner(err.response?.data?.message || 'Google API ચકાસણી નિષ્ફળ');
                  } finally {
                    setTestingGoogle(false);
                  }
                }}
                className="px-4 py-2.5 bg-[#202A72] text-white rounded-lg text-xs font-bold disabled:opacity-50"
              >
                {testingGoogle ? 'ચકાસણી...' : 'Test Google Video AI & Quota'}
              </button>

              <button
                type="button"
                disabled={testingGoogleVideo}
                onClick={async () => {
                  setTestingGoogleVideo(true);
                  setErrorBanner(null);
                  setSuccessBanner(null);
                  try {
                    const r = await api.post('/ai-video-news/providers/google/test-generate', { durationSeconds: 5 });
                    setSuccessBanner(r.data?.message || 'Test 5-Second Video Generated!');
                  } catch (err: any) {
                    const d = err.response?.data;
                    const action = d?.recommendedAction ? ` | Action: ${d.recommendedAction}` : '';
                    setErrorBanner(
                      d?.errorCode
                        ? `VIDEO GENERATION FAILED [${d.errorCategory || d.errorCode}] (${d.model}): ${d.errorMessage}${action}`
                        : d?.message || 'VIDEO GENERATION FAILED'
                    );
                  } finally {
                    try {
                      const diag = await api.get('/ai-video-news/providers/google/diagnostics');
                      setGoogleDiagnostics(diag.data?.data);
                    } catch { /* ignore */ }
                    setTestingGoogleVideo(false);
                  }
                }}
                className="px-4 py-2.5 bg-[#ED1C2E] text-white rounded-lg text-xs font-bold disabled:opacity-50"
              >
                {testingGoogleVideo ? 'Testing 5s Video...' : 'Test 5-Second Video'}
              </button>
            </div>

            {googleValidation && (
              <div className={`p-3 rounded-lg border text-xs space-y-1 ${googleValidation.connected ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                <p className="font-bold">
                  Google AI Connection: {googleValidation.connected ? '🟢 CONNECTED' : '🔴 NOT CONNECTED'} ({googleValidation.apiType})
                </p>
                <p>Selected Model: <strong>{googleValidation.selectedModel}</strong> ({googleValidation.modelAvailable ? 'AVAILABLE' : 'UNAVAILABLE'})</p>
                <p>Native Audio: {googleValidation.nativeAudioSupported ? 'SUPPORTED' : 'NOT SUPPORTED'} | Reference Images: {googleValidation.referenceImageSupported ? 'SUPPORTED' : 'NO'}</p>
                <p>
                  Discovered Models:{' '}
                  {googleValidation.availableModels?.length
                    ? googleValidation.availableModels.map((m: any) => `${m.id} [${m.apiMethod}]`).join(', ')
                    : googleValidation.availableVideoModels?.length
                      ? googleValidation.availableVideoModels.join(', ')
                      : 'None found on this key'}
                </p>
                {googleValidation.errorMessage && (
                  <p className="text-red-700 font-semibold">[{googleValidation.errorCode}] {googleValidation.errorMessage}</p>
                )}
                {Array.isArray(googleValidation.possibleCauses) && googleValidation.possibleCauses.length > 0 && (
                  <ul className="list-disc pl-4 text-red-700">
                    {googleValidation.possibleCauses.map((c: string, idx: number) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {googleDiagnostics && (
              <div className="p-4 rounded-xl border border-slate-300 bg-slate-50 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-[#171F50] uppercase tracking-wide">GOOGLE VIDEO AI DIAGNOSTICS</h3>
                  <span className={`px-2 py-0.5 rounded font-bold ${googleDiagnostics.quotaStatus === 'EXHAUSTED' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    QUOTA: {googleDiagnostics.quotaStatus}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div><strong>API Type:</strong> {googleDiagnostics.apiType}</div>
                  <div><strong>Project:</strong> {googleDiagnostics.projectId || 'AI_STUDIO_KEY'}</div>
                  <div><strong>Region:</strong> {googleDiagnostics.region || 'GLOBAL'}</div>
                  <div><strong>Model:</strong> {googleDiagnostics.selectedModel}</div>
                  <div><strong>Billing:</strong> {googleDiagnostics.billingStatus || 'UNKNOWN'}</div>
                  <div><strong>Queue:</strong> {googleDiagnostics.activeJobs}/{googleDiagnostics.maxConcurrentJobs} active ({googleDiagnostics.queuedJobs}/{googleDiagnostics.queueCapacity} queued)</div>
                </div>
                {googleDiagnostics.lastRequest?.status !== 'NONE' && (
                  <div className={`p-2.5 rounded border ${googleDiagnostics.lastRequest.status === 'SUCCESS' ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                    <p className="font-bold">
                      Last Request: {googleDiagnostics.lastRequest.status} ({googleDiagnostics.lastRequest.model})
                      {googleDiagnostics.lastRequest.errorCategory ? ` • ${googleDiagnostics.lastRequest.errorCategory}` : ''}
                    </p>
                    {googleDiagnostics.lastRequest.errorMessage && (
                      <p className="text-red-700 mt-0.5">{googleDiagnostics.lastRequest.errorMessage}</p>
                    )}
                    {googleDiagnostics.lastRequest.quotaLimit && (
                      <p className="text-red-700"><strong>Quota Limit:</strong> {googleDiagnostics.lastRequest.quotaLimit} {googleDiagnostics.lastRequest.retryAfterSec ? `(Retry-After: ${googleDiagnostics.lastRequest.retryAfterSec}s)` : ''}</p>
                    )}
                    {googleDiagnostics.lastRequest.recommendedAction && (
                      <p className="text-slate-800 mt-1"><strong>Recommended Action:</strong> {googleDiagnostics.lastRequest.recommendedAction}</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Provider Health Panel */}
          <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#171F50]">પ્રોવાઇડર હેલ્થ અને ક્ષમતા તપાસ</h2>
              <button onClick={loadProviders} className="text-xs font-bold text-[#202A72]">Check</button>
            </div>
            {providerHealth ? (
              <div className="space-y-2 text-xs">
                <div className="p-2.5 rounded bg-gray-50 border">
                  <p className="font-bold">LLM Providers:</p>
                  <p>Ollama: {providerHealth.health?.llm?.ollama?.available ? '🟢 Online' : '🔴 Offline'}</p>
                  <p>Gemini: {providerHealth.health?.llm?.gemini?.available ? '🟢 Configured' : '🟡 Missing Key'}</p>
                  <p>Factual Formatter: 🟢 Always Available</p>
                </div>
                <div className="p-2.5 rounded bg-gray-50 border">
                  <p className="font-bold">TTS & Voice:</p>
                  <p>Voicebox: {providerHealth.health?.tts?.voicebox?.available ? '🟢 Online' : '🔴 Offline'} (Gujarati: {providerHealth.health?.tts?.voicebox?.gujaratiSupported ? 'Yes' : 'Check Engine'})</p>
                  <p>IndicF5: {providerHealth.health?.tts?.indicF5?.available ? '🟢 Online' : '🔴 Not Configured'}</p>
                  <p>Maya 2: {providerHealth.health?.tts?.maya2?.available ? '🟢 Online' : '🔴 Not Configured'}</p>
                </div>
                <div className="p-2.5 rounded bg-gray-50 border">
                  <p className="font-bold">Video Rendering:</p>
                  <p>FFmpeg: {providerHealth.health?.video?.ffmpeg?.available ? '🟢 Installed' : '🟡 Not Installed on Host'}</p>
                  <p>MuseTalk: {providerHealth.health?.video?.musetalk?.available ? '🟢 Online' : '⚪ Optional'}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-400">હેલ્થ સ્ટેટસ લોડ થઈ રહ્યું છે...</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
