import type {
  BlownParams,
  DrumParams,
  ModalParams,
  SequencerState,
  StringParams,
  VocalParams,
  VocalPhraseNote,
} from './types';

export const STRING_PRESETS: Record<string, { label: string; params: StringParams }> = {
  acoustic: {
    label: 'Steel Acoustic',
    params: { pluckPosition: 0.22, damping: 0.38, decay: 3.1, brightness: 0.72, inharmonicity: 0.28, bodyResonance: 0.75, stereoSpread: 0.45, material: 'steel' },
  },
  nylon: {
    label: 'Classical Nylon',
    params: { pluckPosition: 0.28, damping: 0.48, decay: 2.6, brightness: 0.52, inharmonicity: 0.08, bodyResonance: 0.85, stereoSpread: 0.35, material: 'nylon' },
  },
  harp: {
    label: 'Concert Harp',
    params: { pluckPosition: 0.42, damping: 0.22, decay: 4.8, brightness: 0.62, inharmonicity: 0.14, bodyResonance: 0.9, stereoSpread: 0.75, material: 'gut' },
  },
  koto: {
    label: 'Koto / Sitar Wire',
    params: { pluckPosition: 0.11, damping: 0.18, decay: 2.9, brightness: 0.94, inharmonicity: 0.62, bodyResonance: 0.58, stereoSpread: 0.55, material: 'wire' },
  },
};

export const MODAL_PRESETS: Record<string, { label: string; params: ModalParams }> = {
  marimba: {
    label: 'Rosewood Marimba',
    params: { geometry: 'bar', strikeX: 0.44, strikeY: 0.5, malletHardness: 0.32, decay: 1.5, damping: 0.56, detune: 0.05, modesCount: 6 },
  },
  vibraphone: {
    label: 'Metal Plate',
    params: { geometry: 'plate', strikeX: 0.32, strikeY: 0.64, malletHardness: 0.56, decay: 3.4, damping: 0.28, detune: 0.12, modesCount: 9 },
  },
  bell: {
    label: 'Bronze Bell',
    params: { geometry: 'bell', strikeX: 0.22, strikeY: 0.78, malletHardness: 0.74, decay: 4.9, damping: 0.2, detune: 0.08, modesCount: 10 },
  },
  glass: {
    label: 'Crystal Glass',
    params: { geometry: 'glass', strikeX: 0.35, strikeY: 0.42, malletHardness: 0.65, decay: 4.4, damping: 0.14, detune: 0.18, modesCount: 7 },
  },
  gamelan: {
    label: 'Gamelan Slab',
    params: { geometry: 'gamelan', strikeX: 0.28, strikeY: 0.72, malletHardness: 0.68, decay: 4.2, damping: 0.24, detune: 0.36, modesCount: 7 },
  },
};

export const BLOWN_PRESETS: Record<string, { label: string; params: BlownParams }> = {
  flute: {
    label: 'Bamboo Flute',
    params: { model: 'flute', pressure: 0.58, position: 0.35, breathNoise: 0.42, vibratoRate: 5.2, vibratoDepth: 0.32, attack: 0.09, release: 0.28, brightness: 0.66 },
  },
  clarinet: {
    label: 'Reed Clarinet',
    params: { model: 'clarinet', pressure: 0.72, position: 0.48, breathNoise: 0.22, vibratoRate: 4.8, vibratoDepth: 0.18, attack: 0.06, release: 0.22, brightness: 0.54 },
  },
  brass: {
    label: 'French Horn',
    params: { model: 'brass', pressure: 0.68, position: 0.42, breathNoise: 0.18, vibratoRate: 4.4, vibratoDepth: 0.2, attack: 0.12, release: 0.35, brightness: 0.62 },
  },
  bowed: {
    label: 'Bowed Cello',
    params: { model: 'bowed', pressure: 0.64, position: 0.22, breathNoise: 0.36, vibratoRate: 5.4, vibratoDepth: 0.42, attack: 0.22, release: 0.48, brightness: 0.48 },
  },
};

export const DEFAULT_DRUM_PARAMS: DrumParams = {
  tuning: 1.0,
  tensionSweep: 0.65,
  decay: 1.0,
  damping: 0.35,
  snareBuzz: 0.62,
  impactHardness: 0.6,
};

export const DEFAULT_VOCAL_PARAMS: VocalParams = {
  f1: 740,
  f2: 1090,
  f3: 2440,
  f4: 3300,
  pitchHz: 220,
  tension: 0.58,
  breathiness: 0.24,
  nasality: 0.1,
  vibratoRate: 5.3,
  vibratoDepth: 0.36,
  tractLength: 1.0,
  choirSpread: 0.48,
};

export const VOCAL_PHRASE_PRESETS: Record<string, { label: string; notes: VocalPhraseNote[] }> = {
  aurora: {
    label: 'Choir Cadence',
    notes: [
      { phoneme: 'a', consonant: 'm', degree: 0, beats: 1.5 },
      { phoneme: 'o', consonant: 'none', degree: 4, beats: 1.0 },
      { phoneme: 'u', consonant: 'n', degree: 7, beats: 1.5 },
      { phoneme: 'i', consonant: 'none', degree: 5, beats: 1.0 },
      { phoneme: 'e', consonant: 't', degree: 4, beats: 1.0 },
      { phoneme: 'a', consonant: 'none', degree: 0, beats: 2.0 },
    ],
  },
  syllables: {
    label: 'Speech Study',
    notes: [
      { phoneme: 'a', consonant: 'p', degree: 0, beats: 0.6 },
      { phoneme: 'i', consonant: 't', degree: 2, beats: 0.6 },
      { phoneme: 'o', consonant: 'k', degree: 4, beats: 0.6 },
      { phoneme: 'u', consonant: 's', degree: 2, beats: 0.7 },
      { phoneme: 'e', consonant: 'f', degree: 0, beats: 0.8 },
    ],
  },
  drone: {
    label: 'Harmonic Chant',
    notes: [
      { phoneme: 'o', consonant: 'none', degree: -12, beats: 2.5 },
      { phoneme: 'a', consonant: 'none', degree: -5, beats: 2.5 },
      { phoneme: 'u', consonant: 'none', degree: 0, beats: 2.5 },
    ],
  },
};

function makeEmptySteps() {
  return Array.from({ length: 16 }, () => ({
    active: false,
    velocity: 0.8,
    noteOffset: 0,
    phonemeIdx: 3,
  }));
}

export const SEQUENCER_PRESETS: Record<string, { label: string; state: SequencerState }> = {
  glass: {
    label: 'Glass Minimalism',
    state: {
      bpm: 112,
      swing: 0.1,
      humanize: 0.18,
      rootMidi: 57, // A3
      scale: 'minor',
      tracks: [
        {
          id: 'string',
          name: 'Plucked String',
          kind: 'string',
          muted: false,
          solo: false,
          volume: 0.82,
          pan: -0.25,
          octave: 0,
          steps: [
            { active: true, velocity: 0.9, noteOffset: 0 },
            { active: false, velocity: 0.7, noteOffset: 2 },
            { active: true, velocity: 0.68, noteOffset: 4 },
            { active: false, velocity: 0.7, noteOffset: 0 },
            { active: true, velocity: 0.82, noteOffset: 2 },
            { active: false, velocity: 0.7, noteOffset: 4 },
            { active: true, velocity: 0.74, noteOffset: 6 },
            { active: false, velocity: 0.7, noteOffset: 4 },
            { active: true, velocity: 0.86, noteOffset: 3 },
            { active: false, velocity: 0.7, noteOffset: 5 },
            { active: true, velocity: 0.68, noteOffset: 4 },
            { active: false, velocity: 0.7, noteOffset: 2 },
            { active: true, velocity: 0.78, noteOffset: 0 },
            { active: true, velocity: 0.45, noteOffset: 4 },
            { active: false, velocity: 0.7, noteOffset: 2 },
            { active: true, velocity: 0.58, noteOffset: -1 },
          ],
        },
        {
          id: 'modal',
          name: 'Modal Bell',
          kind: 'modal',
          muted: false,
          solo: false,
          volume: 0.7,
          pan: 0.3,
          octave: 1,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [0, 3, 6, 10, 12, 15].includes(i),
            velocity: i % 4 === 0 ? 0.85 : 0.58,
            noteOffset: [4, 2, 0, 5, 4, 7][[0, 3, 6, 10, 12, 15].indexOf(i)] ?? 0,
          })),
        },
        {
          id: 'vocal',
          name: 'Vocal Formant',
          kind: 'vocal',
          muted: false,
          solo: false,
          volume: 0.55,
          pan: 0,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: i === 0 || i === 8,
            velocity: 0.72,
            noteOffset: i === 0 ? 0 : 4,
            phonemeIdx: i === 0 ? 3 : 5,
          })),
        },
        {
          id: 'kick',
          name: 'Membrane Kick',
          kind: 'kick',
          muted: false,
          solo: false,
          volume: 0.9,
          pan: 0,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [0, 6, 8, 14].includes(i),
            velocity: i % 8 === 0 ? 0.95 : 0.65,
          })),
        },
        {
          id: 'snare',
          name: 'Wire Snare',
          kind: 'snare',
          muted: false,
          solo: false,
          volume: 0.72,
          pan: 0.08,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [4, 12].includes(i),
            velocity: 0.8,
          })),
        },
        {
          id: 'hihat',
          name: 'Metallic Hat',
          kind: 'hihat',
          muted: false,
          solo: false,
          volume: 0.52,
          pan: 0.25,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: i % 2 === 0 || i === 15,
            velocity: i % 4 === 2 ? 0.72 : 0.36,
          })),
        },
      ],
    },
  },
  folk: {
    label: 'Acoustic Fingerstyle',
    state: {
      bpm: 96,
      swing: 0.14,
      humanize: 0.26,
      rootMidi: 55, // G3
      scale: 'pentatonic',
      tracks: [
        {
          id: 'string',
          name: 'Plucked String',
          kind: 'string',
          muted: false,
          solo: false,
          volume: 0.9,
          pan: -0.15,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [0, 2, 4, 6, 7, 8, 10, 12, 14].includes(i),
            velocity: i % 4 === 0 ? 0.92 : 0.62,
            noteOffset: [0, 2, 4, 3, 2, 1, 4, 5, 2][i % 9],
          })),
        },
        {
          id: 'modal',
          name: 'Modal Bell',
          kind: 'modal',
          muted: false,
          solo: false,
          volume: 0.62,
          pan: 0.32,
          octave: 1,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [0, 8, 12].includes(i),
            velocity: 0.74,
            noteOffset: i === 0 ? 4 : i === 8 ? 5 : 2,
          })),
        },
        {
          id: 'vocal',
          name: 'Vocal Formant',
          kind: 'vocal',
          muted: true,
          solo: false,
          volume: 0.45,
          pan: 0,
          octave: 0,
          steps: makeEmptySteps(),
        },
        {
          id: 'kick',
          name: 'Membrane Kick',
          kind: 'kick',
          muted: false,
          solo: false,
          volume: 0.85,
          pan: 0,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [0, 8, 10].includes(i),
            velocity: 0.88,
          })),
        },
        {
          id: 'snare',
          name: 'Wire Snare',
          kind: 'snare',
          muted: false,
          solo: false,
          volume: 0.64,
          pan: 0,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [4, 12].includes(i),
            velocity: 0.72,
          })),
        },
        {
          id: 'hihat',
          name: 'Metallic Hat',
          kind: 'hihat',
          muted: false,
          solo: false,
          volume: 0.48,
          pan: 0.2,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: i % 2 === 0,
            velocity: i % 4 === 0 ? 0.48 : 0.32,
          })),
        },
      ],
    },
  },
  kyoto: {
    label: 'Hirajoshi Bells',
    state: {
      bpm: 84,
      swing: 0.04,
      humanize: 0.2,
      rootMidi: 62, // D4
      scale: 'hirajoshi',
      tracks: [
        {
          id: 'string',
          name: 'Plucked String',
          kind: 'string',
          muted: false,
          solo: false,
          volume: 0.8,
          pan: -0.35,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [0, 5, 10, 14].includes(i),
            velocity: 0.8,
            noteOffset: [0, 3, 4, 2][[0, 5, 10, 14].indexOf(i)] ?? 0,
          })),
        },
        {
          id: 'modal',
          name: 'Modal Bell',
          kind: 'modal',
          muted: false,
          solo: false,
          volume: 0.85,
          pan: 0.3,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [0, 2, 4, 7, 8, 12, 15].includes(i),
            velocity: i % 4 === 0 ? 0.86 : 0.56,
            noteOffset: [0, 2, 4, 3, 5, 2, 1][[0, 2, 4, 7, 8, 12, 15].indexOf(i)] ?? 0,
          })),
        },
        {
          id: 'vocal',
          name: 'Vocal Formant',
          kind: 'vocal',
          muted: false,
          solo: false,
          volume: 0.62,
          pan: 0,
          octave: -1,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: i === 0 || i === 12,
            velocity: 0.72,
            noteOffset: i === 0 ? 0 : 2,
            phonemeIdx: i === 0 ? 4 : 0,
          })),
        },
        {
          id: 'kick',
          name: 'Membrane Kick',
          kind: 'kick',
          muted: false,
          solo: false,
          volume: 0.82,
          pan: 0,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [0, 9].includes(i),
            velocity: 0.9,
          })),
        },
        {
          id: 'snare',
          name: 'Wire Snare',
          kind: 'snare',
          muted: false,
          solo: false,
          volume: 0.5,
          pan: 0.1,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: i === 11,
            velocity: 0.52,
          })),
        },
        {
          id: 'hihat',
          name: 'Metallic Hat',
          kind: 'hihat',
          muted: false,
          solo: false,
          volume: 0.38,
          pan: 0.3,
          octave: 0,
          steps: makeEmptySteps().map((s, i) => ({
            ...s,
            active: [3, 7, 15].includes(i),
            velocity: 0.42,
          })),
        },
      ],
    },
  },
};
