export type StudioTab = 'instruments' | 'vocal' | 'sfx' | 'sequencer' | 'score';

export type InstrumentKind = 'string' | 'modal' | 'blown' | 'drum';

export type ReverbSpace = 'room' | 'hall' | 'cathedral' | 'plate';

export interface StringParams {
  pluckPosition: number; // 0.05..0.5
  damping: number; // 0.05..0.98
  decay: number; // 0.4..6.0 s
  brightness: number; // 0.1..1.0 (pick stiffness)
  inharmonicity: number; // 0..1.0 (string stiffness/dispersion)
  bodyResonance: number; // 0..1.0
  stereoSpread: number; // 0..1.0
  material: 'nylon' | 'steel' | 'gut' | 'wire';
}

export type ModalGeometry = 'bar' | 'plate' | 'bell' | 'membrane' | 'glass' | 'gamelan';

export interface ModalParams {
  geometry: ModalGeometry;
  strikeX: number; // 0.05..0.95
  strikeY: number; // 0.05..0.95
  malletHardness: number; // 0.1..1.0
  decay: number; // 0.3..7.0 s
  damping: number; // 0.05..0.95
  detune: number; // 0..1.0 (inharmonic spread / shimmering pair)
  modesCount: number; // 4..12
}

export type BlownModel = 'flute' | 'clarinet' | 'brass' | 'bowed';

export interface BlownParams {
  model: BlownModel;
  pressure: number; // 0.15..1.0 (bow force or breath pressure)
  position: number; // 0.08..0.85 (bow point or embouchure offset)
  breathNoise: number; // 0..1.0 (turbulence / rosin grain)
  vibratoRate: number; // 1..9 Hz
  vibratoDepth: number; // 0..1.0
  attack: number; // 0.01..0.5 s
  release: number; // 0.05..1.2 s
  brightness: number; // 0.1..1.0
}

export type DrumVoice = 'kick' | 'snare' | 'tom' | 'rim' | 'hihat' | 'cymbal';

export interface DrumParams {
  tuning: number; // 0.5..2.0 multiplier
  tensionSweep: number; // 0..1.0 nonlinear membrane tension pitch rise
  decay: number; // 0.1..2.2 s
  damping: number; // 0..1.0
  snareBuzz: number; // 0..1.0 wire rattle or metallic wash
  impactHardness: number; // 0.1..1.0 beater click
}

export interface VocalPhoneme {
  id: string;
  symbol: string;
  label: string;
  f1: number;
  f2: number;
  f3: number;
  f4: number;
  b1: number;
  b2: number;
  b3: number;
  jaw: number; // 0..1
  tongueX: number; // 0..1 (0 back, 1 front)
  tongueY: number; // 0..1 (0 low, 1 high)
  lips: number; // 0..1 (0 spread, 1 rounded)
  nasality: number; // 0..1
}

export interface VocalParams {
  f1: number;
  f2: number;
  f3: number;
  f4: number;
  pitchHz: number;
  tension: number; // 0.1..1.0 glottal open quotient / pressed voice
  breathiness: number; // 0..1.0 aspiration noise
  nasality: number; // 0..1.0 velum coupling
  vibratoRate: number; // 2..8 Hz
  vibratoDepth: number; // 0..1.0
  tractLength: number; // 0.72..1.35 (smaller = child/soprano, larger = bass)
  choirSpread: number; // 0..1.0 multi-voice chorus detune
}

export interface VocalPhraseNote {
  phoneme: string;
  consonant?: 'none' | 'p' | 't' | 'k' | 's' | 'm' | 'n' | 'f';
  degree: number; // semitones relative to root
  beats: number; // duration in beats
}

export type SfxKind =
  | 'bounce'
  | 'glass'
  | 'footsteps'
  | 'rain'
  | 'wind'
  | 'ocean'
  | 'fire'
  | 'electric'
  | 'spring';

export interface SfxParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue: number;
}

export interface SfxModelDef {
  id: SfxKind;
  name: string;
  subtitle: string;
  equation: string;
  description: string;
  durationSec: number;
  params: SfxParamDef[];
}

export type ScaleId = 'major' | 'minor' | 'pentatonic' | 'dorian' | 'lydian' | 'hirajoshi';

export type SequencerTrackKind = 'string' | 'modal' | 'vocal' | 'kick' | 'snare' | 'hihat';

export interface SequencerStep {
  active: boolean;
  velocity: number; // 0.15..1.0
  noteOffset: number; // scale degree index for melodic tracks
  phonemeIdx?: number; // for vocal track
}

export interface SequencerTrack {
  id: string;
  name: string;
  kind: SequencerTrackKind;
  muted: boolean;
  solo: boolean;
  volume: number; // 0..1
  pan: number; // -1..1
  octave: number;
  steps: SequencerStep[];
}

export interface SequencerState {
  bpm: number;
  swing: number; // 0..0.45
  humanize: number; // 0..1.0
  rootMidi: number; // e.g., 60 = C4
  scale: ScaleId;
  tracks: SequencerTrack[];
}

export interface LastPluckEvent {
  time: number;
  position: number;
  freq: number;
  velocity: number;
  damping: number;
  decay: number;
}

export interface LastModalHitEvent {
  time: number;
  x: number;
  y: number;
  geometry: ModalGeometry;
  velocity: number;
  freq: number;
  decay: number;
}
