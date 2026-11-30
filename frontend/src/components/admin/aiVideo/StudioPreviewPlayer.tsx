'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, Radio, Sparkles } from 'lucide-react';
import { AiVideoProject } from './types';
import { getMediaUrl } from '../../../lib/media';

interface StudioPreviewPlayerProps {
  project: AiVideoProject;
}

export default function StudioPreviewPlayer({ project }: StudioPreviewPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const isVertical =
    project.format === 'REELS_9_16' ||
    project.format === 'SHORTS_9_16' ||
    project.format === 'FACEBOOK_9_16';

  const duration = project.audioDurationSec || project.targetDurationSec || 60;
  const cues = Array.isArray(project.subtitlesJson) ? project.subtitlesJson : [];
  const activeCue = cues.find((c) => currentSec >= c.startSec && currentSec <= c.endSec) || cues[0];

  const anchorImage =
    project.anchorMode === 'DHRUV'
      ? '/anchors/dhruv.jpg'
      : '/anchors/anaya.jpg';

  const resolvedVideoUrl = project.videoUrl ? getMediaUrl(project.videoUrl) : '';
  const resolvedAudioUrl = project.audioUrl ? getMediaUrl(project.audioUrl) : '';

  useEffect(() => {
    if (!playing || resolvedVideoUrl) return;
    const timer = setInterval(() => {
      setCurrentSec((prev) => {
        if (prev + 0.5 >= duration) {
          setPlaying(false);
          return 0;
        }
        return prev + 0.5;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [playing, duration, resolvedVideoUrl]);

  const togglePlay = () => {
    if (resolvedVideoUrl && videoRef.current) {
      if (playing) videoRef.current.pause();
      else videoRef.current.play();
      setPlaying(!playing);
      return;
    }
    if (resolvedAudioUrl && audioRef.current) {
      if (playing) audioRef.current.pause();
      else audioRef.current.play();
    }
    setPlaying(!playing);
  };

  return (
    <div className="bg-[#171F50] rounded-xl p-3 border border-[#202A72] text-white space-y-3 font-gujarati">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-bold text-red-400">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          <span>સ્ટુડિયો લાઇવ પ્રિવ્યૂ ({isVertical ? '9:16 Vertical' : '16:9 Widescreen'})</span>
        </span>
        <span className="text-[11px] text-blue-200 font-mono">
          {Math.floor(currentSec)}s / {duration}s
        </span>
      </div>

      {/* Broadcast Canvas Frame */}
      <div
        className={`relative mx-auto overflow-hidden rounded-lg bg-black border border-white/15 shadow-xl ${
          isVertical ? 'w-[250px] aspect-[9/16]' : 'w-full aspect-video'
        }`}
      >
        {resolvedVideoUrl ? (
          <video
            ref={videoRef}
            src={resolvedVideoUrl}
            className="w-full h-full object-cover"
            muted={muted}
            onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
            onEnded={() => setPlaying(false)}
          />
        ) : (
          <img
            src={anchorImage}
            alt={project.anchor?.name || 'BN News Anchor'}
            className={`w-full h-full object-cover transition-transform duration-1000 ${
              playing ? 'scale-105' : 'scale-100'
            }`}
          />
        )}

        {/* Top Bar: BN News Bug & Anchor Name */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-1.5 bg-[#ED1C2E] px-2 py-0.5 rounded text-[10px] font-bold shadow">
            <Sparkles className="w-3 h-3" />
            <span>BN NEWS ગુજરાતી</span>
          </div>
          <div className="bg-[#171F50]/90 border border-white/20 px-2 py-0.5 rounded text-[10px] font-semibold">
            {project.anchorMode === 'CONVERSATION'
              ? 'Anaya & Dhruv'
              : project.anchorMode === 'DHRUV'
                ? 'ધ્રુવ (Dhruv)'
                : 'અનાયા (Anaya)'}
          </div>
        </div>

        {/* Subtitles Overlay */}
        {activeCue && !resolvedVideoUrl && (
          <div className="absolute bottom-14 left-3 right-3 flex justify-center pointer-events-none">
            <div
              className="px-3 py-1 rounded bg-black/80 text-center font-bold shadow-lg"
              style={{
                color: project.subtitleStyle?.color || '#FFFFFF',
                fontSize: isVertical ? '11px' : '13px',
                fontFamily: project.subtitleStyle?.fontFamily || 'Noto Sans Gujarati',
              }}
            >
              {activeCue.text}
            </div>
          </div>
        )}

        {/* Lower Third Breaking Ticker */}
        <div className="absolute bottom-0 left-0 right-0 bg-[#171F50]/95 border-t-2 border-[#ED1C2E] px-2.5 py-1.5 flex items-center gap-2 pointer-events-none">
          <span className="bg-[#ED1C2E] text-white text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0">
            BREAKING
          </span>
          <p className="text-[11px] font-bold truncate text-white">
            {project.breakingHeadlineGu || project.headlineGu}
          </p>
        </div>

        {/* Animated Waveform when playing without MP4 */}
        {playing && !resolvedVideoUrl && (
          <div className="absolute bottom-10 right-3 flex items-end gap-0.5 h-4">
            <span className="w-1 bg-[#ED1C2E] animate-pulse h-2" />
            <span className="w-1 bg-[#ED1C2E] animate-pulse h-4" />
            <span className="w-1 bg-[#ED1C2E] animate-pulse h-3" />
          </div>
        )}
      </div>

      {resolvedAudioUrl && (
        <audio
          ref={audioRef}
          src={resolvedAudioUrl}
          muted={muted}
          onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
          onEnded={() => setPlaying(false)}
        />
      )}

      {/* Studio Transport Controls */}
      <div className="flex items-center justify-between gap-2 bg-white/10 rounded-lg px-3 py-2">
        <button
          type="button"
          onClick={togglePlay}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#ED1C2E] hover:bg-red-700 rounded text-xs font-bold"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{playing ? 'રોકો (Pause)' : 'પ્રિવ્યૂ ચલાવો'}</span>
        </button>

        <input
          type="range"
          min={0}
          max={duration}
          value={currentSec}
          onChange={(e) => {
            const val = Number(e.target.value);
            setCurrentSec(val);
            if (videoRef.current) videoRef.current.currentTime = val;
            if (audioRef.current) audioRef.current.currentTime = val;
          }}
          className="flex-1 accent-[#ED1C2E]"
        />

        <button
          type="button"
          onClick={() => setMuted(!muted)}
          className="p-1.5 rounded hover:bg-white/10"
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
