import React from 'react';
import { midiToName } from '../audio/scales';

interface KeyboardStripProps {
  baseMidi: number;
  activeMidi: number | null;
  onPlayNote: (midi: number) => void;
}

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
const WHITE_KEYS = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'"];

const BLACK_MAP = [
  { offset: 1, key: 'W', leftPct: 6.6 },
  { offset: 3, key: 'E', leftPct: 15.8 },
  { offset: 6, key: 'T', leftPct: 34.0 },
  { offset: 8, key: 'Y', leftPct: 43.0 },
  { offset: 10, key: 'U', leftPct: 52.1 },
  { offset: 13, key: 'O', leftPct: 70.2 },
  { offset: 15, key: 'P', leftPct: 79.3 },
];

export const KeyboardStrip: React.FC<KeyboardStripProps> = ({
  baseMidi,
  activeMidi,
  onPlayNote,
}) => {
  return (
    <div className="relative h-28 select-none rounded-sm border border-[#262930] bg-[#0D0E10] p-1">
      <div className="relative flex h-full gap-1">
        {WHITE_OFFSETS.map((off, idx) => {
          const midi = baseMidi + off;
          const isActive = activeMidi === midi;
          return (
            <button
              key={off}
              onPointerDown={() => onPlayNote(midi)}
              className={`flex-1 flex flex-col justify-end items-center pb-2 rounded-[2px] border transition-colors ${
                isActive
                  ? 'bg-amber-500 border-amber-400 text-[#111214]'
                  : 'bg-[#E6E3DC] hover:bg-[#F2EFE8] border-[#22252A] text-[#45484F]'
              }`}
            >
              <span className="font-mono text-[10px] font-medium leading-none">
                {WHITE_KEYS[idx]}
              </span>
              <span className="font-mono text-[9px] opacity-65 mt-0.5 leading-none">
                {midiToName(midi)}
              </span>
            </button>
          );
        })}

        {/* Black Keys */}
        {BLACK_MAP.map((bk) => {
          const midi = baseMidi + bk.offset;
          const isActive = activeMidi === midi;
          return (
            <button
              key={bk.offset}
              onPointerDown={(e) => {
                e.stopPropagation();
                onPlayNote(midi);
              }}
              style={{ left: `${bk.leftPct}%`, width: '5.6%' }}
              className={`absolute top-0 h-[58%] flex flex-col justify-end items-center pb-1.5 rounded-b-[2px] border transition-colors z-10 ${
                isActive
                  ? 'bg-amber-500 border-amber-400 text-[#111214]'
                  : 'bg-[#181A1E] hover:bg-[#24282F] border-[#0A0B0D] text-[#8E9299]'
              }`}
            >
              <span className="font-mono text-[9px]">{bk.key}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
