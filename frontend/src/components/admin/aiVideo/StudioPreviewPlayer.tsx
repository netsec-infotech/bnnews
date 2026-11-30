'use client';

import React, { useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, Radio, AlertTriangle, Maximize2 } from 'lucide-react';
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
  const resolvedVideoUrl = project.videoUrl ? getMediaUrl(project.videoUrl) : '';
  const resolvedAudioUrl = project.audioUrl ? getMediaUrl(project.audioUrl) : '';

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
      setPlaying(!playing);
    }
  };

  return (
    <div className="bg-[#171F50] rounded-xl p-3 border border-[#202A72] text-white space-y-3 font-gujarati">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-bold text-red-400">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          <span>BN News Broadcast Preview ({isVertical ? '9:16' : '16:9'})</span>
        </span>
        <span className="text-[11px] text-blue-200 font-mono">
          {Math.floor(currentSec)}s / {duration}s
        </span>
      </div>

      {/* Real Final MP4 Video Player OR Honest Generation Status */}
      <div
        className={`relative mx-auto overflow-hidden rounded-lg bg-[#0E1A4A] border border-white/15 shadow-xl ${
          isVertical ? 'w-[250px] aspect-[9/16]' : 'w-full aspect-video'
        }`}
      >
        {resolvedVideoUrl ? (
          <video
            ref={videoRef}
            src={resolvedVideoUrl}
            className="w-full h-full object-cover"
            muted={muted}
            controls
            onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          />
        ) : (
          <div className="w-full h-full flex flex-col justify-between p-4 bg-[#0E1A4A]">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 bg-[#ED1C2E] text-white text-[10px] font-bold rounded">
                {project.status}
              </span>
              <span className="text-[10px] text-blue-200">
                {project.anchorMode === 'DHRUV' ? 'ધ્રુવ (Dhruv)' : 'અનાયા (Anaya)'}
              </span>
            </div>

            <div className="my-auto text-center space-y-2 px-3">
              <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
              <p className="text-xs font-bold text-white">
                {project.status === 'FAILED'
                  ? 'વિડિયો જનરેશન નિષ્ફળ (Talking-Head / Lip-Sync Required)'
                  : 'ફાઇનલ MP4 વિડિયો હજી જનરેટ થયો નથી'}
              </p>
              <p className="text-[11px] text-blue-200 leading-relaxed">
                {project.errorMessage ||
                  'સ્ટેટિક ફોટોને વિડિયો તરીકે બતાવવામાં આવતો નથી. ગુજરાતી અવાજ + AI Lip-Sync (MuseTalk/Wav2Lip) સાથે ફાઇનલ MP4 રેન્ડર કરો.'}
              </p>
            </div>

            <div className="space-y-1 text-[10px] bg-black/30 p-2 rounded">
              <div className="flex justify-between">
                <span>Gujarati Voice:</span>
                <span className={resolvedAudioUrl ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                  {resolvedAudioUrl ? 'Completed' : 'Pending'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Lip-Sync / Talking Anchor:</span>
                <span className={project.lipSyncProvider && project.lipSyncProvider !== 'NONE' ? 'text-emerald-400 font-bold' : 'text-red-300'}>
                  {project.lipSyncProvider && project.lipSyncProvider !== 'NONE' ? project.lipSyncProvider : 'Required'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {resolvedAudioUrl && !resolvedVideoUrl && (
        <div className="bg-white/10 rounded-lg p-2 space-y-1">
          <p className="text-[10px] text-emerald-300 font-bold">ગુજરાતી અવાજ પ્રિવ્યૂ (Audio Ready):</p>
          <audio
            ref={audioRef}
            controls
            src={resolvedAudioUrl}
            muted={muted}
            onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
            className="w-full h-8"
          />
        </div>
      )}

      {resolvedVideoUrl && (
        <div className="flex items-center justify-between gap-2 bg-white/10 rounded-lg px-3 py-2">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#ED1C2E] hover:bg-red-700 rounded text-xs font-bold"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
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
            }}
            className="flex-1 accent-[#ED1C2E]"
          />

          <button type="button" onClick={() => setMuted(!muted)} className="p-1.5 rounded hover:bg-white/10">
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => videoRef.current?.requestFullscreen?.()}
            className="p-1.5 rounded hover:bg-white/10"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
