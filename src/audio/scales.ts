import type { ScaleId } from './types';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SCALES: Record<ScaleId, { label: string; intervals: number[] }> = {
  major: { label: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
  minor: { label: 'Natural Minor', intervals: [0, 2, 3, 5, 7, 8, 10] },
  pentatonic: { label: 'Pentatonic', intervals: [0, 2, 4, 7, 9] },
  dorian: { label: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10] },
  lydian: { label: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11] },
  hirajoshi: { label: 'Hirajoshi', intervals: [0, 2, 3, 7, 8] },
};

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToName(midi: number): string {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function degreeToMidi(rootMidi: number, scale: ScaleId, degree: number, octaveShift = 0): number {
  const intervals = SCALES[scale].intervals;
  const len = intervals.length;
  const oct = Math.floor(degree / len);
  const idx = ((degree % len) + len) % len;
  return rootMidi + octaveShift * 12 + oct * 12 + intervals[idx];
}

export function hzToNoteLabel(hz: number): string {
  if (!Number.isFinite(hz) || hz <= 0) return '--';
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  return midiToName(midi);
}
