import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { VOCAL_PHONEMES } from '../audio/dsp/vocalTract';
import { SEQUENCER_PRESETS } from '../audio/presets';
import { degreeToMidi, midiToName, NOTE_NAMES, SCALES } from '../audio/scales';
import type { ScaleId, SequencerState } from '../audio/types';
import { ParamSlider } from './ParamSlider';

interface SequencerViewProps {
  sequencer: SequencerState;
  currentStep: number;
  isPlaying: boolean;
  onChange: (next: SequencerState) => void;
  onLoadPreset: (key: string) => void;
}

export const SequencerView: React.FC<SequencerViewProps> = ({
  sequencer,
  currentStep,
  isPlaying,
  onChange,
  onLoadPreset,
}) => {
  const [editMode, setEditMode] = useState<'gate' | 'pitch'>('gate');
  const hasSolo = sequencer.tracks.some((t) => t.solo);

  const toggleStep = (trackId: string, stepIdx: number) => {
    const tracks = sequencer.tracks.map((t) => {
      if (t.id !== trackId) return t;
      const steps = t.steps.map((s, i) =>
        i === stepIdx ? { ...s, active: !s.active } : s
      );
      return { ...t, steps };
    });
    onChange({ ...sequencer, tracks });
  };

  const shiftNoteOffset = (trackId: string, stepIdx: number, delta: number) => {
    const tracks = sequencer.tracks.map((t) => {
      if (t.id !== trackId) return t;
      const steps = t.steps.map((s, i) => {
        if (i !== stepIdx) return s;
        if (t.kind === 'vocal') {
          const cur = s.phonemeIdx ?? 3;
          const next = (cur + delta + VOCAL_PHONEMES.length) % VOCAL_PHONEMES.length;
          return { ...s, active: true, phonemeIdx: next };
        }
        const nextOff = Math.max(-4, Math.min(10, s.noteOffset + delta));
        return { ...s, active: true, noteOffset: nextOff };
      });
      return { ...t, steps };
    });
    onChange({ ...sequencer, tracks });
  };

  const toggleFlag = (trackId: string, flag: 'muted' | 'solo') => {
    const tracks = sequencer.tracks.map((t) =>
      t.id === trackId ? { ...t, [flag]: !t[flag] } : t
    );
    onChange({ ...sequencer, tracks });
  };

  const setTrackVolume = (trackId: string, volume: number) => {
    const tracks = sequencer.tracks.map((t) =>
      t.id === trackId ? { ...t, volume } : t
    );
    onChange({ ...sequencer, tracks });
  };

  const clearTrack = (trackId: string) => {
    const tracks = sequencer.tracks.map((t) =>
      t.id === trackId
        ? { ...t, steps: t.steps.map((s) => ({ ...s, active: false })) }
        : t
    );
    onChange({ ...sequencer, tracks });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Top Sequencer Control Strip */}
      <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-[#EAE8E3]">Pattern</span>
          <div className="flex items-center gap-1 p-0.5 bg-[#0F1114] border border-[#25282E] rounded-sm">
            {Object.entries(SEQUENCER_PRESETS).map(([key, pr]) => (
              <button
                key={key}
                onClick={() => onLoadPreset(key)}
                className="px-2.5 py-1 text-[11px] rounded-[2px] text-[#9A9FA8] hover:text-[#EAE8E3] hover:bg-[#20242B] transition-colors whitespace-nowrap shrink-0"
              >
                {pr.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#858992]">Root</span>
            <select
              value={sequencer.rootMidi}
              onChange={(e) => onChange({ ...sequencer, rootMidi: parseInt(e.target.value, 10) })}
              className="bg-[#0D0E10] border border-[#2B3038] rounded-sm px-2 py-1 text-xs font-mono text-[#EAE8E3] focus:outline-none focus:border-amber-500"
            >
              {[48, 50, 52, 53, 55, 57, 59, 60, 62, 64].map((m) => (
                <option key={m} value={m}>
                  {NOTE_NAMES[m % 12]}{Math.floor(m / 12) - 1}
                </option>
              ))}
            </select>

            <select
              value={sequencer.scale}
              onChange={(e) => onChange({ ...sequencer, scale: e.target.value as ScaleId })}
              className="bg-[#0D0E10] border border-[#2B3038] rounded-sm px-2 py-1 text-xs text-[#EAE8E3] focus:outline-none focus:border-amber-500"
            >
              {(Object.keys(SCALES) as ScaleId[]).map((sid) => (
                <option key={sid} value={sid}>
                  {SCALES[sid].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-1 p-0.5 bg-[#0F1114] border border-[#25282E] rounded-sm">
            <button
              onClick={() => setEditMode('gate')}
              className={`px-2.5 py-1 text-[11px] rounded-[2px] transition-colors ${
                editMode === 'gate' ? 'bg-[#252930] text-amber-400 font-medium' : 'text-[#82868E] hover:text-[#EAE8E3]'
              }`}
            >
              Gate Steps
            </button>
            <button
              onClick={() => setEditMode('pitch')}
              className={`px-2.5 py-1 text-[11px] rounded-[2px] transition-colors ${
                editMode === 'pitch' ? 'bg-[#252930] text-amber-400 font-medium' : 'text-[#82868E] hover:text-[#EAE8E3]'
              }`}
            >
              Note / Vowel
            </button>
          </div>

          <div className="w-28">
            <ParamSlider
              label="Swing"
              value={sequencer.swing}
              min={0}
              max={0.42}
              step={0.01}
              decimals={0}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => onChange({ ...sequencer, swing: v })}
            />
          </div>

          <div className="w-28">
            <ParamSlider
              label="Humanize"
              value={sequencer.humanize}
              min={0}
              max={1}
              step={0.01}
              decimals={0}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => onChange({ ...sequencer, humanize: v })}
            />
          </div>
        </div>
      </div>

      {/* 16-Step Matrix */}
      <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 overflow-x-auto">
        <div className="min-w-[820px] flex flex-col gap-2">
          {/* Step Index Ruler */}
          <div className="grid grid-cols-[210px_1fr] gap-3 items-center pb-1">
            <div className="text-[11px] font-mono text-[#6F737C]">Voice / Level</div>
            <div className="grid grid-cols-16 gap-1">
              {Array.from({ length: 16 }, (_, i) => (
                <div
                  key={i}
                  className={`text-center font-mono text-[10px] tabular-nums py-0.5 rounded-[2px] ${
                    isPlaying && currentStep === i
                      ? 'bg-amber-500 text-[#111214] font-semibold'
                      : i % 4 === 0
                      ? 'text-[#EAE8E3]'
                      : 'text-[#666A73]'
                  }`}
                >
                  {i + 1}
                </div>
              ))}
            </div>
          </div>

          {/* Tracks */}
          {sequencer.tracks.map((track) => {
            const melodic = track.kind === 'string' || track.kind === 'modal' || track.kind === 'vocal';
            const dimmed = hasSolo ? !track.solo : track.muted;

            return (
              <div
                key={track.id}
                className={`grid grid-cols-[210px_1fr] gap-3 items-center py-1.5 border-t border-[#21242A] transition-opacity ${
                  dimmed ? 'opacity-45' : 'opacity-100'
                }`}
              >
                {/* Track Header */}
                <div className="flex items-center justify-between gap-2 pr-1">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[#EAE8E3] truncate">{track.name}</div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={track.volume}
                      onChange={(e) => setTrackVolume(track.id, parseFloat(e.target.value))}
                      className="studio-slider w-20 mt-0.5"
                      aria-label={`${track.name} volume`}
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleFlag(track.id, 'muted')}
                      className={`w-6 h-6 text-[10px] font-mono rounded-[2px] border transition-colors ${
                        track.muted
                          ? 'bg-[#2E201E] border-rose-500/70 text-rose-300'
                          : 'bg-[#111316] border-[#2B3038] text-[#8A8E96] hover:text-[#EAE8E3]'
                      }`}
                      title="Mute"
                    >
                      M
                    </button>
                    <button
                      onClick={() => toggleFlag(track.id, 'solo')}
                      className={`w-6 h-6 text-[10px] font-mono rounded-[2px] border transition-colors ${
                        track.solo
                          ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                          : 'bg-[#111316] border-[#2B3038] text-[#8A8E96] hover:text-[#EAE8E3]'
                      }`}
                      title="Solo"
                    >
                      S
                    </button>
                    <button
                      onClick={() => clearTrack(track.id)}
                      className="w-6 h-6 flex items-center justify-center rounded-[2px] border border-[#2B3038] bg-[#111316] text-[#70747C] hover:text-[#EAE8E3]"
                      title="Clear track"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* 16 Steps */}
                <div className="grid grid-cols-16 gap-1">
                  {track.steps.map((step, i) => {
                    const isHead = isPlaying && currentStep === i;
                    const isBeatStart = i % 4 === 0;
                    const noteLabel = melodic
                      ? track.kind === 'vocal'
                        ? `/${VOCAL_PHONEMES[step.phonemeIdx ?? 3].symbol}/`
                        : midiToName(degreeToMidi(sequencer.rootMidi, sequencer.scale, step.noteOffset, track.octave))
                      : '';

                    return (
                      <button
                        key={i}
                        onClick={() => {
                          if (editMode === 'pitch' && melodic) {
                            shiftNoteOffset(track.id, i, 1);
                          } else {
                            toggleStep(track.id, i);
                          }
                        }}
                        onContextMenu={(e) => {
                          if (melodic) {
                            e.preventDefault();
                            shiftNoteOffset(track.id, i, -1);
                          }
                        }}
                        className={`h-10 rounded-[2px] border transition-colors flex flex-col items-center justify-center font-mono text-[10px] tabular-nums ${
                          step.active
                            ? isHead
                              ? 'bg-amber-400 border-amber-300 text-[#111214] font-semibold'
                              : 'bg-amber-500/85 border-amber-400/70 text-[#111214] font-medium'
                            : isHead
                            ? 'bg-[#262B33] border-amber-500/60 text-[#EAE8E3]'
                            : isBeatStart
                            ? 'bg-[#191C22] border-[#2A2E36] hover:border-[#3E444F] text-[#70747C]'
                            : 'bg-[#111316] border-[#22252B] hover:border-[#3A3F49] text-[#666A73]'
                        }`}
                      >
                        {step.active && melodic ? noteLabel : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-[#22252B] flex flex-wrap items-center justify-between gap-2 text-xs text-[#7D818A]">
          <span>
            Switch to <span className="text-[#EAE8E3]">Note / Vowel</span> mode and click melodic cells to cycle pitches or vowels (right-click steps down).
          </span>
          <span className="font-mono text-[11px] tabular-nums">
            6 real-time physics engines · zero samples
          </span>
        </div>
      </div>
    </div>
  );
};
