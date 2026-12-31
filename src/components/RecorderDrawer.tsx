import React, { useEffect, useRef, useState } from 'react';
import { Download, FileMusic, Play, Square, Trash2, X } from 'lucide-react';
import type { RecordedTake } from '../audio/recorder';

interface RecorderDrawerProps {
  open: boolean;
  onClose: () => void;
  takes: RecordedTake[];
  isRecording: boolean;
  elapsedSec: number;
  recordedNoteCount: number;
  onDeleteTake: (id: string) => void;
  onSendToScore: (take: RecordedTake) => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const RecorderDrawer: React.FC<RecorderDrawerProps> = ({
  open,
  onClose,
  takes,
  isRecording,
  elapsedSec,
  recordedNoteCount,
  onDeleteTake,
  onSendToScore,
}) => {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  if (!open) return null;

  const togglePlayTake = (take: RecordedTake) => {
    if (playingId === take.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (!take.audioUrl) return;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const el = new Audio(take.audioUrl);
    audioRef.current = el;
    setPlayingId(take.id);
    el.onended = () => setPlayingId(null);
    el.play().catch(() => setPlayingId(null));
  };

  const downloadTake = (take: RecordedTake) => {
    if (!take.audioUrl) return;
    const a = document.createElement('a');
    a.href = take.audioUrl;
    a.download = `resonance-${take.name.toLowerCase().replace(/\s+/g, '-')}.${take.mimeExt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-[#14161A] border-t border-[#2C3038] shadow-2xl">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3 max-h-[280px] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-[#EAE8E3]">Studio Tape &amp; Takes</span>
            {isRecording ? (
              <span className="font-mono tabular-nums text-rose-400">
                ● Recording {formatTime(elapsedSec)} · {recordedNoteCount} notes captured
              </span>
            ) : (
              <span className="font-mono tabular-nums text-[#858992]">
                {takes.length} {takes.length === 1 ? 'take' : 'takes'}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#8A8E96] hover:text-[#EAE8E3] transition-colors"
            aria-label="Close takes drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {takes.length === 0 ? (
          <div className="py-5 text-center text-xs text-[#7C8089] border border-dashed border-[#272B33] rounded-sm">
            Press <span className="text-rose-300 font-medium">Record</span> in the top transport bar and play any instrument, keyboard key, drum pad, or vocal tract. When you stop, your audio and playable notes appear here.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {takes.map((take) => {
              const isPlaying = playingId === take.id;
              return (
                <div
                  key={take.id}
                  className="bg-[#101215] border border-[#242830] rounded-sm px-3 py-2 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-[200px]">
                    <button
                      onClick={() => togglePlayTake(take)}
                      disabled={!take.audioUrl}
                      className={`w-8 h-8 rounded-sm flex items-center justify-center border transition-colors shrink-0 disabled:opacity-40 ${
                        isPlaying
                          ? 'bg-amber-500 border-amber-400 text-[#111214]'
                          : 'bg-[#1B1E24] border-[#30353E] text-[#EAE8E3] hover:border-amber-500/70'
                      }`}
                      title={isPlaying ? 'Stop playback' : 'Play recorded take'}
                    >
                      {isPlaying ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                    </button>
                    <div>
                      <div className="text-xs font-medium text-[#EAE8E3]">{take.name}</div>
                      <div className="font-mono text-[10px] text-[#7D818A] tabular-nums">
                        {formatTime(take.durationSec)} · {take.bpm} BPM · {take.events.length} notes
                      </div>
                    </div>
                  </div>

                  {/* Waveform Thumbnail */}
                  <div className="flex-1 min-w-[140px] max-w-[380px] h-8 flex items-center gap-[2px] px-2 bg-[#0B0C0E] border border-[#1E2127] rounded-sm overflow-hidden">
                    {take.peaks.slice(-80).map((pk, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${Math.max(8, Math.round(pk * 100))}%` }}
                        className={`flex-1 rounded-[1px] ${isPlaying ? 'bg-amber-400' : 'bg-amber-500/65'}`}
                      />
                    ))}
                  </div>

                  {/* Take Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {take.events.length > 0 && (
                      <button
                        onClick={() => onSendToScore(take)}
                        className="px-2.5 py-1.5 rounded-sm bg-amber-500/15 border border-amber-500/60 hover:bg-amber-500/25 text-amber-300 text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <FileMusic className="w-3.5 h-3.5" />
                        To Sheet Music
                      </button>
                    )}
                    <button
                      onClick={() => downloadTake(take)}
                      disabled={!take.audioUrl}
                      className="px-2.5 py-1.5 rounded-sm bg-[#1A1D22] border border-[#2D323B] hover:border-amber-500/60 text-[#EAE8E3] text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
                    >
                      <Download className="w-3 h-3" />
                      Audio
                    </button>
                    <button
                      onClick={() => onDeleteTake(take.id)}
                      className="p-1.5 rounded-sm border border-[#2D323B] bg-[#1A1D22] text-[#7D818A] hover:text-rose-400 transition-colors"
                      title="Delete take"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
