import { NOTE_NAMES } from './scales';
import type { ScoreToken, ScoreTrack } from './scoreParser';

const DIATONIC_SEMITONES = [0, 2, 4, 5, 7, 9, 11]; // C, D, E, F, G, A, B
const DIATONIC_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/**
 * Converts a diatonic staff step (C0 = 0, C4 = 28, B4 = 34...) back to a clean note token.
 */
export function diatonicStepToNote(step: number, preferFlats: boolean): string {
  const octave = Math.floor(step / 7);
  const idx = ((step % 7) + 7) % 7;
  const semi = DIATONIC_SEMITONES[idx];
  const midi = (octave + 1) * 12 + semi;
  return midiToNoteToken(midi, preferFlats);
}

export function midiToNoteToken(midi: number, preferFlats: boolean): string {
  const clamped = Math.max(24, Math.min(96, Math.round(midi)));
  const octave = Math.floor(clamped / 12) - 1;
  const pc = ((clamped % 12) + 12) % 12;
  const name = preferFlats ? FLAT_NAMES[pc] : NOTE_NAMES[pc];
  return `${name}${octave}`;
}

export function noteTokenToMidi(raw: string): number | null {
  const clean = raw.replace(/"[^"]*"/, '').replace(/[!?]+$/, '');
  const m = clean.match(/^([A-Ga-g])([#b]?)(-?\d)$/);
  if (!m) return null;
  const letter = m[1].toUpperCase();
  const acc = m[2];
  const oct = parseInt(m[3], 10);
  const idx = DIATONIC_LETTERS.indexOf(letter);
  if (idx < 0) return null;
  let semi = DIATONIC_SEMITONES[idx];
  if (acc === '#') semi += 1;
  if (acc === 'b') semi -= 1;
  return (oct + 1) * 12 + semi;
}

export function preserveDecorations(oldRaw: string, newBase: string): string {
  const vowelMatch = oldRaw.match(/"([^"]*)"/);
  const accentMatch = oldRaw.match(/([!?]+)$/);
  const vowel = vowelMatch ? `"${vowelMatch[1]}"` : '';
  const accent = accentMatch ? accentMatch[1] : '';
  return `${newBase}${accent}${vowel}`;
}

export function shiftNoteRaw(oldRaw: string, deltaSemitones: number, preferFlats: boolean): string {
  const midi = noteTokenToMidi(oldRaw);
  if (midi === null) return oldRaw;
  const next = midiToNoteToken(midi + deltaSemitones, preferFlats);
  return preserveDecorations(oldRaw, next);
}

export function setRawAccent(oldRaw: string, mode: 'normal' | 'accent' | 'soft'): string {
  const vowelMatch = oldRaw.match(/"([^"]*)"/);
  const base = oldRaw.replace(/"[^"]*"/, '').replace(/[!?]+$/, '');
  const vowel = vowelMatch ? `"${vowelMatch[1]}"` : '';
  const suffix = mode === 'accent' ? '!' : mode === 'soft' ? '?' : '';
  return `${base}${suffix}${vowel}`;
}

export function setRawVowel(oldRaw: string, vowel: string): string {
  const base = oldRaw.replace(/"[^"]*"/, '');
  return `${base}"${vowel}"`;
}

export function cycleDrumHit(raw: string): string {
  if (raw === '.' || raw === '-' || raw === 'r' || raw === 'R') return 'x';
  if (raw === 'x') return 'X';
  if (raw === 'X') return 'o';
  return '.';
}

function normalizeDrumKey(label: string): string | null {
  const l = label.toLowerCase().trim();
  if (l.startsWith('kick') || l === 'bd') return 'kick';
  if (l.startsWith('snare') || l === 'sd') return 'snare';
  if (l.startsWith('hat') || l.startsWith('hh') || l.startsWith('hihat')) return 'hihat';
  if (l.startsWith('tom')) return 'tom';
  if (l.startsWith('rim') || l.startsWith('clap')) return 'rim';
  if (l.startsWith('cym') || l.startsWith('ride') || l.startsWith('crash')) return 'cymbal';
  return null;
}

/**
 * Replaces a single token inside a specific track's measure directly in the plain-text score,
 * keeping comments, header directives, other tracks, and bar formatting intact.
 */
export function replaceTokenInScoreText(
  scoreText: string,
  track: ScoreTrack,
  barIndex: number,
  stepInBar: number,
  newToken: string
): string {
  const lines = scoreText.split('\n');
  let activeTrackMatches = false;
  let barsSeen = 0;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const commentIdx = (() => {
      const hash = rawLine.indexOf('#');
      const slash = rawLine.indexOf('//');
      if (hash < 0) return slash;
      if (slash < 0) return hash;
      return Math.min(hash, slash);
    })();
    const codePart = commentIdx >= 0 ? rawLine.slice(0, commentIdx) : rawLine;
    const commentPart = commentIdx >= 0 ? rawLine.slice(commentIdx) : '';
    const trimmed = codePart.trim();
    if (!trimmed) continue;

    // Section header: [Track Name | ...]
    const secMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (secMatch) {
      const inner = secMatch[1].trim();
      if (track.drumLane) {
        activeTrackMatches = false;
      } else {
        const [namePart] = inner.split('|').map((s) => s.trim());
        activeTrackMatches = (namePart || '').toLowerCase() === track.name.toLowerCase();
      }
      continue;
    }

    // Drum lane prefix: Kick: | ... |
    const laneMatch = codePart.match(/^(\s*[A-Za-z]+\s*:\s*)(.*)$/);
    if (laneMatch && track.drumLane) {
      const laneKey = normalizeDrumKey(laneMatch[1].replace(':', ''));
      if (laneKey === track.drumLane && laneMatch[2].includes('|')) {
        const updated = updateMeasureChunk(laneMatch[2], barsSeen, barIndex, stepInBar, newToken);
        barsSeen += updated.count;
        if (updated.changed) {
          lines[i] = laneMatch[1] + updated.text + commentPart;
          return lines.join('\n');
        }
      }
      continue;
    }

    // Melodic track measure line
    if (!track.drumLane && activeTrackMatches && codePart.includes('|')) {
      const updated = updateMeasureChunk(codePart, barsSeen, barIndex, stepInBar, newToken);
      barsSeen += updated.count;
      if (updated.changed) {
        lines[i] = updated.text + commentPart;
        return lines.join('\n');
      }
    }
  }

  return scoreText;
}

function updateMeasureChunk(
  segment: string,
  startBarIdx: number,
  targetBarIdx: number,
  stepInBar: number,
  newToken: string
): { text: string; count: number; changed: boolean } {
  const parts = segment.split('|');
  let barCursor = startBarIdx;
  let changed = false;

  for (let p = 0; p < parts.length; p++) {
    const content = parts[p];
    if (!content.trim()) continue;
    if (barCursor === targetBarIdx) {
      const tokens = content.trim().split(/\s+/).filter(Boolean);
      if (stepInBar >= 0 && stepInBar < tokens.length) {
        tokens[stepInBar] = newToken;
        parts[p] = ` ${tokens.join(' ')} `;
        changed = true;
      }
    }
    barCursor += 1;
  }

  return {
    text: parts.join('|'),
    count: barCursor - startBarIdx,
    changed,
  };
}

export function buildChordTokenForEdit(token: ScoreToken, deltaSemitones: number, preferFlats: boolean): string | null {
  if (token.type !== 'chord') return null;
  // Bracketed voicing [C4,E4,G4]
  const clean = token.raw.replace(/"[^"]*"/, '').replace(/[!?]+$/, '');
  if (clean.startsWith('[') && clean.endsWith(']')) {
    const shifted = clean
      .slice(1, -1)
      .split(',')
      .map((part) => {
        const m = noteTokenToMidi(part.trim());
        return m === null ? part.trim() : midiToNoteToken(m + deltaSemitones, preferFlats);
      })
      .join(',');
    return preserveDecorations(token.raw, `[${shifted}]`);
  }
  // Named chord symbol (e.g., Dm7, Bbmaj7, G)
  const cm = clean.match(/^([A-Ga-g])([#b]?)(.*)$/);
  if (!cm) return null;
  const idx = DIATONIC_LETTERS.indexOf(cm[1].toUpperCase());
  if (idx < 0) return null;
  let semi = DIATONIC_SEMITONES[idx];
  if (cm[2] === '#') semi += 1;
  if (cm[2] === 'b') semi -= 1;
  const nextSemi = ((semi + deltaSemitones) % 12 + 12) % 12;
  const rootName = preferFlats ? FLAT_NAMES[nextSemi] : NOTE_NAMES[nextSemi];
  return preserveDecorations(token.raw, `${rootName}${cm[3]}`);
}
