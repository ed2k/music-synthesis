import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { MODAL_GEOMETRIES } from '../audio/dsp/modalSynth';
import { BLOWN_PRESETS, MODAL_PRESETS, STRING_PRESETS } from '../audio/presets';
import { midiToHz } from '../audio/scales';
import type {
  BlownModel,
  BlownParams,
  DrumParams,
  DrumVoice,
  InstrumentKind,
  LastModalHitEvent,
  LastPluckEvent,
  ModalGeometry,
  ModalParams,
  StringParams,
} from '../audio/types';
import { BreathBowPad } from './BreathBowPad';
import { ChladniPlatePad } from './ChladniPlatePad';
import { KeyboardStrip } from './KeyboardStrip';
import { ParamSlider } from './ParamSlider';
import { PhysicsStringPad } from './PhysicsStringPad';

interface InstrumentsViewProps {
  kind: InstrumentKind;
  onKindChange: (k: InstrumentKind) => void;
  stringParams: StringParams;
  onStringParamsChange: (p: StringParams) => void;
  modalParams: ModalParams;
  onModalParamsChange: (p: ModalParams) => void;
  blownParams: BlownParams;
  onBlownParamsChange: (p: BlownParams) => void;
  drumParams: DrumParams;
  onDrumParamsChange: (p: DrumParams) => void;
  baseMidi: number;
  onBaseMidiChange: (m: number) => void;
  activeMidi: number | null;
  lastPluck: LastPluckEvent | null;
  lastModalHit: LastModalHitEvent | null;
  onPlayNote: (midi: number, velocity?: number) => void;
  onPlayDrum: (voice: DrumVoice, velocity?: number) => void;
  onPluckString: (position: number, velocity: number, freqOffsetSemi: number) => void;
  onStrikeModal: (x: number, y: number, velocity: number) => void;
}

const INSTRUMENTS: { id: InstrumentKind; label: string; model: string }[] = [
  { id: 'string', label: 'Plucked String', model: 'Karplus-Strong waveguide' },
  { id: 'modal', label: 'Modal Plate & Bell', model: '2D eigenmode resonators' },
  { id: 'blown', label: 'Wind & Bowed', model: 'Stick-slip & jet/reed tube' },
  { id: 'drum', label: 'Membrane Drums', model: 'Bessel heads & metallic ring' },
];

const DRUM_PADS: { voice: DrumVoice; label: string; key: string; detail: string }[] = [
  { voice: 'kick', label: 'Kick Drum', key: 'Z', detail: 'Tension-modulated circular head' },
  { voice: 'snare', label: 'Snare Drum', key: 'X', detail: 'Dual head + nonlinear wire rattle' },
  { voice: 'tom', label: 'Floor Tom', key: 'C', detail: 'Coupled Bessel drumhead modes' },
  { voice: 'rim', label: 'Rimshot', key: 'V', detail: 'Stiff maple hoop crack modes' },
  { voice: 'hihat', label: 'Hi-Hat', key: 'B', detail: '6-oscillator inharmonic ring' },
  { voice: 'cymbal', label: 'Ride Cymbal', key: 'N', detail: 'Extended bronze shimmer decay' },
];

export const InstrumentsView: React.FC<InstrumentsViewProps> = ({
  kind,
  onKindChange,
  stringParams,
  onStringParamsChange,
  modalParams,
  onModalParamsChange,
  blownParams,
  onBlownParamsChange,
  drumParams,
  onDrumParamsChange,
  baseMidi,
  onBaseMidiChange,
  activeMidi,
  lastPluck,
  lastModalHit,
  onPlayNote,
  onPlayDrum,
  onPluckString,
  onStrikeModal,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Control Column (4 cols) */}
      <aside className="lg:col-span-4 bg-[#16181C] border border-[#25282E] rounded-sm p-5 flex flex-col gap-5">
        <div>
          <h2 className="text-sm font-semibold text-[#EAE8E3]">Physical Model</h2>
          <p className="text-xs text-[#858992] mt-1">
            Select a real-time acoustic model computed directly from code.
          </p>
          <div className="grid grid-cols-2 gap-1.5 mt-3">
            {INSTRUMENTS.map((inst) => (
              <button
                key={inst.id}
                onClick={() => onKindChange(inst.id)}
                className={`text-left px-3 py-2 rounded-sm border transition-colors ${
                  kind === inst.id
                    ? 'bg-[#22262D] border-amber-500/70 text-[#EAE8E3]'
                    : 'bg-[#121417] border-[#25282E] text-[#8E9299] hover:text-[#EAE8E3] hover:border-[#343942]'
                }`}
              >
                <div className="text-xs font-medium whitespace-nowrap truncate">{inst.label}</div>
                <div className="text-[11px] text-[#727680] truncate">{inst.model}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[#24272D] pt-4 flex flex-col gap-4">
          {kind === 'string' && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(STRING_PRESETS).map(([id, pr]) => (
                  <button
                    key={id}
                    onClick={() => onStringParamsChange(pr.params)}
                    className="px-2.5 py-1 text-[11px] rounded-sm bg-[#121417] border border-[#2A2E36] text-[#B8BCC4] hover:border-amber-500/60 hover:text-[#EAE8E3] transition-colors whitespace-nowrap shrink-0"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-[#101214] border border-[#25282E] rounded-sm">
                {(['nylon', 'steel', 'gut', 'wire'] as const).map((mat) => (
                  <button
                    key={mat}
                    onClick={() => onStringParamsChange({ ...stringParams, material: mat })}
                    className={`flex-1 py-1 text-[11px] capitalize rounded-[2px] transition-colors ${
                      stringParams.material === mat
                        ? 'bg-[#242830] text-amber-400 font-medium'
                        : 'text-[#82868E] hover:text-[#EAE8E3]'
                    }`}
                  >
                    {mat}
                  </button>
                ))}
              </div>
              <ParamSlider label="Pluck Position" value={stringParams.pluckPosition} min={0.05} max={0.5} step={0.01} defaultValue={0.22} onChange={(v) => onStringParamsChange({ ...stringParams, pluckPosition: v })} />
              <ParamSlider label="Decay Time" value={stringParams.decay} min={0.4} max={6.0} step={0.1} unit="s" decimals={1} defaultValue={3.1} onChange={(v) => onStringParamsChange({ ...stringParams, decay: v })} />
              <ParamSlider label="String Damping" value={stringParams.damping} min={0.05} max={0.95} step={0.01} defaultValue={0.38} onChange={(v) => onStringParamsChange({ ...stringParams, damping: v })} />
              <ParamSlider label="Pick Brightness" value={stringParams.brightness} min={0.1} max={1.0} step={0.01} defaultValue={0.72} onChange={(v) => onStringParamsChange({ ...stringParams, brightness: v })} />
              <ParamSlider label="Stiffness Dispersion" value={stringParams.inharmonicity} min={0} max={1.0} step={0.01} defaultValue={0.28} onChange={(v) => onStringParamsChange({ ...stringParams, inharmonicity: v })} />
              <ParamSlider label="Body Resonance" value={stringParams.bodyResonance} min={0} max={1.0} step={0.01} defaultValue={0.75} onChange={(v) => onStringParamsChange({ ...stringParams, bodyResonance: v })} />
            </>
          )}

          {kind === 'modal' && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(MODAL_PRESETS).map(([id, pr]) => (
                  <button
                    key={id}
                    onClick={() => onModalParamsChange(pr.params)}
                    className="px-2.5 py-1 text-[11px] rounded-sm bg-[#121417] border border-[#2A2E36] text-[#B8BCC4] hover:border-amber-500/60 hover:text-[#EAE8E3] transition-colors whitespace-nowrap shrink-0"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#101214] border border-[#25282E] rounded-sm">
                {(Object.keys(MODAL_GEOMETRIES) as ModalGeometry[]).map((g) => (
                  <button
                    key={g}
                    onClick={() => onModalParamsChange({ ...modalParams, geometry: g })}
                    className={`py-1 text-[11px] capitalize rounded-[2px] transition-colors ${
                      modalParams.geometry === g
                        ? 'bg-[#242830] text-amber-400 font-medium'
                        : 'text-[#82868E] hover:text-[#EAE8E3]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <ParamSlider label="Mallet Hardness" value={modalParams.malletHardness} min={0.1} max={1.0} step={0.01} defaultValue={0.56} onChange={(v) => onModalParamsChange({ ...modalParams, malletHardness: v })} />
              <ParamSlider label="Ring Decay" value={modalParams.decay} min={0.3} max={7.0} step={0.1} unit="s" decimals={1} defaultValue={3.4} onChange={(v) => onModalParamsChange({ ...modalParams, decay: v })} />
              <ParamSlider label="High-Mode Damping" value={modalParams.damping} min={0.05} max={0.95} step={0.01} defaultValue={0.28} onChange={(v) => onModalParamsChange({ ...modalParams, damping: v })} />
              <ParamSlider label="Paired Detune" value={modalParams.detune} min={0} max={1.0} step={0.01} defaultValue={0.12} onChange={(v) => onModalParamsChange({ ...modalParams, detune: v })} />
              <ParamSlider label="Active Modes" value={modalParams.modesCount} min={3} max={MODAL_GEOMETRIES[modalParams.geometry].modes.length} step={1} decimals={0} defaultValue={8} onChange={(v) => onModalParamsChange({ ...modalParams, modesCount: Math.round(v) })} />
            </>
          )}

          {kind === 'blown' && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(BLOWN_PRESETS).map(([id, pr]) => (
                  <button
                    key={id}
                    onClick={() => onBlownParamsChange(pr.params)}
                    className="px-2.5 py-1 text-[11px] rounded-sm bg-[#121417] border border-[#2A2E36] text-[#B8BCC4] hover:border-amber-500/60 hover:text-[#EAE8E3] transition-colors whitespace-nowrap shrink-0"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-[#101214] border border-[#25282E] rounded-sm">
                {(['flute', 'clarinet', 'brass', 'bowed'] as BlownModel[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => onBlownParamsChange({ ...blownParams, model: m })}
                    className={`flex-1 py-1 text-[11px] capitalize rounded-[2px] transition-colors ${
                      blownParams.model === m
                        ? 'bg-[#242830] text-amber-400 font-medium'
                        : 'text-[#82868E] hover:text-[#EAE8E3]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <ParamSlider label={blownParams.model === 'bowed' ? 'Bow Force' : 'Breath Pressure'} value={blownParams.pressure} min={0.15} max={1.0} step={0.01} defaultValue={0.62} onChange={(v) => onBlownParamsChange({ ...blownParams, pressure: v })} />
              <ParamSlider label={blownParams.model === 'bowed' ? 'Bow Position' : 'Embouchure'} value={blownParams.position} min={0.08} max={0.85} step={0.01} defaultValue={0.3} onChange={(v) => onBlownParamsChange({ ...blownParams, position: v })} />
              <ParamSlider label={blownParams.model === 'bowed' ? 'Rosin Grain' : 'Breath Turbulence'} value={blownParams.breathNoise} min={0} max={1.0} step={0.01} defaultValue={0.3} onChange={(v) => onBlownParamsChange({ ...blownParams, breathNoise: v })} />
              <ParamSlider label="Brightness" value={blownParams.brightness} min={0.1} max={1.0} step={0.01} defaultValue={0.58} onChange={(v) => onBlownParamsChange({ ...blownParams, brightness: v })} />
              <ParamSlider label="Vibrato Rate" value={blownParams.vibratoRate} min={1.5} max={8.5} step={0.1} unit="Hz" decimals={1} defaultValue={5.2} onChange={(v) => onBlownParamsChange({ ...blownParams, vibratoRate: v })} />
              <ParamSlider label="Vibrato Depth" value={blownParams.vibratoDepth} min={0} max={1.0} step={0.01} defaultValue={0.3} onChange={(v) => onBlownParamsChange({ ...blownParams, vibratoDepth: v })} />
            </>
          )}

          {kind === 'drum' && (
            <>
              <ParamSlider label="Shell Tuning" value={drumParams.tuning} min={0.5} max={2.0} step={0.01} unit="x" defaultValue={1.0} onChange={(v) => onDrumParamsChange({ ...drumParams, tuning: v })} />
              <ParamSlider label="Tension Sweep" value={drumParams.tensionSweep} min={0} max={1.0} step={0.01} defaultValue={0.65} onChange={(v) => onDrumParamsChange({ ...drumParams, tensionSweep: v })} />
              <ParamSlider label="Decay Length" value={drumParams.decay} min={0.3} max={2.4} step={0.05} unit="x" defaultValue={1.0} onChange={(v) => onDrumParamsChange({ ...drumParams, decay: v })} />
              <ParamSlider label="Head Damping" value={drumParams.damping} min={0} max={1.0} step={0.01} defaultValue={0.35} onChange={(v) => onDrumParamsChange({ ...drumParams, damping: v })} />
              <ParamSlider label="Wire / Metal Wash" value={drumParams.snareBuzz} min={0} max={1.0} step={0.01} defaultValue={0.62} onChange={(v) => onDrumParamsChange({ ...drumParams, snareBuzz: v })} />
              <ParamSlider label="Beater Hardness" value={drumParams.impactHardness} min={0.1} max={1.0} step={0.01} defaultValue={0.6} onChange={(v) => onDrumParamsChange({ ...drumParams, impactHardness: v })} />
            </>
          )}
        </div>
      </aside>

      {/* Main Interactive Acoustic Stage (8 cols) */}
      <section className="lg:col-span-8 flex flex-col gap-5">
        <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold text-[#EAE8E3] tracking-tight">
                {kind === 'string' && 'Digital Waveguide String'}
                {kind === 'modal' && MODAL_GEOMETRIES[modalParams.geometry].label}
                {kind === 'blown' && `Air-Column & Bow Model — ${blownParams.model.charAt(0).toUpperCase() + blownParams.model.slice(1)}`}
                {kind === 'drum' && 'Physical Membrane Percussion'}
              </h1>
              <p className="text-xs text-[#8A8E96] mt-0.5">
                {kind === 'string' && 'Fractional delay line, pluck-position comb filter, one-pole damping, and dispersion allpass.'}
                {kind === 'modal' && MODAL_GEOMETRIES[modalParams.geometry].subtitle}
                {kind === 'blown' && 'Nonlinear excitation source shaped by bore or violin-body cavity formants.'}
                {kind === 'drum' && 'Strike pads directly or press keys Z–N to trigger circular membrane and metallic ring voices.'}
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#8A8E96]">
              Base {midiToHz(baseMidi).toFixed(1)} Hz
            </div>
          </div>

          {kind === 'string' && (
            <PhysicsStringPad
              params={stringParams}
              lastPluck={lastPluck}
              onPluck={onPluckString}
              onPositionChange={(pos) => onStringParamsChange({ ...stringParams, pluckPosition: pos })}
            />
          )}

          {kind === 'modal' && (
            <ChladniPlatePad
              params={modalParams}
              lastHit={lastModalHit}
              onStrike={onStrikeModal}
            />
          )}

          {kind === 'blown' && (
            <BreathBowPad
              params={blownParams}
              onChange={(patch) => onBlownParamsChange({ ...blownParams, ...patch })}
              onTrigger={() => onPlayNote(baseMidi, 0.85)}
            />
          )}

          {kind === 'drum' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {DRUM_PADS.map((pad) => (
                <button
                  key={pad.voice}
                  onPointerDown={() => onPlayDrum(pad.voice, 0.9)}
                  className="h-[126px] text-left p-4 rounded-sm border border-[#2B3038] bg-[#111316] hover:border-amber-500/80 active:bg-amber-500/15 transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between">
                    <span className="text-sm font-medium text-[#EAE8E3]">{pad.label}</span>
                    <span className="font-mono text-[11px] text-[#787C85]">{pad.key}</span>
                  </div>
                  <span className="text-xs text-[#80848D] leading-snug">{pad.detail}</span>
                </button>
              ))}
            </div>
          )}

          {/* Mode ratio inspector strip for Modal instruments */}
          {kind === 'modal' && (
            <div className="border-t border-[#24272D] pt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#8A8E96]">
              <span className="text-[#EAE8E3]">Eigenratios</span>
              {MODAL_GEOMETRIES[modalParams.geometry].modes
                .slice(0, Math.min(8, modalParams.modesCount))
                .map((m, i) => (
                  <span key={i}>
                    f{i + 1}: {m.ratio.toFixed(3)}
                  </span>
                ))}
            </div>
          )}
        </div>

        {/* Playable Keyboard Deck */}
        {kind !== 'drum' && (
          <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs text-[#8A8E96]">
                Click keys or type <span className="font-mono text-[#EAE8E3]">A–L</span> and <span className="font-mono text-[#EAE8E3]">W E T Y U</span> to perform live.
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onBaseMidiChange(Math.max(36, baseMidi - 12))}
                  className="p-1 rounded-sm border border-[#2B3038] bg-[#111316] text-[#A3A6AD] hover:text-[#EAE8E3]"
                  aria-label="Octave down"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-xs tabular-nums text-[#EAE8E3] px-1">
                  Oct {Math.floor(baseMidi / 12) - 1}
                </span>
                <button
                  onClick={() => onBaseMidiChange(Math.min(72, baseMidi + 12))}
                  className="p-1 rounded-sm border border-[#2B3038] bg-[#111316] text-[#A3A6AD] hover:text-[#EAE8E3]"
                  aria-label="Octave up"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <KeyboardStrip baseMidi={baseMidi} activeMidi={activeMidi} onPlayNote={(m) => onPlayNote(m, 0.88)} />
          </div>
        )}
      </section>
    </div>
  );
};
