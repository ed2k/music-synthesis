import { triggerBlownNote } from './dsp/blownBowed';
import { triggerStringNote } from './dsp/karplusStrong';
import { triggerDrumVoice } from './dsp/membraneDrums';
import { triggerModalNote } from './dsp/modalSynth';
import { renderSfxBuffer } from './dsp/sfxModels';
import { findPhoneme, triggerVocalNote } from './dsp/vocalTract';
import { audioEngine } from './engine';
import { createImpulseResponse } from './reverb';
import { NOTE_NAMES, midiToHz } from './scales';
import type { DrumVoice, ModalGeometry, ReverbSpace, SfxKind, StringParams } from './types';

export type ScoreInstrumentKind =
  | 'steel'
  | 'nylon'
  | 'harp'
  | 'koto'
  | 'bell'
  | 'marimba'
  | 'glass'
  | 'gamelan'
  | 'plate'
  | 'flute'
  | 'clarinet'
  | 'horn'
  | 'cello'
  | 'vocal'
  | 'rain'
  | 'drums';

export interface ScoreToken {
  raw: string;
  barIndex: number;
  stepInBar: number;
  totalStepsInBar: number;
  type: 'note' | 'chord' | 'rest' | 'hold' | 'hit' | 'dynamic';
  freqs: number[];
  velocity: number; // 0..1
  holdSteps: number; // computed duration in subdivisions
  vowel?: string; // for vocal tracks
  drumVoice?: DrumVoice;
  label: string;
  line: number;
}

export interface ScoreTrack {
  id: string;
  name: string;
  instrument: ScoreInstrumentKind;
  drumLane?: DrumVoice;
  vowels: string[];
  volume: number;
  bars: ScoreToken[][];
  maxBars: number;
}

export interface ParsedScore {
  title: string;
  tempo: number;
  key: string;
  timeNum: number;
  timeDen: number;
  swing: number;
  reverbSpace: ReverbSpace;
  reverbMix: number;
  defaultVelocity: number;
  totalBars: number;
  tracks: ScoreTrack[];
  warnings: string[];
}

export interface ScorePreset {
  id: string;
  name: string;
  subtitle: string;
  text: string;
}

export const SCORE_PRESETS: ScorePreset[] = [
  {
    id: 'autumn',
    name: 'Autumn Courtyard',
    subtitle: 'D minor · fingerstyle guitar, flute, choir & drums',
    text: `Title: Autumn Courtyard
Tempo: 96
Key: D minor
Time: 4/4
Space: hall 36%
Swing: 10%
Dynamics: mf

[Guitar | steel]
| D3 F3 A3 D4 . A3 F3 E3 | Bb2 D3 F3 Bb3 . F3 D3 C3 |
| C3 E3 G3 C4 . G3 E3 D3 | A2 C#3 E3 A3 ~ ~ ~ .    |

[Strum | nylon]
| Dm7 _ _ _ Dm7? _ _ _ | Bbmaj7 _ _ _ Bbmaj7? _ _ _ |
| C7 _ _ _ C7? _ _ _   | A7 _ _ _ ~ _ _ .           |

[Flute | flute]
| . . A4 ~ G4 F4 E4 ~ | D4 ~ ~ . F4 G4 A4 ~ |
| G4 ~ E4 ~ C4 ~ D4 E4 | C#4 ~ ~ ~ . . . .  |

[Choir | vocal a o u e]
| D3 ~ ~ ~ ~ ~ ~ ~ | Bb2 ~ ~ ~ ~ ~ ~ ~ |
| C3 ~ ~ ~ ~ ~ ~ ~ | A2 ~ ~ ~ ~ ~ ~ ~  |

[Drums]
Kick:  | x . . . x . x . | x . . . x . . o | x . . . x . x . | x . . . . . . . |
Snare: | . . . . x . . . | . . . . x . . . | . . . . x . . . | . . . . x . . o |
Hat:   | x . o . x . x o | x . o . x . o x | x . o . x . x o | x . . . . . . . |`,
  },
  {
    id: 'morning-harp',
    name: 'Morning Harp & Glass',
    subtitle: 'F Lydian · harp arpeggios, glass bowls, cello & choir',
    text: `Title: Morning Harp & Glass
Tempo: 78
Key: F lydian
Time: 4/4
Space: cathedral 52%
Dynamics: mp

[Harp | harp]
| F3 A3 C4 E4 G4 E4 C4 A3 | G3 B3 D4 F#4 A4 F#4 D4 B3 |
| E3 G3 B3 D4 G4 D4 B3 G3 | A3 C4 E4 G4 B4 ~ ~ .      |

[Glass | glass]
| F5 . . C5 . . E5 . | . G5 . . D5 . . . |
| E5 . . B4 . . G5 . | A5 ~ ~ . . . . .  |

[Cello | cello]
| F2 ~ ~ ~ ~ ~ ~ ~ | G2 ~ ~ ~ ~ ~ ~ ~ |
| E2 ~ ~ ~ ~ ~ ~ ~ | A2 ~ ~ ~ ~ ~ ~ ~ |

[Choir | vocal o a u i]
| Fmaj7 ~ ~ ~ ~ ~ ~ ~ | G ~ ~ ~ ~ ~ ~ ~ |
| Em7 ~ ~ ~ ~ ~ ~ ~   | Am7 ~ ~ ~ ~ ~ ~ ~ |`,
  },
  {
    id: 'kyoto-rain',
    name: 'Kyoto Rain',
    subtitle: 'D Hirajoshi · koto, gamelan, bamboo flute & rain',
    text: `Title: Kyoto Rain
Tempo: 84
Key: D hirajoshi
Time: 4/4
Space: room 40%
Dynamics: mf

[Rain | rain]
| x . . . . . . . | . . . . . . . . | x . . . . . . . | . . . . . . . . |

[Koto | koto]
| D3 . A3 D4 . E4 F4 . | A3 . G3 F3 . E3 D3 . |
| D3 . F3 G3 . A3 D4 . | E4 . D4 A3 ~ ~ ~ .   |

[Gamelan | gamelan]
| D4 . . . . . A4 . | . . F4 . . . . . |
| D4 . . . . . G4 . | . . E4 . D4 ~ ~ . |

[Bamboo | flute]
| . . D5 ~ E5 F5 ~ . | . A4 ~ G4 F4 ~ ~ . |
| . . F5 ~ G5 A5 ~ . | . E5 ~ D5 ~ ~ ~ .  |

[Drums]
Tom: | x . . . . . o . | . . . x . . . . | x . . . . . o . | . . . . x . . . |
Rim: | . . . . x . . . | . . o . . . x . | . . . . x . . . | . . . . . . . . |`,
  },
  {
    id: 'campfire',
    name: 'Campfire Strums',
    subtitle: 'G major · acoustic chords, bass walk & groove',
    text: `Title: Campfire Strums
Tempo: 108
Key: G major
Time: 4/4
Space: room 26%
Swing: 14%
Dynamics: mf

[Guitar | steel]
| G! . G? G D . G? . | Em! . Em? Em B . Em? . |
| C! . C? C G . C? . | D! . Dsus4 D D7 . . .  |

[Bass | nylon]
| G2 ~ . G2 B2 ~ . B2 | E2 ~ . E2 G2 ~ . G2 |
| C2 ~ . C2 E2 ~ . E2 | D2 ~ . D2 F#2 ~ A2 . |

[Melody | clarinet]
| B4 . A4 G4 . A4 B4 ~ | G4 . . . E4 . G4 A4 |
| G4 . E4 C4 . E4 G4 ~ | F#4 ~ ~ . A4 . G4 ~ |

[Drums]
Kick:  | x . . o x . . . | x . . o x . . . | x . . o x . . . | x . . . x . o . |
Snare: | . . x . . . x . | . . x . . . x . | . . x . . . x . | . . x . . . x o |
Hat:   | x o x o x o x o | x o x o x o x o | x o x o x o x o | x o x o x . . . |`,
  },
  {
    id: 'minimal-bells',
    name: 'Interlocking Bells',
    subtitle: 'A minor · marimba & bell phase pattern',
    text: `Title: Interlocking Bells
Tempo: 118
Key: A minor
Time: 4/4
Space: plate 38%
Dynamics: mf

[Marimba | marimba]
| A3 C4 E4 A4 E4 C4 A3 E3 | G3 B3 D4 G4 D4 B3 G3 D3 |
| F3 A3 C4 F4 C4 A3 F3 C3 | E3 G3 B3 E4 B3 G3 E3 B2 |

[Bells | bell]
| A4 . E5 . A4 . C5 . | G4 . D5 . G4 . B4 . |
| F4 . C5 . F4 . A4 . | E4 . B4 . G#4 . E5 . |

[Cello | cello]
| A2 ~ ~ ~ E3 ~ ~ ~ | G2 ~ ~ ~ D3 ~ ~ ~ |
| F2 ~ ~ ~ C3 ~ ~ ~ | E2 ~ ~ ~ B2 ~ ~ ~ |

[Drums]
Kick: | x . . . x . . . | x . . . x . x . | x . . . x . . . | x . . x . . . . |
Hat:  | . x . x . x . x | . x . x . x . x | . x . x . x . x | . x . x . . . . |`,
  },
];

const DYNAMICS_MAP: Record<string, number> = {
  pp: 0.24,
  p: 0.38,
  mp: 0.54,
  mf: 0.72,
  f: 0.88,
  ff: 1.0,
};

const CHORD_INTERVALS: Record<string, number[]> = {
  maj: [0, 4, 7],
  '': [0, 4, 7],
  m: [0, 3, 7],
  min: [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  min7: [0, 3, 7, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  '5': [0, 7, 12],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
};

function letterToSemitone(letter: string, acc: string): number {
  let idx = NOTE_NAMES.indexOf(letter.toUpperCase());
  if (idx < 0) idx = 0;
  if (acc === '#') idx += 1;
  if (acc === 'b') idx -= 1;
  return idx;
}

function parseSingleNote(token: string, defaultOctave: number): { hz: number; octave: number } | null {
  const m = token.match(/^([A-Ga-g])([#b]?)(-?\d)?$/);
  if (!m) return null;
  const semi = letterToSemitone(m[1], m[2]);
  const oct = m[3] !== undefined ? parseInt(m[3], 10) : defaultOctave;
  const midi = (oct + 1) * 12 + semi;
  return { hz: midiToHz(midi), octave: oct };
}

function parseChordSymbol(token: string, defaultOctave = 3): number[] | null {
  const m = token.match(/^([A-Ga-g])([#b]?)(maj7|min7|madd9|add9|sus2|sus4|dim|aug|min|maj|m7|m|7|5)?$/);
  if (!m) return null;
  const qual = m[3] ?? '';
  // Single bare note without quality & with lowercase or no quality shouldn't masquerade as chord unless uppercase + chord quality
  if (qual === '' && m[1] === m[1].toLowerCase()) return null;
  const ivs = CHORD_INTERVALS[qual];
  if (!ivs) return null;
  const semi = letterToSemitone(m[1], m[2]);
  const rootMidi = (defaultOctave + 1) * 12 + semi;
  return ivs.map((iv) => midiToHz(rootMidi + iv));
}

function normalizeInstrument(raw: string): { kind: ScoreInstrumentKind; vowels: string[] } {
  const lower = raw.toLowerCase().trim();
  const vowelMatches = lower.match(/vocal\s+(.+)/);
  if (vowelMatches) {
    const vowels = vowelMatches[1]
      .replace(/["']/g, '')
      .split(/[\s,]+/)
      .filter((v) => ['a', 'e', 'i', 'o', 'u', 'ae', 'schwa', 'y'].includes(v));
    return { kind: 'vocal', vowels: vowels.length ? vowels : ['a', 'o', 'u', 'e'] };
  }
  if (lower.includes('nylon') || lower.includes('classical')) return { kind: 'nylon', vowels: [] };
  if (lower.includes('harp')) return { kind: 'harp', vowels: [] };
  if (lower.includes('koto') || lower.includes('sitar')) return { kind: 'koto', vowels: [] };
  if (lower.includes('guitar') || lower.includes('steel') || lower.includes('pluck') || lower.includes('string')) return { kind: 'steel', vowels: [] };
  if (lower.includes('marimba') || lower.includes('xylo') || lower.includes('bar')) return { kind: 'marimba', vowels: [] };
  if (lower.includes('glass') || lower.includes('crystal')) return { kind: 'glass', vowels: [] };
  if (lower.includes('gamelan')) return { kind: 'gamelan', vowels: [] };
  if (lower.includes('plate')) return { kind: 'plate', vowels: [] };
  if (lower.includes('bell') || lower.includes('chime')) return { kind: 'bell', vowels: [] };
  if (lower.includes('flute')) return { kind: 'flute', vowels: [] };
  if (lower.includes('clarinet') || lower.includes('reed')) return { kind: 'clarinet', vowels: [] };
  if (lower.includes('horn') || lower.includes('brass') || lower.includes('trumpet')) return { kind: 'horn', vowels: [] };
  if (lower.includes('cello') || lower.includes('violin') || lower.includes('bow')) return { kind: 'cello', vowels: [] };
  if (lower.includes('vocal') || lower.includes('choir') || lower.includes('voice')) return { kind: 'vocal', vowels: ['a', 'o', 'u', 'e'] };
  if (lower.includes('rain') || lower.includes('water')) return { kind: 'rain', vowels: [] };
  if (lower.includes('drum') || lower.includes('perc')) return { kind: 'drums', vowels: [] };
  return { kind: 'steel', vowels: [] };
}

function normalizeDrumLane(label: string): DrumVoice | null {
  const l = label.toLowerCase().trim();
  if (l.startsWith('kick') || l === 'bd') return 'kick';
  if (l.startsWith('snare') || l === 'sd') return 'snare';
  if (l.startsWith('hat') || l.startsWith('hh') || l.startsWith('hihat')) return 'hihat';
  if (l.startsWith('tom')) return 'tom';
  if (l.startsWith('rim') || l.startsWith('clap')) return 'rim';
  if (l.startsWith('cym') || l.startsWith('ride') || l.startsWith('crash')) return 'cymbal';
  return null;
}

export function parseScoreText(text: string): ParsedScore {
  const lines = text.split('\n');
  let title = 'Untitled Score';
  let tempo = 96;
  let key = 'C major';
  let timeNum = 4;
  let timeDen = 4;
  let swing = 0;
  let reverbSpace: ReverbSpace = 'hall';
  let reverbMix = 0.3;
  let defaultVelocity = 0.72;

  const tracks: ScoreTrack[] = [];
  const warnings: string[] = [];
  let activeTrack: ScoreTrack | null = null;
  let inDrumSection = false;
  let lastOctave = 4;
  let runningVel = defaultVelocity;
  let vocalCounter = 0;

  const ensureTrack = (name: string, spec: string, drumLane?: DrumVoice): ScoreTrack => {
    const existing = tracks.find((t) =>
      drumLane ? t.drumLane === drumLane : t.name.toLowerCase() === name.toLowerCase() && !t.drumLane
    );
    if (existing) return existing;
    const { kind, vowels } = drumLane ? { kind: 'drums' as const, vowels: [] } : normalizeInstrument(spec);
    const created: ScoreTrack = {
      id: drumLane ? `drum-${drumLane}` : `${name.toLowerCase().replace(/\s+/g, '-')}-${tracks.length}`,
      name: drumLane ? name : name,
      instrument: kind,
      drumLane,
      vowels,
      volume: kind === 'drums' ? 0.85 : kind === 'vocal' ? 0.56 : kind === 'cello' ? 0.55 : 0.75,
      bars: [],
      maxBars: 0,
    };
    tracks.push(created);
    return created;
  };

  const pushBars = (target: ScoreTrack, barChunkStr: string, lineNo: number) => {
    const rawBars = barChunkStr
      .split('|')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    rawBars.forEach((rawBar) => {
      const barIdx = target.bars.length;
      const pieces = rawBar.split(/\s+/).filter(Boolean);
      const tokens: ScoreToken[] = [];

      pieces.forEach((piece, idx) => {
        // Inline dynamic marking
        if (piece.toLowerCase() in DYNAMICS_MAP) {
          runningVel = DYNAMICS_MAP[piece.toLowerCase()];
          tokens.push({
            raw: piece,
            barIndex: barIdx,
            stepInBar: idx,
            totalStepsInBar: pieces.length,
            type: 'dynamic',
            freqs: [],
            velocity: runningVel,
            holdSteps: 1,
            label: piece,
            line: lineNo,
          });
          return;
        }

        // Rest
        if (piece === '.' || piece === '-' || piece === 'r' || piece === 'R') {
          tokens.push({
            raw: piece,
            barIndex: barIdx,
            stepInBar: idx,
            totalStepsInBar: pieces.length,
            type: 'rest',
            freqs: [],
            velocity: 0,
            holdSteps: 1,
            label: '·',
            line: lineNo,
          });
          return;
        }

        // Hold / Tie previous note
        if (piece === '~' || piece === '_') {
          tokens.push({
            raw: piece,
            barIndex: barIdx,
            stepInBar: idx,
            totalStepsInBar: pieces.length,
            type: 'hold',
            freqs: [],
            velocity: 0,
            holdSteps: 1,
            label: '~',
            line: lineNo,
          });
          return;
        }

        // Drum or Rain hit
        if (target.drumLane || target.instrument === 'rain') {
          const vel = piece === 'X' || piece.endsWith('!') ? 0.96 : piece === 'o' || piece === '?' || piece.endsWith('?') ? 0.4 : runningVel;
          tokens.push({
            raw: piece,
            barIndex: barIdx,
            stepInBar: idx,
            totalStepsInBar: pieces.length,
            type: 'hit',
            freqs: [],
            velocity: vel,
            holdSteps: 1,
            drumVoice: target.drumLane,
            label: piece,
            line: lineNo,
          });
          return;
        }

        // Parse optional articulation suffix (! accent, ? soft) and optional inline vowel "o"
        let clean = piece;
        let vowel: string | undefined;
        const vMatch = clean.match(/"([a-z]+)"$/i);
        if (vMatch) {
          vowel = vMatch[1].toLowerCase();
          clean = clean.slice(0, vMatch.index);
        }

        let vel = runningVel;
        if (clean.endsWith('!')) {
          vel = Math.min(1, vel * 1.28);
          clean = clean.slice(0, -1);
        } else if (clean.endsWith('?')) {
          vel = Math.max(0.18, vel * 0.56);
          clean = clean.slice(0, -1);
        }

        // Bracketed voicing: [C4,E4,G4]
        if (clean.startsWith('[') && clean.endsWith(']')) {
          const parts = clean.slice(1, -1).split(',').map((s) => s.trim());
          const freqs: number[] = [];
          parts.forEach((p) => {
            const sn = parseSingleNote(p, lastOctave);
            if (sn) {
              freqs.push(sn.hz);
              lastOctave = sn.octave;
            }
          });
          if (freqs.length) {
            tokens.push({
              raw: piece,
              barIndex: barIdx,
              stepInBar: idx,
              totalStepsInBar: pieces.length,
              type: 'chord',
              freqs,
              velocity: vel,
              holdSteps: 1,
              vowel: vowel ?? (target.instrument === 'vocal' ? target.vowels[vocalCounter++ % target.vowels.length] : undefined),
              label: clean,
              line: lineNo,
            });
            return;
          }
        }

        // Single note with optional octave (e.g. D3, F#4, Bb2)
        const note = parseSingleNote(clean, lastOctave);
        if (note && /\d/.test(clean)) {
          lastOctave = note.octave;
          tokens.push({
            raw: piece,
            barIndex: barIdx,
            stepInBar: idx,
            totalStepsInBar: pieces.length,
            type: 'note',
            freqs: [note.hz],
            velocity: vel,
            holdSteps: 1,
            vowel: vowel ?? (target.instrument === 'vocal' ? target.vowels[vocalCounter++ % target.vowels.length] : undefined),
            label: clean,
            line: lineNo,
          });
          return;
        }

        // Chord symbol (e.g. Dm7, Bbmaj7, G, C7, Am)
        const chordFreqs = parseChordSymbol(clean, 3);
        if (chordFreqs && chordFreqs.length > 0) {
          tokens.push({
            raw: piece,
            barIndex: barIdx,
            stepInBar: idx,
            totalStepsInBar: pieces.length,
            type: 'chord',
            freqs: chordFreqs,
            velocity: vel,
            holdSteps: 1,
            vowel: vowel ?? (target.instrument === 'vocal' ? target.vowels[vocalCounter++ % target.vowels.length] : undefined),
            label: clean,
            line: lineNo,
          });
          return;
        }

        // Bare note letter (inherits octave)
        if (note) {
          tokens.push({
            raw: piece,
            barIndex: barIdx,
            stepInBar: idx,
            totalStepsInBar: pieces.length,
            type: 'note',
            freqs: [note.hz],
            velocity: vel,
            holdSteps: 1,
            vowel: vowel ?? (target.instrument === 'vocal' ? target.vowels[vocalCounter++ % target.vowels.length] : undefined),
            label: clean,
            line: lineNo,
          });
          return;
        }

        warnings.push(`Line ${lineNo}: Unrecognized token "${piece}"`);
        tokens.push({
          raw: piece,
          barIndex: barIdx,
          stepInBar: idx,
          totalStepsInBar: pieces.length,
          type: 'rest',
          freqs: [],
          velocity: 0,
          holdSteps: 1,
          label: piece,
          line: lineNo,
        });
      });

      // Resolve sustain/hold lengths (~ or _)
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if (tok.type === 'note' || tok.type === 'chord') {
          let hold = 1;
          for (let j = i + 1; j < tokens.length; j++) {
            if (tokens[j].type === 'hold') hold += 1;
            else break;
          }
          tok.holdSteps = hold;
        }
      }

      target.bars.push(tokens);
      target.maxBars = Math.max(target.maxBars, target.bars.length);
    });
  };

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const stripped = rawLine.replace(/(#|\/\/).*$/, '').trim();
    if (!stripped) return;

    // Section header: [Track Name | instrument]
    const secMatch = stripped.match(/^\[([^\]]+)\]$/);
    if (secMatch) {
      const inner = secMatch[1].trim();
      if (inner.toLowerCase().startsWith('drum')) {
        inDrumSection = true;
        activeTrack = null;
        return;
      }
      inDrumSection = false;
      const [namePart, instPart] = inner.split('|').map((s) => s.trim());
      activeTrack = ensureTrack(namePart || 'Voice', instPart || namePart || 'steel');
      runningVel = defaultVelocity;
      lastOctave = activeTrack.instrument === 'cello' ? 2 : 4;
      vocalCounter = 0;
      return;
    }

    // Header directive (only when not a drum lane)
    const dirMatch = stripped.match(/^([A-Za-z]+)\s*:\s*(.+)$/);
    if (dirMatch) {
      const k = dirMatch[1].toLowerCase();
      const v = dirMatch[2].trim();

      if (inDrumSection || normalizeDrumLane(k)) {
        const lane = normalizeDrumLane(k);
        if (lane) {
          const dt = ensureTrack(dirMatch[1], 'drums', lane);
          if (v.includes('|')) pushBars(dt, v, lineNo);
          return;
        }
      }

      if (k === 'title') { title = v; return; }
      if (k === 'tempo' || k === 'bpm') {
        const n = parseFloat(v);
        if (Number.isFinite(n)) tempo = Math.max(40, Math.min(220, n));
        return;
      }
      if (k === 'key') { key = v; return; }
      if (k === 'time' || k === 'meter') {
        const tm = v.match(/(\d+)\s*\/\s*(\d+)/);
        if (tm) {
          timeNum = Math.max(1, Math.min(12, parseInt(tm[1], 10)));
          timeDen = Math.max(1, Math.min(16, parseInt(tm[2], 10)));
        }
        return;
      }
      if (k === 'swing') {
        const n = parseFloat(v);
        if (Number.isFinite(n)) swing = Math.max(0, Math.min(0.42, n > 1 ? n / 100 : n));
        return;
      }
      if (k === 'space' || k === 'reverb') {
        if (v.toLowerCase().includes('room')) reverbSpace = 'room';
        else if (v.toLowerCase().includes('cathedral')) reverbSpace = 'cathedral';
        else if (v.toLowerCase().includes('plate')) reverbSpace = 'plate';
        else reverbSpace = 'hall';
        const nm = v.match(/(\d+(?:\.\d+)?)\s*%?/);
        if (nm) {
          const n = parseFloat(nm[1]);
          reverbMix = Math.max(0, Math.min(0.85, n > 1 ? n / 100 : n));
        }
        return;
      }
      if (k === 'dynamics' || k === 'vol') {
        if (v.toLowerCase() in DYNAMICS_MAP) {
          defaultVelocity = DYNAMICS_MAP[v.toLowerCase()];
          runningVel = defaultVelocity;
        }
        return;
      }
    }

    // Measure line: | ... | ... |
    if (stripped.includes('|') && activeTrack) {
      pushBars(activeTrack, stripped, lineNo);
    }
  });

  const totalBars = tracks.reduce((mx, t) => Math.max(mx, t.bars.length), 0);

  return {
    title,
    tempo,
    key,
    timeNum,
    timeDen,
    swing,
    reverbSpace,
    reverbMix,
    defaultVelocity,
    totalBars: Math.max(1, totalBars),
    tracks,
    warnings,
  };
}

function triggerScoreInstrument(
  ctx: BaseAudioContext,
  dest: AudioNode,
  track: ScoreTrack,
  tok: ScoreToken,
  startTime: number,
  durSec: number,
  stringDefaults: StringParams
): void {
  const vel = tok.velocity * track.volume;
  const inst = track.instrument;

  if (inst === 'drums' && tok.drumVoice) {
    triggerDrumVoice(
      ctx,
      dest,
      tok.drumVoice,
      vel,
      { tuning: 1.0, tensionSweep: 0.65, decay: 1.0, damping: 0.35, snareBuzz: 0.62, impactHardness: 0.6 },
      startTime
    );
    return;
  }

  if (inst === 'rain') {
    const buf = renderSfxBuffer(ctx, 'rain', { rate: 14, bubbleSize: 1.7, chirp: 0.45, patter: 0.38 });
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vel * 0.42;
    src.connect(g);
    g.connect(dest);
    src.start(startTime);
    return;
  }

  tok.freqs.forEach((hz, idx) => {
    // Natural guitar/harp chord strum spread
    const strumDelay = tok.freqs.length > 1 ? idx * 0.022 : 0;
    const at = startTime + strumDelay;

    if (inst === 'steel' || inst === 'nylon' || inst === 'harp' || inst === 'koto') {
      const mat = inst === 'steel' ? 'steel' : inst === 'nylon' ? 'nylon' : inst === 'harp' ? 'gut' : 'wire';
      triggerStringNote(
        ctx,
        dest,
        hz,
        vel * (tok.freqs.length > 1 ? 0.68 : 0.92),
        {
          ...stringDefaults,
          material: mat,
          pluckPosition: inst === 'harp' ? 0.4 : inst === 'koto' ? 0.12 : inst === 'nylon' ? 0.28 : 0.22,
          decay: inst === 'harp' ? 4.4 : Math.max(1.8, durSec * 1.9),
          damping: inst === 'nylon' ? 0.48 : inst === 'koto' ? 0.18 : 0.32,
          brightness: inst === 'koto' ? 0.92 : inst === 'nylon' ? 0.54 : 0.72,
          inharmonicity: inst === 'koto' ? 0.6 : inst === 'nylon' ? 0.08 : 0.22,
        },
        at
      );
    } else if (inst === 'bell' || inst === 'marimba' || inst === 'glass' || inst === 'gamelan' || inst === 'plate') {
      const geom: ModalGeometry = inst === 'marimba' ? 'bar' : inst;
      triggerModalNote(
        ctx,
        dest,
        hz,
        vel * (tok.freqs.length > 1 ? 0.65 : 0.85),
        {
          geometry: geom,
          strikeX: 0.3 + (idx * 0.12) % 0.4,
          strikeY: 0.55,
          malletHardness: inst === 'marimba' ? 0.35 : 0.66,
          decay: inst === 'marimba' ? 1.5 : 4.2,
          damping: inst === 'marimba' ? 0.5 : 0.22,
          detune: inst === 'gamelan' ? 0.32 : 0.1,
          modesCount: inst === 'marimba' ? 6 : 8,
        },
        at
      );
    } else if (inst === 'flute' || inst === 'clarinet' || inst === 'horn' || inst === 'cello') {
      const model = inst === 'horn' ? 'brass' : inst === 'cello' ? 'bowed' : inst;
      triggerBlownNote(
        ctx,
        dest,
        hz,
        vel * (tok.freqs.length > 1 ? 0.62 : 0.82),
        {
          model,
          pressure: inst === 'cello' ? 0.66 : 0.62,
          position: inst === 'cello' ? 0.22 : 0.38,
          breathNoise: inst === 'flute' ? 0.44 : 0.25,
          vibratoRate: 5.2,
          vibratoDepth: inst === 'cello' ? 0.4 : 0.32,
          attack: inst === 'cello' ? 0.22 : 0.08,
          release: inst === 'cello' ? 0.45 : 0.26,
          brightness: inst === 'flute' ? 0.66 : 0.54,
        },
        at,
        Math.max(0.25, durSec * 0.94)
      );
    } else if (inst === 'vocal') {
      const ph = findPhoneme(tok.vowel ?? 'a');
      triggerVocalNote(
        ctx,
        dest,
        {
          f1: ph.f1,
          f2: ph.f2,
          f3: ph.f3,
          f4: ph.f4,
          pitchHz: hz,
          tension: 0.56,
          breathiness: 0.25,
          nasality: ph.nasality,
          vibratoRate: 5.2,
          vibratoDepth: 0.34,
          tractLength: 1.0,
          choirSpread: 0.52,
        },
        at,
        Math.max(0.32, durSec * 0.95),
        vel * (tok.freqs.length > 1 ? 0.52 : 0.78),
        'none'
      );
    }
  });
}

export function playScoreBar(
  score: ParsedScore,
  barIndex: number,
  mutedIds: Set<string>,
  stringDefaults: StringParams
): number {
  const ctx = audioEngine.ensureContext();
  const dest = audioEngine.getLiveBus();
  const barDurSec = (60 / Math.max(40, score.tempo)) * (score.timeNum * (4 / score.timeDen));
  const now = ctx.currentTime + 0.02;

  score.tracks.forEach((track) => {
    if (mutedIds.has(track.id)) return;
    if (!track.bars.length) return;
    const bar = track.bars[barIndex % track.bars.length];
    if (!bar || !bar.length) return;
    const stepDur = barDurSec / bar.length;

    bar.forEach((tok, idx) => {
      if (tok.type === 'rest' || tok.type === 'hold' || tok.type === 'dynamic') return;
      const swingShift = idx % 2 === 1 ? score.swing * stepDur : 0;
      const t = now + idx * stepDur + swingShift;
      const dur = Math.max(0.12, stepDur * tok.holdSteps);
      triggerScoreInstrument(ctx, dest, track, tok, t, dur, stringDefaults);
    });
  });

  return barDurSec;
}

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const blockAlign = numChannels * 2;
  const dataSize = numFrames * blockAlign;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);
  const ws = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  ws(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  ws(8, 'WAVE');
  ws(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  ws(36, 'data');
  view.setUint32(40, dataSize, true);

  const chs: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) chs.push(buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, chs[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: 'audio/wav' });
}

export async function renderScoreWav(
  score: ParsedScore,
  mutedIds: Set<string>,
  stringDefaults: StringParams
): Promise<Blob> {
  const sr = 44100;
  const barDurSec = (60 / Math.max(40, score.tempo)) * (score.timeNum * (4 / score.timeDen));
  const totalSec = score.totalBars * barDurSec + 2.8;
  const off = new OfflineAudioContext(2, Math.floor(totalSec * sr), sr);

  const dry = off.createGain();
  dry.gain.value = 1 - score.reverbMix * 0.3;
  const wet = off.createGain();
  wet.gain.value = score.reverbMix;
  const conv = off.createConvolver();
  conv.buffer = createImpulseResponse(off, score.reverbSpace);
  const comp = off.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.ratio.value = 4;

  dry.connect(comp);
  wet.connect(conv);
  conv.connect(comp);
  comp.connect(off.destination);

  const bus = off.createGain();
  bus.gain.value = 0.85;
  bus.connect(dry);
  bus.connect(wet);

  for (let b = 0; b < score.totalBars; b++) {
    const barStart = 0.04 + b * barDurSec;
    score.tracks.forEach((track) => {
      if (mutedIds.has(track.id) || !track.bars.length) return;
      const bar = track.bars[b % track.bars.length];
      if (!bar || !bar.length) return;
      const stepDur = barDurSec / bar.length;

      bar.forEach((tok, idx) => {
        if (tok.type === 'rest' || tok.type === 'hold' || tok.type === 'dynamic') return;
        const swingShift = idx % 2 === 1 ? score.swing * stepDur : 0;
        const t = barStart + idx * stepDur + swingShift;
        const dur = Math.max(0.12, stepDur * tok.holdSteps);
        triggerScoreInstrument(off, bus, track, tok, t, dur, stringDefaults);
      });
    });
  }

  const rendered = await off.startRendering();
  return encodeWav(rendered);
}

/**
 * Auditions a single note, chord, or drum hit immediately with its physical instrument model.
 */
export function auditionScoreToken(
  track: ScoreTrack,
  freqs: number[],
  stringDefaults: StringParams,
  velocity = 0.78,
  vowel?: string
): void {
  const ctx = audioEngine.ensureContext();
  const dest = audioEngine.getLiveBus();
  const fakeTok: ScoreToken = {
    raw: '',
    barIndex: 0,
    stepInBar: 0,
    totalStepsInBar: 4,
    type: track.drumLane ? 'hit' : freqs.length > 1 ? 'chord' : 'note',
    freqs,
    velocity,
    holdSteps: 1,
    vowel: vowel ?? track.vowels[0],
    drumVoice: track.drumLane,
    label: '',
    line: 0,
  };
  triggerScoreInstrument(ctx, dest, track, fakeTok, ctx.currentTime + 0.005, 0.65, stringDefaults);
}
