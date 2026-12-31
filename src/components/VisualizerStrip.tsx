import React, { useEffect, useRef } from 'react';
import { Circle, Play, Square, Volume2 } from 'lucide-react';
import { audioEngine } from '../audio/engine';
import type { ReverbSpace } from '../audio/types';

interface VisualizerStripProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  isRecording: boolean;
  onToggleRecord: () => void;
  recordElapsedSec: number;
  metronomeOn: boolean;
  onToggleMetronome: () => void;
  takesCount: number;
  onToggleTakesDrawer: () => void;
  bpm: number;
  onBpmChange: (bpm: number) => void;
  reverbSpace: ReverbSpace;
  onReverbSpaceChange: (s: ReverbSpace) => void;
  reverbMix: number;
  onReverbMixChange: (v: number) => void;
  masterVolume: number;
  onMasterVolumeChange: (v: number) => void;
  activeNoteLabel: string;
}

const SPACES: { id: ReverbSpace; label: string }[] = [
  { id: 'room', label: 'Room' },
  { id: 'hall', label: 'Hall' },
  { id: 'plate', label: 'Plate' },
  { id: 'cathedral', label: 'Cathedral' },
];

export const VisualizerStrip: React.FC<VisualizerStripProps> = ({
  isPlaying,
  onTogglePlay,
  isRecording,
  onToggleRecord,
  recordElapsedSec,
  metronomeOn,
  onToggleMetronome,
  takesCount,
  onToggleTakesDrawer,
  bpm,
  onBpmChange,
  reverbSpace,
  onReverbSpaceChange,
  reverbMix,
  onReverbMixChange,
  masterVolume,
  onMasterVolumeChange,
  activeNoteLabel,
}) => {
  const scopeRef = useRef<HTMLCanvasElement | null>(null);
  const specRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const waveBuf = new Uint8Array(512);
    const freqBuf = new Uint8Array(512);

    const draw = () => {
      const analyser = audioEngine.analyser;
      const scopeCanvas = scopeRef.current;
      const specCanvas = specRef.current;

      if (scopeCanvas) {
        const ctx = scopeCanvas.getContext('2d');
        if (ctx) {
          const w = scopeCanvas.width;
          const h = scopeCanvas.height;
          ctx.fillStyle = '#0D0E10';
          ctx.fillRect(0, 0, w, h);

          // Subtle center hairline
          ctx.strokeStyle = '#1E2126';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          ctx.strokeStyle = isRecording ? '#F43F5E' : '#F59E0B';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          if (analyser) {
            analyser.getByteTimeDomainData(waveBuf);
            const slice = w / waveBuf.length;
            for (let i = 0; i < waveBuf.length; i++) {
              const v = (waveBuf[i] - 128) / 128;
              const y = h / 2 + v * (h * 0.44);
              if (i === 0) ctx.moveTo(0, y);
              else ctx.lineTo(i * slice, y);
            }
          } else {
            ctx.moveTo(0, h / 2);
            ctx.lineTo(w, h / 2);
          }
          ctx.stroke();
        }
      }

      if (specCanvas) {
        const ctx = specCanvas.getContext('2d');
        if (ctx) {
          const w = specCanvas.width;
          const h = specCanvas.height;
          ctx.fillStyle = '#0D0E10';
          ctx.fillRect(0, 0, w, h);

          if (analyser) {
            analyser.getByteFrequencyData(freqBuf);
            const bars = 40;
            const barW = w / bars;
            for (let i = 0; i < bars; i++) {
              // Logarithmic frequency bin mapping
              const bin = Math.min(
                freqBuf.length - 1,
                Math.floor(Math.pow(i / bars, 2.05) * (freqBuf.length * 0.72))
              );
              const mag = freqBuf[bin] / 255;
              const bh = Math.max(1, mag * (h - 4));
              ctx.fillStyle = isRecording ? '#FB7185' : mag > 0.65 ? '#FBBF24' : '#D97706';
              ctx.fillRect(i * barW + 1, h - bh, Math.max(1, barW - 2), bh);
            }
          } else {
            ctx.fillStyle = '#252930';
            for (let i = 0; i < 40; i++) {
              ctx.fillRect(i * (w / 40) + 1, h - 2, Math.max(1, w / 40 - 2), 1);
            }
          }
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isRecording]);

  const fmtElapsed = `${String(Math.floor(recordElapsedSec / 60)).padStart(2, '0')}:${String(Math.floor(recordElapsedSec % 60)).padStart(2, '0')}`;

  return (
    <div className="border-b border-[#25282E] bg-[#15171A]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
        {/* Transport & Tempo */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onTogglePlay}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm border transition-colors whitespace-nowrap shrink-0 ${
              isPlaying
                ? 'bg-amber-500 text-[#111214] border-amber-400'
                : 'bg-[#1D2025] text-[#EAE8E3] border-[#31363E] hover:border-amber-500/60'
            }`}
          >
            {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {isPlaying ? 'Stop' : 'Play'}
          </button>

          <button
            onClick={onToggleRecord}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm border transition-colors whitespace-nowrap shrink-0 ${
              isRecording
                ? 'bg-rose-600 text-white border-rose-400'
                : 'bg-[#1D2025] text-rose-300 border-[#31363E] hover:border-rose-500/70'
            }`}
          >
            {isRecording ? (
              <Square className="w-3 h-3 fill-current" />
            ) : (
              <Circle className="w-3 h-3 fill-rose-500 text-rose-500" />
            )}
            <span className="font-mono tabular-nums">{isRecording ? `Rec ${fmtElapsed}` : 'Record'}</span>
          </button>

          <button
            onClick={onToggleMetronome}
            className={`px-2.5 py-1.5 text-xs rounded-sm border transition-colors whitespace-nowrap shrink-0 ${
              metronomeOn
                ? 'bg-[#262B33] border-amber-500/70 text-amber-400 font-medium'
                : 'bg-[#181A1F] border-[#2C3037] text-[#8A8E96] hover:text-[#EAE8E3]'
            }`}
          >
            Click
          </button>

          <button
            onClick={onToggleTakesDrawer}
            className="px-2.5 py-1.5 text-xs rounded-sm border border-[#2C3037] bg-[#181A1F] text-[#B8BCC4] hover:border-amber-500/60 hover:text-[#EAE8E3] transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums"
          >
            Takes {takesCount > 0 ? `(${takesCount})` : ''}
          </button>

          <div className="flex items-center gap-1.5 text-xs pl-1">
            <input
              type="number"
              min={50}
              max={200}
              value={bpm}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) onBpmChange(Math.max(50, Math.min(200, v)));
              }}
              className="w-14 bg-[#0D0E10] border border-[#2C3037] rounded-sm px-2 py-1 font-mono text-xs tabular-nums text-[#EAE8E3] focus:outline-none focus:border-amber-500"
            />
            <span className="font-mono text-[11px] text-[#70747C]">BPM</span>
          </div>

          <div className="hidden xl:flex items-center gap-2 text-xs font-mono tabular-nums text-[#8A8E96] pl-1">
            <span className="text-[#EAE8E3] min-w-[44px]">{activeNoteLabel}</span>
          </div>
        </div>

        {/* Live Signal Displays */}
        <div className="flex items-center gap-2">
          <div className="flex flex-col">
            <canvas
              ref={scopeRef}
              width={180}
              height={34}
              className="rounded-sm border border-[#262A31] bg-[#0D0E10] block"
              aria-label="Live waveform oscilloscope"
            />
          </div>
          <div className="hidden md:flex flex-col">
            <canvas
              ref={specRef}
              width={150}
              height={34}
              className="rounded-sm border border-[#262A31] bg-[#0D0E10] block"
              aria-label="Live frequency spectrum analyzer"
            />
          </div>
        </div>

        {/* Acoustic Space & Master */}
        <div className="flex items-center gap-4">
          <div className="hidden lg:flex items-center gap-1 p-0.5 bg-[#0D0E10] border border-[#262A31] rounded-sm">
            {SPACES.map((sp) => (
              <button
                key={sp.id}
                onClick={() => onReverbSpaceChange(sp.id)}
                className={`px-2 py-1 text-[11px] rounded-[2px] transition-colors whitespace-nowrap shrink-0 ${
                  reverbSpace === sp.id
                    ? 'bg-[#252930] text-amber-400 font-medium'
                    : 'text-[#82868E] hover:text-[#EAE8E3]'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-24">
            <span className="text-[11px] text-[#8A8E96] shrink-0">Space</span>
            <input
              type="range"
              className="studio-slider w-full"
              min={0}
              max={0.85}
              step={0.01}
              value={reverbMix}
              onChange={(e) => onReverbMixChange(parseFloat(e.target.value))}
            />
          </div>

          <div className="flex items-center gap-2 w-24">
            <Volume2 className="w-3.5 h-3.5 text-[#8A8E96] shrink-0" />
            <input
              type="range"
              className="studio-slider w-full"
              min={0}
              max={1}
              step={0.01}
              value={masterVolume}
              onChange={(e) => onMasterVolumeChange(parseFloat(e.target.value))}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
