import React, { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { findPhoneme, VOCAL_PHONEMES, vowelXYToFormants } from '../audio/dsp/vocalTract';
import { VOCAL_PHRASE_PRESETS } from '../audio/presets';
import type { VocalParams, VocalPhraseNote } from '../audio/types';
import { ParamSlider } from './ParamSlider';

interface VocalTractViewProps {
  params: VocalParams;
  bpm: number;
  onParamsChange: (p: VocalParams) => void;
  onTriggerVocal: (override?: Partial<VocalParams>, duration?: number) => void;
  onPlayPhrase: (notes: VocalPhraseNote[], onStep: (i: number) => void) => void;
}

export const VocalTractView: React.FC<VocalTractViewProps> = ({
  params,
  onParamsChange,
  onTriggerVocal,
  onPlayPhrase,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [activePhraseKey, setActivePhraseKey] = useState<string>('aurora');
  const [playingStep, setPlayingStep] = useState<number>(-1);

  // Derive schematic normalized tongue/jaw/lip coordinates from current F1/F2
  const tongueY = Math.max(0.05, Math.min(0.95, (780 - params.f1) / 500));
  const tongueX = Math.max(0.05, Math.min(0.95, (params.f2 - 760) / (1050 + tongueY * 540)));
  const jawOpen = Math.max(0.1, Math.min(0.95, 0.92 - tongueY * 0.76));
  const lipRound = Math.max(0.08, Math.min(0.95, (1 - tongueX) * (0.35 + tongueY * 0.6)));

  const updateFromXY = (clientX: number, clientY: number) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const next = vowelXYToFormants(x, y);
    onParamsChange({ ...params, f1: next.f1, f2: next.f2, f3: next.f3 });
  };

  const applyPhoneme = (id: string) => {
    const ph = findPhoneme(id);
    const updated: VocalParams = {
      ...params,
      f1: ph.f1,
      f2: ph.f2,
      f3: ph.f3,
      f4: ph.f4,
      nasality: ph.nasality,
    };
    onParamsChange(updated);
    onTriggerVocal(updated, 0.72);
  };

  const phrase = VOCAL_PHRASE_PRESETS[activePhraseKey];

  // Sagittal SVG tongue control points responding smoothly to tongueX, tongueY, jawOpen
  const tx = 138 + tongueX * 52;
  const ty = 138 - tongueY * 52;
  const jawY = 148 + jawOpen * 26;
  const lipGap = 4 + jawOpen * 24 - lipRound * 6;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Formant & Glottis Controls */}
      <aside className="lg:col-span-4 bg-[#16181C] border border-[#25282E] rounded-sm p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#EAE8E3]">Source-Filter Voice</h2>
          <p className="text-xs text-[#858992] mt-1">
            Rosenberg glottal pulse driving a 4-formant parallel vocal tract filter bank.
          </p>
        </div>

        <div className="flex flex-col gap-3.5 border-t border-[#24272D] pt-4">
          <ParamSlider label="Fundamental Pitch" value={params.pitchHz} min={75} max={560} step={1} unit="Hz" decimals={0} defaultValue={220} onChange={(v) => onParamsChange({ ...params, pitchHz: v })} />
          <ParamSlider label="Tract Length" value={params.tractLength} min={0.72} max={1.32} step={0.01} unit="x" defaultValue={1.0} onChange={(v) => onParamsChange({ ...params, tractLength: v })} />
          <ParamSlider label="Vocal Fold Tension" value={params.tension} min={0.1} max={1.0} step={0.01} defaultValue={0.58} onChange={(v) => onParamsChange({ ...params, tension: v })} />
          <ParamSlider label="Breath Aspiration" value={params.breathiness} min={0} max={1.0} step={0.01} defaultValue={0.24} onChange={(v) => onParamsChange({ ...params, breathiness: v })} />
          <ParamSlider label="Nasality (Velum)" value={params.nasality} min={0} max={1.0} step={0.01} defaultValue={0.1} onChange={(v) => onParamsChange({ ...params, nasality: v })} />
          <ParamSlider label="Choir Spread" value={params.choirSpread} min={0} max={1.0} step={0.01} defaultValue={0.48} onChange={(v) => onParamsChange({ ...params, choirSpread: v })} />
          <ParamSlider label="Vibrato Depth" value={params.vibratoDepth} min={0} max={1.0} step={0.01} defaultValue={0.36} onChange={(v) => onParamsChange({ ...params, vibratoDepth: v })} />
        </div>

        <div className="border-t border-[#24272D] pt-4 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
          <div className="bg-[#111316] border border-[#24272D] rounded-sm px-2.5 py-2">
            <div className="text-[10px] text-[#787C85]">F1</div>
            <div className="text-[#EAE8E3] mt-0.5">{Math.round(params.f1 / params.tractLength)} Hz</div>
          </div>
          <div className="bg-[#111316] border border-[#24272D] rounded-sm px-2.5 py-2">
            <div className="text-[10px] text-[#787C85]">F2</div>
            <div className="text-[#EAE8E3] mt-0.5">{Math.round(params.f2 / params.tractLength)} Hz</div>
          </div>
          <div className="bg-[#111316] border border-[#24272D] rounded-sm px-2.5 py-2">
            <div className="text-[10px] text-[#787C85]">F3</div>
            <div className="text-[#EAE8E3] mt-0.5">{Math.round(params.f3 / params.tractLength)} Hz</div>
          </div>
        </div>

        <button
          onClick={() => onTriggerVocal(params, 1.05)}
          className="w-full py-2.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-[#111214] text-xs font-semibold transition-colors flex items-center justify-center gap-2"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          Sing Current Vowel
        </button>
      </aside>

      {/* Right Interactive Vowel Space + Anatomy + Phrase */}
      <section className="lg:col-span-8 flex flex-col gap-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Interactive Vowel Quadrilateral */}
          <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-medium text-[#EAE8E3]">Vowel Quadrilateral (F1 / F2)</h3>
              <span className="font-mono text-[11px] text-[#787C85]">Drag to morph</span>
            </div>
            <div
              ref={padRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(true);
                updateFromXY(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (dragging) updateFromXY(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                setDragging(false);
                onTriggerVocal(params, 0.72);
              }}
              className="relative h-[250px] bg-[#0D0E10] border border-[#262930] rounded-sm cursor-crosshair select-none touch-none overflow-hidden"
            >
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                <polygon points="10,12 92,12 72,88 18,88" fill="none" stroke="#22262E" strokeWidth="0.6" />
                <line x1="14" y1="50" x2="82" y2="50" stroke="#1C1F25" strokeWidth="0.4" />
                <line x1="50" y1="12" x2="46" y2="88" stroke="#1C1F25" strokeWidth="0.4" />
              </svg>

              {/* Landmark phoneme buttons */}
              {VOCAL_PHONEMES.map((ph) => {
                const py = Math.max(8, Math.min(92, (1 - (780 - ph.f1) / 500) * 100));
                const px = Math.max(8, Math.min(92, ((ph.f2 - 760) / (1050 + ((780 - ph.f1) / 500) * 540)) * 100));
                return (
                  <button
                    key={ph.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      applyPhoneme(ph.id);
                    }}
                    style={{ left: `${px}%`, top: `${py}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 font-mono text-xs text-[#A3A6AD] hover:text-amber-400 transition-colors"
                  >
                    /{ph.symbol}/
                  </button>
                );
              })}

              {/* Active formant reticle */}
              <div
                style={{ left: `${tongueX * 100}%`, top: `${(1 - tongueY) * 100}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              >
                <div className="w-5 h-5 rounded-full border-2 border-amber-500 bg-amber-500/20" />
              </div>

              <span className="absolute top-2 left-2.5 text-[10px] font-mono text-[#696D76] pointer-events-none">Back / High</span>
              <span className="absolute top-2 right-2.5 text-[10px] font-mono text-[#696D76] pointer-events-none">Front / High</span>
              <span className="absolute bottom-2 left-2.5 text-[10px] font-mono text-[#696D76] pointer-events-none">Open (Low)</span>
            </div>
          </div>

          {/* Animated Sagittal Vocal Tract Cross-Section */}
          <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-medium text-[#EAE8E3]">Vocal Tract Geometry</h3>
              <span className="font-mono text-[11px] text-[#787C85]">
                {(17.5 * params.tractLength).toFixed(1)} cm
              </span>
            </div>
            <div className="h-[250px] bg-[#0D0E10] border border-[#262930] rounded-sm flex items-center justify-center p-2">
              <svg viewBox="0 0 280 220" className="w-full h-full">
                {/* Cranium / Outer Profile */}
                <path
                  d="M 75,205 L 75,140 C 75,70 110,30 165,30 C 215,30 232,68 232,96 L 252,118 L 234,126 L 232,134 L 242,148"
                  fill="none"
                  stroke="#3E434C"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Hard Palate / Oral Roof */}
                <path
                  d="M 108,118 Q 140,68 218,96 Q 230,104 236,118"
                  fill="none"
                  stroke="#9A9FA8"
                  strokeWidth="2.5"
                />
                {/* Nasal Cavity (highlights with nasality) */}
                <path
                  d="M 108,118 Q 125,52 195,62 Q 222,70 228,88"
                  fill={params.nasality > 0.15 ? `rgba(245,158,11,${(params.nasality * 0.25).toFixed(2)})` : 'none'}
                  stroke={params.nasality > 0.15 ? '#F59E0B' : '#353A42'}
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                {/* Articulated Tongue Curve */}
                <path
                  d={`M 96,192 C 98,${165 - tongueY * 22} ${tx - 26},${ty} ${tx},${ty} C ${tx + 28},${ty + 4} 214,${jawY - 12} 226,${124 + lipGap * 0.45}`}
                  fill="rgba(245, 158, 11, 0.16)"
                  stroke="#F59E0B"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                {/* Lower Jaw & Chin */}
                <path
                  d={`M 232,${124 + lipGap} C 228,${jawY + 12} 200,${jawY + 24} 150,${jawY + 22} L 128,205`}
                  fill="none"
                  stroke="#686D76"
                  strokeWidth="2"
                />
                {/* Glottis / Vocal Folds */}
                <line x1="88" y1="184" x2="112" y2="184" stroke="#FBBF24" strokeWidth="3" />
                <text x="120" y="188" fill="#8A8E96" fontSize="10" fontFamily="IBM Plex Mono">
                  Glottis {Math.round(params.pitchHz)} Hz
                </text>
                <text x="16" y="34" fill="#6F737C" fontSize="10" fontFamily="IBM Plex Mono">
                  Velum {Math.round(params.nasality * 100)}%
                </text>
                <text x="194" y="205" fill="#6F737C" fontSize="10" fontFamily="IBM Plex Mono">
                  Lips {Math.round(lipRound * 100)}%
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* Quick Phoneme Row */}
        <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-3">
          <div className="text-xs font-medium text-[#EAE8E3]">Phoneme Presets</div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {VOCAL_PHONEMES.map((ph) => (
              <button
                key={ph.id}
                onClick={() => applyPhoneme(ph.id)}
                className="py-2 px-1 rounded-sm bg-[#111316] border border-[#292D35] hover:border-amber-500/70 transition-colors flex flex-col items-center gap-0.5"
              >
                <span className="font-mono text-sm font-medium text-[#EAE8E3]">/{ph.symbol}/</span>
                <span className="text-[10px] text-[#7D818A]">{ph.label.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Singing Phrase Sequencer */}
        <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium text-[#EAE8E3]">Articulatory Phrase</h3>
              <div className="flex items-center gap-1 p-0.5 bg-[#101214] border border-[#25282E] rounded-sm">
                {Object.entries(VOCAL_PHRASE_PRESETS).map(([key, pr]) => (
                  <button
                    key={key}
                    onClick={() => setActivePhraseKey(key)}
                    className={`px-2.5 py-1 text-[11px] rounded-[2px] transition-colors whitespace-nowrap shrink-0 ${
                      activePhraseKey === key
                        ? 'bg-[#242830] text-amber-400 font-medium'
                        : 'text-[#82868E] hover:text-[#EAE8E3]'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => onPlayPhrase(phrase.notes, setPlayingStep)}
              className="px-3.5 py-1.5 rounded-sm border border-amber-500/70 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Sing Phrase
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {phrase.notes.map((n, idx) => {
              const ph = findPhoneme(n.phoneme);
              const active = playingStep === idx;
              return (
                <div
                  key={idx}
                  className={`p-3 rounded-sm border transition-colors ${
                    active
                      ? 'bg-amber-500/20 border-amber-500'
                      : 'bg-[#111316] border-[#262A31]'
                  }`}
                >
                  <div className="font-mono text-sm font-medium text-[#EAE8E3]">
                    {n.consonant && n.consonant !== 'none' ? n.consonant : ''}
                    {ph.symbol}
                  </div>
                  <div className="font-mono text-[11px] text-[#787C85] mt-1 tabular-nums">
                    {n.degree >= 0 ? `+${n.degree}` : n.degree} st · {n.beats}b
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
