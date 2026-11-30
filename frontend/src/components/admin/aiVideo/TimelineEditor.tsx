'use client';

import React from 'react';
import { Film, Mic, Type, Layers, UserCheck, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { AiVideoProject } from './types';

interface TimelineEditorProps {
  project: AiVideoProject;
  onChange: (updated: AiVideoProject) => void;
}

export default function TimelineEditor({ project, onChange }: TimelineEditorProps) {
  const storyboard = Array.isArray(project.storyboardJson) ? project.storyboardJson : [];
  const tracks = project.timelineTracksJson || {};

  const moveSegment = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= storyboard.length) return;
    const copy = [...storyboard];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange({ ...project, storyboardJson: copy });
  };

  const removeSegment = (idx: number) => {
    const copy = storyboard.filter((_, i) => i !== idx);
    onChange({ ...project, storyboardJson: copy });
  };

  const addBrollSegment = () => {
    const copy = [
      ...storyboard,
      {
        id: `seg_broll_${Date.now()}`,
        type: 'BROLL',
        title: `Supporting News Clip ${storyboard.length + 1}`,
        durationSec: 8,
        caption: project.headlineGu,
      },
    ];
    onChange({ ...project, storyboardJson: copy });
  };

  const trackRows = [
    { key: 'anchor', label: 'Track 1 — Anchor Video', icon: UserCheck, color: 'bg-[#171F50] text-white', items: tracks.anchor || [] },
    { key: 'video', label: 'Track 2 — News Footage', icon: Film, color: 'bg-[#ED1C2E] text-white', items: tracks.video || [] },
    { key: 'audio', label: 'Track 3 — Audio & BGM', icon: Mic, color: 'bg-emerald-700 text-white', items: tracks.audio || [] },
    { key: 'captions', label: 'Track 4 — Captions', icon: Type, color: 'bg-amber-600 text-white', items: tracks.captions || [] },
    { key: 'graphics', label: 'Track 5 — Graphics', icon: Layers, color: 'bg-indigo-700 text-white', items: tracks.graphics || [] },
  ];

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4 font-gujarati">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#171F50]">મલ્ટી-ટ્રેક વિડિયો ટાઇમલાઇન એડિટર (5 Tracks)</h3>
          <p className="text-[11px] text-gray-500">
            Intro → Anchor → News Footage → Explanation → Outro સેગમેન્ટ્સ ગોઠવો
          </p>
        </div>
        <button
          type="button"
          onClick={addBrollSegment}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#202A72] text-white rounded-lg text-[11px] font-bold"
        >
          <Plus className="w-3.5 h-3.5" /> B-Roll સેગમેન્ટ ઉમેરો
        </button>
      </div>

      {/* 5-Track Visual Timeline */}
      <div className="border border-gray-200 rounded-lg divide-y divide-gray-200 overflow-x-auto bg-gray-50">
        {trackRows.map((row) => {
          const Icon = row.icon;
          return (
            <div key={row.key} className="flex items-center min-w-[540px]">
              <div className="w-44 shrink-0 px-3 py-2.5 bg-white border-r border-gray-200 flex items-center gap-2">
                <Icon className="w-3.5 h-3.5 text-[#171F50]" />
                <span className="text-[11px] font-bold text-gray-800">{row.label}</span>
              </div>
              <div className="flex-1 px-2 py-2 flex items-center gap-1.5 overflow-x-auto">
                {row.items.length === 0 ? (
                  <span className="text-[10px] text-gray-400 italic">Auto-synced on render</span>
                ) : (
                  row.items.map((clip) => (
                    <div
                      key={clip.id}
                      className={`${row.color} px-2.5 py-1 rounded text-[10px] font-bold shrink-0 shadow-2xs`}
                      title={`${clip.label} (${clip.durationSec}s)`}
                    >
                      [{clip.label} · {clip.durationSec}s]
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Storyboard Segment Controls */}
      {storyboard.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-gray-700">સ્ટોરીબોર્ડ સેગમેન્ટ્સ ({storyboard.length})</p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {storyboard.map((seg, idx) => (
              <div key={seg.id} className="flex items-center justify-between gap-2 p-2 border border-gray-200 rounded-lg bg-white text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-gray-100 font-mono text-[10px] font-bold text-[#171F50]">
                    {seg.type}
                  </span>
                  <span className="font-bold truncate">{seg.title}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min={2}
                    max={60}
                    value={seg.durationSec}
                    onChange={(e) => {
                      const copy = [...storyboard];
                      copy[idx] = { ...copy[idx], durationSec: Number(e.target.value) || 5 };
                      onChange({ ...project, storyboardJson: copy });
                    }}
                    className="w-14 px-1.5 py-0.5 border rounded text-[11px] text-center"
                  />
                  <span className="text-[10px] text-gray-400">s</span>
                  <button type="button" onClick={() => moveSegment(idx, -1)} className="p-1 hover:bg-gray-100 rounded">
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => moveSegment(idx, 1)} className="p-1 hover:bg-gray-100 rounded">
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => removeSegment(idx)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
