import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Eraser } from 'lucide-react';
import {
  buildChordTokenForEdit,
  cycleDrumHit,
  diatonicStepToNote,
  noteTokenToMidi,
  preserveDecorations,
  setRawAccent,
  setRawVowel,
  shiftNoteRaw,
} from '../audio/scoreEditor';
import { auditionScoreToken, type ParsedScore, type ScoreToken, type ScoreTrack } from '../audio/scoreParser';
import { midiToHz } from '../audio/scales';
import type { DrumVoice, StringParams } from '../audio/types';

export interface SelectedNoteRef {
  trackId: string;
  barIndex: number;
  stepInBar: number;
}

interface SheetMusicViewProps {
  score: ParsedScore;
  mutedIds: Set<string>;
  currentBar: number;
  barProgress: number;
  isPlaying: boolean;
  stringDefaults: StringParams;
  selected: SelectedNoteRef | null;
  onSelect: (sel: SelectedNoteRef | null) => void;
  onEditToken: (track: ScoreTrack, barIndex: number, stepInBar: number, newRaw: string) => void;
  onJumpBar: (barIdx: number) => void;
  onToggleMute: (trackId: string) => void;
}

const MIDI_TO_DIATONIC: Array<{ step: number; sharp: boolean }> = [
  { step: 0, sharp: false }, { step: 0, sharp: true },
  { step: 1, sharp: false }, { step: 1, sharp: true },
  { step: 2, sharp: false },
  { step: 3, sharp: false }, { step: 3, sharp: true },
  { step: 4, sharp: false }, { step: 4, sharp: true },
  { step: 5, sharp: false }, { step: 5, sharp: true },
  { step: 6, sharp: false },
];

const FLAT_KEY_REGEX = /\b(F|Bb|Eb|Ab|Db|Gb|Dm|Gm|Cm|Fm|Bbm|Ebm)\b/i;

function hzToMidi(hz: number): number {
  return Math.round(69 + 12 * Math.log2(Math.max(20, hz) / 440));
}

function midiToDiatonic(midi: number, preferFlats: boolean): { step: number; acc: '' | '♯' | '♭' } {
  const octave = Math.floor(midi / 12) - 1;
  const pc = ((midi % 12) + 12) % 12;
  const entry = MIDI_TO_DIATONIC[pc];
  if (!entry.sharp) return { step: octave * 7 + entry.step, acc: '' };
  if (preferFlats) {
    const next = MIDI_TO_DIATONIC[(pc + 1) % 12];
    const nextOct = pc === 11 ? octave + 1 : octave;
    return { step: nextOct * 7 + next.step, acc: '♭' };
  }
  return { step: octave * 7 + entry.step, acc: '♯' };
}

function chooseClef(track: ScoreTrack): 'treble' | 'bass' | 'perc' {
  if (track.drumLane || track.instrument === 'drums') return 'perc';
  if (track.instrument === 'cello') return 'bass';
  let sum = 0;
  let count = 0;
  track.bars.forEach((bar) => {
    bar.forEach((tok) => {
      tok.freqs.forEach((hz) => {
        sum += hzToMidi(hz);
        count += 1;
      });
    });
  });
  if (count > 0 && sum / count < 56) return 'bass';
  return 'treble';
}

function drumStaffOffset(voice?: DrumVoice): { stepOffset: number; xHead: boolean } {
  switch (voice) {
    case 'kick': return { stepOffset: -3, xHead: false };
    case 'snare': return { stepOffset: 1, xHead: false };
    case 'tom': return { stepOffset: 2, xHead: false };
    case 'rim': return { stepOffset: 1, xHead: true };
    case 'hihat': return { stepOffset: 5, xHead: true };
    case 'cymbal': return { stepOffset: 6, xHead: true };
    default: return { stepOffset: 0, xHead: false };
  }
}

export const SheetMusicView: React.FC<SheetMusicViewProps> = ({
  score,
  mutedIds,
  currentBar,
  barProgress,
  isPlaying,
  stringDefaults,
  selected,
  onSelect,
  onEditToken,
  onJumpBar,
  onToggleMute,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const preferFlats = useMemo(() => FLAT_KEY_REGEX.test(score.key), [score.key]);

  const [hoverInfo, setHoverInfo] = useState<{
    trackIdx: number;
    barIdx: number;
    stepIdx: number;
    x: number;
    y: number;
    noteLabel: string;
  } | null>(null);

  const dragRef = useRef<{
    track: ScoreTrack;
    tok: ScoreToken;
    clef: 'treble' | 'bass' | 'perc';
    lastMidi: number;
    lastRaw: string;
    moved: boolean;
  } | null>(null);

  const visibleTracks = score.tracks;
  const pageStart = Math.floor(currentBar / 4) * 4;
  const barCount = Math.min(4, Math.max(1, score.totalBars - pageStart));
  const barIndices = Array.from({ length: barCount }, (_, i) => pageStart + i);

  // Engraving geometry (SVG user units)
  const lineGap = 8;
  const stepPx = lineGap / 2;
  const staffHeight = lineGap * 4; // 32
  const trackRowGap = 96;
  const leftMargin = 112;
  const rightMargin = 24;
  const headerHeight = 68;
  const totalWidth = 960;
  const usableWidth = totalWidth - leftMargin - rightMargin;
  const barWidth = usableWidth / Math.max(1, barIndices.length);
  const totalHeight = Math.max(220, headerHeight + visibleTracks.length * trackRowGap + 26);

  const trackClefs = useMemo(() => visibleTracks.map((t) => chooseClef(t)), [visibleTracks]);

  // Resolve currently selected track & token
  const selectedContext = useMemo(() => {
    if (!selected) return null;
    const track = score.tracks.find((t) => t.id === selected.trackId);
    if (!track) return null;
    const bar = track.bars[selected.barIndex];
    if (!bar) return null;
    const tok = bar[selected.stepInBar];
    if (!tok) return null;
    return { track, bar, tok };
  }, [score.tracks, selected]);

  // Delete / Backspace erases selected note to rest
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.tagName === 'SELECT')) return;
      if (!selectedContext) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onEditToken(selectedContext.track, selectedContext.tok.barIndex, selectedContext.tok.stepInBar, '.');
        onSelect(null);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        nudgeSelected(1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        nudgeSelected(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const nudgeSelected = (deltaSemitones: number) => {
    if (!selectedContext) return;
    const { track, tok } = selectedContext;
    if (tok.type === 'chord') {
      const next = buildChordTokenForEdit(tok, deltaSemitones, preferFlats);
      if (next) {
        onEditToken(track, tok.barIndex, tok.stepInBar, next);
        auditionScoreToken(track, tok.freqs.map((f) => f * Math.pow(2, deltaSemitones / 12)), stringDefaults, tok.velocity, tok.vowel);
      }
      return;
    }
    if (tok.type === 'note') {
      const next = shiftNoteRaw(tok.raw, deltaSemitones, preferFlats);
      onEditToken(track, tok.barIndex, tok.stepInBar, next);
      const m = noteTokenToMidi(next);
      if (m !== null) auditionScoreToken(track, [midiToHz(m)], stringDefaults, tok.velocity, tok.vowel);
    }
  };

  const toggleHoldNext = () => {
    if (!selectedContext) return;
    const { track, bar, tok } = selectedContext;
    const nextIdx = tok.stepInBar + tok.holdSteps;
    if (nextIdx >= bar.length) {
      // Shorten if already holding to end
      if (tok.holdSteps > 1) {
        onEditToken(track, tok.barIndex, tok.stepInBar + tok.holdSteps - 1, '.');
      }
      return;
    }
    const nextTok = bar[nextIdx];
    if (nextTok.type === 'rest') {
      onEditToken(track, tok.barIndex, nextIdx, '~');
    } else if (tok.holdSteps > 1) {
      onEditToken(track, tok.barIndex, tok.stepInBar + tok.holdSteps - 1, '.');
    } else {
      onEditToken(track, tok.barIndex, nextIdx, '~');
    }
  };

  const setAccentMode = (mode: 'normal' | 'accent' | 'soft') => {
    if (!selectedContext) return;
    const { track, tok } = selectedContext;
    if (tok.type !== 'note' && tok.type !== 'chord') return;
    const next = setRawAccent(tok.raw, mode);
    onEditToken(track, tok.barIndex, tok.stepInBar, next);
  };

  const setVowel = (vowel: string) => {
    if (!selectedContext) return;
    const { track, tok } = selectedContext;
    const next = setRawVowel(tok.raw, vowel);
    onEditToken(track, tok.barIndex, tok.stepInBar, next);
    auditionScoreToken(track, tok.freqs, stringDefaults, tok.velocity, vowel);
  };

  const svgPointFromClient = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * totalWidth,
      y: ((clientY - rect.top) / rect.height) * totalHeight,
    };
  };

  const yToDiatonicStep = (y: number, staffTop: number, clef: 'treble' | 'bass' | 'perc') => {
    const midY = staffTop + staffHeight / 2;
    const refStep = clef === 'bass' ? 22 : 34;
    const diff = Math.round((midY - y) / stepPx);
    // Clamp nicely within readable staff + ledger range
    const clampedDiff = Math.max(-10, Math.min(10, diff));
    return refStep + clampedDiff;
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = svgPointFromClient(e.clientX, e.clientY);
    if (!pt) return;

    // Live vertical drag pitch editing
    if (dragRef.current) {
      const dr = dragRef.current;
      const tIdx = visibleTracks.findIndex((t) => t.id === dr.track.id);
      if (tIdx < 0) return;
      const staffTop = headerHeight + tIdx * trackRowGap + 22;
      const step = yToDiatonicStep(pt.y, staffTop, dr.clef);
      const nextNoteName = diatonicStepToNote(step, preferFlats);
      const nextMidi = noteTokenToMidi(nextNoteName);
      if (nextMidi !== null && nextMidi !== dr.lastMidi) {
        dr.moved = true;
        dr.lastMidi = nextMidi;
        if (dr.tok.type === 'note') {
          const nextRaw = preserveDecorations(dr.lastRaw, nextNoteName);
          dr.lastRaw = nextRaw;
          onEditToken(dr.track, dr.tok.barIndex, dr.tok.stepInBar, nextRaw);
          auditionScoreToken(dr.track, [midiToHz(nextMidi)], stringDefaults, dr.tok.velocity, dr.tok.vowel);
        } else if (dr.tok.type === 'chord') {
          const oldRoot = dr.tok.freqs.length ? hzToMidi(dr.tok.freqs[0]) : nextMidi;
          const delta = nextMidi - oldRoot;
          if (delta !== 0) {
            const nextRaw = buildChordTokenForEdit(dr.tok, delta, preferFlats);
            if (nextRaw) {
              dr.lastRaw = nextRaw;
              dr.tok = { ...dr.tok, raw: nextRaw, freqs: dr.tok.freqs.map((f) => f * Math.pow(2, delta / 12)) };
              onEditToken(dr.track, dr.tok.barIndex, dr.tok.stepInBar, nextRaw);
              auditionScoreToken(dr.track, dr.tok.freqs, stringDefaults, dr.tok.velocity, dr.tok.vowel);
            }
          }
        }
      }
      return;
    }

    // Hover reticle for placing new notes directly on empty slots
    if (pt.x < leftMargin || pt.x > totalWidth - rightMargin || pt.y < headerHeight) {
      setHoverInfo(null);
      return;
    }
    const localCol = Math.floor((pt.x - leftMargin) / barWidth);
    if (localCol < 0 || localCol >= barIndices.length) {
      setHoverInfo(null);
      return;
    }
    const barIdx = barIndices[localCol];
    const tIdx = Math.floor((pt.y - headerHeight) / trackRowGap);
    if (tIdx < 0 || tIdx >= visibleTracks.length) {
      setHoverInfo(null);
      return;
    }
    const track = visibleTracks[tIdx];
    const bar = track.bars[barIdx % Math.max(1, track.bars.length)] ?? [];
    if (!bar.length) {
      setHoverInfo(null);
      return;
    }
    const barX = leftMargin + localCol * barWidth;
    const usableBar = barWidth - 36;
    const slotW = usableBar / bar.length;
    const stepIdx = Math.max(0, Math.min(bar.length - 1, Math.floor((pt.x - (barX + 18)) / slotW)));
    const staffTop = headerHeight + tIdx * trackRowGap + 22;
    const clef = trackClefs[tIdx];
    const midY = staffTop + staffHeight / 2;
    const snapX = barX + 18 + (stepIdx + 0.5) * slotW;

    if (clef === 'perc') {
      const { stepOffset } = drumStaffOffset(track.drumLane);
      setHoverInfo({
        trackIdx: tIdx,
        barIdx,
        stepIdx,
        x: snapX,
        y: midY - stepOffset * stepPx,
        noteLabel: track.drumLane ?? 'hit',
      });
      return;
    }

    const dStep = yToDiatonicStep(pt.y, staffTop, clef);
    const refStep = clef === 'bass' ? 22 : 34;
    const snapY = midY - (dStep - refStep) * stepPx;
    setHoverInfo({
      trackIdx: tIdx,
      barIdx,
      stepIdx,
      x: snapX,
      y: snapY,
      noteLabel: diatonicStepToNote(dStep, preferFlats),
    });
  };

  const handleSvgPointerUp = () => {
    dragRef.current = null;
  };

  const handleStaffSlotClick = (
    e: React.PointerEvent<SVGSVGElement>
  ) => {
    if (e.button === 2) return;
    if (dragRef.current) return;
    const pt = svgPointFromClient(e.clientX, e.clientY);
    if (!pt || pt.x < leftMargin || pt.x > totalWidth - rightMargin || pt.y < headerHeight) {
      onSelect(null);
      return;
    }
    const localCol = Math.floor((pt.x - leftMargin) / barWidth);
    if (localCol < 0 || localCol >= barIndices.length) return;
    const barIdx = barIndices[localCol];
    const tIdx = Math.floor((pt.y - headerHeight) / trackRowGap);
    if (tIdx < 0 || tIdx >= visibleTracks.length) return;
    const track = visibleTracks[tIdx];
    const targetBarIdx = barIdx % Math.max(1, track.bars.length);
    const bar = track.bars[targetBarIdx];
    if (!bar || !bar.length) return;

    const barX = leftMargin + localCol * barWidth;
    const slotW = (barWidth - 36) / bar.length;
    const stepIdx = Math.max(0, Math.min(bar.length - 1, Math.floor((pt.x - (barX + 18)) / slotW)));
    const tok = bar[stepIdx];
    const clef = trackClefs[tIdx];

    // Drum track: click anywhere in slot to cycle hit (. -> x -> X -> o -> .)
    if (clef === 'perc') {
      const next = cycleDrumHit(tok.raw);
      onEditToken(track, targetBarIdx, stepIdx, next);
      if (next !== '.') {
        auditionScoreToken(track, [], stringDefaults, next === 'X' ? 0.96 : next === 'o' ? 0.42 : 0.78);
      }
      return;
    }

    // Rain track toggle
    if (track.instrument === 'rain') {
      const next = tok.type === 'rest' ? 'x' : '.';
      onEditToken(track, targetBarIdx, stepIdx, next);
      return;
    }

    // If clicking a rest or hold slot on a melodic staff, place a new note at cursor pitch!
    if (tok.type === 'rest' || tok.type === 'hold') {
      const staffTop = headerHeight + tIdx * trackRowGap + 22;
      const dStep = yToDiatonicStep(pt.y, staffTop, clef);
      const noteName = diatonicStepToNote(dStep, preferFlats);
      const finalRaw = track.instrument === 'vocal' ? `${noteName}"${track.vowels[0] ?? 'a'}"` : noteName;
      onEditToken(track, targetBarIdx, stepIdx, finalRaw);
      const m = noteTokenToMidi(noteName);
      if (m !== null) auditionScoreToken(track, [midiToHz(m)], stringDefaults, 0.78, track.vowels[0]);
      onSelect({ trackId: track.id, barIndex: targetBarIdx, stepInBar: stepIdx });
    }
  };

  const handleDownloadSvg = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resonance-sheet-${score.title.toLowerCase().replace(/\s+/g, '-') || 'score'}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderClef = (clef: 'treble' | 'bass' | 'perc', x: number, staffTop: number) => {
    if (clef === 'treble') {
      return (
        <g transform={`translate(${x + 1}, ${staffTop - 8}) scale(0.9)`} fill="none" stroke="#1B1C20" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 14 48 C 14 53 9 56 6 53 C 3 50 5 44 10 43 C 17 42 22 36 22 29 C 22 21 15 16 10 19 C 5 22 4 30 9 34 C 12 36 16 35 17 32 C 18 28 14 25 11 27" strokeWidth="2.1" />
          <path d="M 15 51 L 12 6 C 12 0 18 0 18 6 C 18 14 9 20 8 28" strokeWidth="2.0" />
          <circle cx="8" cy="52" r="2.2" fill="#1B1C20" stroke="none" />
        </g>
      );
    }
    if (clef === 'bass') {
      const fLineY = staffTop + lineGap;
      return (
        <g fill="#1B1C20" stroke="#1B1C20" strokeLinecap="round">
          <circle cx={x + 8} cy={fLineY + 1} r={2.8} stroke="none" />
          <path d={`M ${x + 8} ${fLineY - 1} C ${x + 12} ${fLineY - 9} ${x + 22} ${fLineY - 7} ${x + 21} ${fLineY + 4} C ${x + 20} ${fLineY + 13} ${x + 13} ${fLineY + 19} ${x + 6} ${fLineY + 23}`} fill="none" strokeWidth="2.4" />
          <circle cx={x + 25} cy={fLineY - 3.5} r={1.6} stroke="none" />
          <circle cx={x + 25} cy={fLineY + 4.5} r={1.6} stroke="none" />
        </g>
      );
    }
    return (
      <g fill="#1B1C20">
        <rect x={x + 7} y={staffTop + lineGap} width={3.2} height={lineGap * 2} rx={0.5} />
        <rect x={x + 13} y={staffTop + lineGap} width={3.2} height={lineGap * 2} rx={0.5} />
      </g>
    );
  };

  const renderNoteEvent = (
    tok: ScoreToken,
    track: ScoreTrack,
    clef: 'treble' | 'bass' | 'perc',
    x: number,
    nextX: number,
    staffTop: number,
    isLit: boolean,
    isSelected: boolean
  ) => {
    const midY = staffTop + staffHeight / 2;
    const refStep = clef === 'bass' ? 22 : 34;
    const ink = isSelected ? '#B45309' : isLit ? '#D97706' : '#18191D';

    if (tok.type === 'dynamic') {
      return (
        <text
          key={`dyn-${tok.barIndex}-${tok.stepInBar}`}
          x={x}
          y={staffTop + staffHeight + 24}
          fontSize="11"
          fontStyle="italic"
          fontFamily="serif"
          fontWeight="bold"
          fill="#2E323B"
          textAnchor="middle"
        >
          {tok.label}
        </text>
      );
    }

    if (tok.type === 'rest') {
      const frac = 1 / Math.max(1, tok.totalStepsInBar);
      if (frac >= 0.45) {
        return <rect key={`r-${tok.barIndex}-${tok.stepInBar}`} x={x - 5} y={staffTop + lineGap + 4} width={10} height={4} fill="#5C6069" className="pointer-events-none" />;
      }
      return (
        <path
          key={`r-${tok.barIndex}-${tok.stepInBar}`}
          d={
            frac >= 0.22
              ? `M${x - 2},${midY - 8} L${x + 3},${midY - 2} L${x - 2},${midY + 3} L${x + 3},${midY + 8}`
              : `M${x + 2},${midY - 6} L${x - 2},${midY + 7} M${x - 2},${midY - 4} a2,2 0 1,0 3,0`
          }
          stroke="#7A7E87"
          strokeWidth={1.5}
          fill="none"
          strokeLinecap="round"
          className="pointer-events-none"
        />
      );
    }

    if (tok.type === 'hold') return null;

    const frac = tok.holdSteps / Math.max(1, tok.totalStepsInBar);
    const isWhole = frac >= 0.72;
    const isHalf = !isWhole && frac >= 0.42;
    const isEighth = frac < 0.22 && !isWhole && !isHalf;
    const hollow = isWhole || isHalf;

    if (clef === 'perc' || tok.type === 'hit') {
      const { stepOffset, xHead } = drumStaffOffset(tok.drumVoice);
      const ny = midY - stepOffset * stepPx;
      const stemUp = stepOffset < 2;
      return (
        <g
          key={`p-${tok.barIndex}-${tok.stepInBar}`}
          className="cursor-pointer"
          onContextMenu={(e) => {
            e.preventDefault();
            onEditToken(track, tok.barIndex, tok.stepInBar, '.');
          }}
        >
          {xHead ? (
            <g stroke={ink} strokeWidth={1.6} strokeLinecap="round">
              <line x1={x - 3.6} y1={ny - 3.6} x2={x + 3.6} y2={ny + 3.6} />
              <line x1={x - 3.6} y1={ny + 3.6} x2={x + 3.6} y2={ny - 3.6} />
            </g>
          ) : (
            <ellipse cx={x} cy={ny} rx={4.6} ry={3.4} transform={`rotate(-18 ${x} ${ny})`} fill={ink} />
          )}
          <line x1={stemUp ? x + 4 : x - 4} y1={ny} x2={stemUp ? x + 4 : x - 4} y2={stemUp ? ny - 24 : ny + 24} stroke={ink} strokeWidth={1.3} />
          {(isLit || isSelected) && <circle cx={x} cy={ny} r={9} fill="rgba(217,119,6,0.16)" />}
        </g>
      );
    }

    const positions = tok.freqs.map((hz) => {
      const midi = hzToMidi(hz);
      const d = midiToDiatonic(midi, preferFlats);
      const diff = d.step - refStep;
      return { y: midY - diff * stepPx, diff, acc: d.acc, midi };
    });

    if (!positions.length) return null;
    positions.sort((a, b) => b.y - a.y);
    const avgDiff = positions.reduce((s, p) => s + p.diff, 0) / positions.length;
    const stemUp = avgDiff < 0;
    const stemX = stemUp ? x + 4.2 : x - 4.2;
    const stemTop = stemUp ? Math.min(...positions.map((p) => p.y)) - 26 : Math.min(...positions.map((p) => p.y));
    const stemBottom = stemUp ? Math.max(...positions.map((p) => p.y)) : Math.max(...positions.map((p) => p.y)) + 26;

    const ledgerYs = new Set<number>();
    positions.forEach((p) => {
      if (p.diff <= -6) {
        for (let s = -6; s >= p.diff; s -= 2) ledgerYs.add(midY - s * stepPx);
      } else if (p.diff >= 6) {
        for (let s = 6; s <= p.diff; s += 2) ledgerYs.add(midY - s * stepPx);
      }
    });

    const accented = tok.raw.includes('!');

    return (
      <g
        key={`n-${tok.barIndex}-${tok.stepInBar}`}
        className="cursor-ns-resize"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (e.button === 2) return;
          svgRef.current?.setPointerCapture(e.pointerId);
          onSelect({ trackId: track.id, barIndex: tok.barIndex, stepInBar: tok.stepInBar });
          dragRef.current = {
            track,
            tok,
            clef,
            lastMidi: positions[0].midi,
            lastRaw: tok.raw,
            moved: false,
          };
          auditionScoreToken(track, tok.freqs, stringDefaults, tok.velocity, tok.vowel);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onEditToken(track, tok.barIndex, tok.stepInBar, '.');
          onSelect(null);
        }}
      >
        {/* Hitbox around notehead/chord */}
        <rect
          x={x - 10}
          y={Math.min(...positions.map((p) => p.y)) - 10}
          width={20}
          height={Math.max(20, Math.max(...positions.map((p) => p.y)) - Math.min(...positions.map((p) => p.y)) + 20)}
          fill="transparent"
        />

        {/* Selected / Active ring */}
        {(isLit || isSelected) && (
          <ellipse
            cx={x}
            cy={(positions[0].y + positions[positions.length - 1].y) / 2}
            rx={11.5}
            ry={Math.max(11.5, (positions[0].y - positions[positions.length - 1].y) / 2 + 8)}
            fill={isSelected ? 'rgba(180,83,9,0.2)' : 'rgba(217,119,6,0.16)'}
            stroke={isSelected ? '#B45309' : 'none'}
            strokeWidth={isSelected ? 1.2 : 0}
          />
        )}

        {/* Ledger lines */}
        {[...ledgerYs].map((ly) => (
          <line key={ly} x1={x - 8} y1={ly} x2={x + 8} y2={ly} stroke="#363940" strokeWidth={1} />
        ))}

        {/* Noteheads & Accidentals */}
        {positions.map((p, idx) => (
          <g key={idx}>
            {p.acc && (
              <text x={x - 11} y={p.y + 4} fontSize="12" fontFamily="serif" fill={ink}>
                {p.acc}
              </text>
            )}
            <ellipse
              cx={x}
              cy={p.y}
              rx={4.8}
              ry={3.5}
              transform={isWhole ? undefined : `rotate(-18 ${x} ${p.y})`}
              fill={hollow ? '#FAF7F0' : ink}
              stroke={ink}
              strokeWidth={hollow ? 1.8 : 0.8}
            />
          </g>
        ))}

        {!isWhole && (
          <line x1={stemX} y1={stemTop} x2={stemX} y2={stemBottom} stroke={ink} strokeWidth={1.3} />
        )}

        {isEighth && (
          <path
            d={
              stemUp
                ? `M${stemX},${stemTop} C${stemX + 8},${stemTop + 4} ${stemX + 9},${stemTop + 12} ${stemX + 3},${stemTop + 17}`
                : `M${stemX},${stemBottom} C${stemX + 8},${stemBottom - 4} ${stemX + 9},${stemBottom - 12} ${stemX + 3},${stemBottom - 17}`
            }
            fill="none"
            stroke={ink}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        )}

        {tok.holdSteps > 1 && nextX > x && (
          <path
            d={`M${x + 5},${positions[0].y + 5} Q${(x + nextX) / 2},${positions[0].y + 13} ${nextX - 4},${positions[0].y + 5}`}
            fill="none"
            stroke={isLit || isSelected ? '#B45309' : '#585C66'}
            strokeWidth={1.1}
          />
        )}

        {accented && (
          <path d={`M${x - 4},${staffTop - 10} L${x + 4},${staffTop - 7} L${x - 4},${staffTop - 4}`} fill="none" stroke={ink} strokeWidth={1.2} />
        )}

        {tok.type === 'chord' && (
          <text
            x={x}
            y={staffTop - 16}
            fontSize="11"
            fontFamily="'DM Sans', sans-serif"
            fontWeight="600"
            fill={isLit || isSelected ? '#B45309' : '#262930'}
            textAnchor="middle"
          >
            {tok.label}
          </text>
        )}

        {track.instrument === 'vocal' && tok.vowel && (
          <text
            x={x}
            y={staffTop + staffHeight + 22}
            fontSize="11"
            fontFamily="'IBM Plex Mono', monospace"
            fill={isLit || isSelected ? '#B45309' : '#4E535D'}
            textAnchor="middle"
          >
            /{tok.vowel}/
          </text>
        )}
      </g>
    );
  };

  return (
    <div className="bg-[#FAF7F0] border border-[#D9D2C4] rounded-sm overflow-hidden flex flex-col">
      {/* Paper Top Strip & Inline Note Editor Toolbar */}
      <div className="px-3.5 py-2 bg-[#F1ECE0] border-b border-[#DED6C6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#2B2D33]">
        {selectedContext ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11px] font-semibold text-[#B45309] pr-1">
              {selectedContext.track.name} · {selectedContext.tok.raw}
            </span>
            <button onClick={() => nudgeSelected(-1)} title="Down 1 semitone" className="p-1 rounded-sm bg-[#FAF7F0] border border-[#CFC7B8] hover:border-[#B45309]">
              <ArrowDown className="w-3 h-3" />
            </button>
            <button onClick={() => nudgeSelected(1)} title="Up 1 semitone" className="p-1 rounded-sm bg-[#FAF7F0] border border-[#CFC7B8] hover:border-[#B45309]">
              <ArrowUp className="w-3 h-3" />
            </button>
            <button onClick={toggleHoldNext} className="px-2 py-0.5 text-[11px] font-mono rounded-sm bg-[#FAF7F0] border border-[#CFC7B8] hover:border-[#B45309]">
              ~ Hold
            </button>
            <button onClick={() => setAccentMode('accent')} className="px-1.5 py-0.5 text-[11px] font-mono rounded-sm bg-[#FAF7F0] border border-[#CFC7B8] hover:border-[#B45309]">
              !
            </button>
            <button onClick={() => setAccentMode('soft')} className="px-1.5 py-0.5 text-[11px] font-mono rounded-sm bg-[#FAF7F0] border border-[#CFC7B8] hover:border-[#B45309]">
              ?
            </button>
            <button onClick={() => setAccentMode('normal')} className="px-1.5 py-0.5 text-[11px] font-mono rounded-sm bg-[#FAF7F0] border border-[#CFC7B8] hover:border-[#B45309]">
              ♮
            </button>
            {selectedContext.track.instrument === 'vocal' && (
              <div className="flex items-center gap-0.5 ml-1">
                {['a', 'e', 'i', 'o', 'u'].map((v) => (
                  <button
                    key={v}
                    onClick={() => setVowel(v)}
                    className={`px-1.5 py-0.5 text-[10px] font-mono rounded-sm border ${
                      selectedContext.tok.vowel === v
                        ? 'bg-[#B45309] text-white border-[#B45309]'
                        : 'bg-[#FAF7F0] border-[#CFC7B8] hover:border-[#B45309]'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
            <button
              onClick={() => {
                onEditToken(selectedContext.track, selectedContext.tok.barIndex, selectedContext.tok.stepInBar, '.');
                onSelect(null);
              }}
              className="px-2 py-0.5 text-[11px] rounded-sm bg-[#FAF7F0] border border-[#CFC7B8] hover:border-rose-600 hover:text-rose-700 flex items-center gap-1"
            >
              <Eraser className="w-3 h-3" />
              Erase
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#4E5158]">
            <span>Bars {pageStart + 1}–{pageStart + barCount}/{score.totalBars}</span>
            <span aria-hidden="true" className="text-[#ABA393]">·</span>
            <span>Click staff to add note · drag note vertically · right-click to erase</span>
          </div>
        )}

        <button
          onClick={handleDownloadSvg}
          className="px-2.5 py-1 rounded-sm bg-[#1A1C20] hover:bg-[#2E323A] text-[#FAF7F0] text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3 h-3" />
          Save Sheet SVG
        </button>
      </div>

      {/* Engraved Interactive Vector Music Score */}
      <div className="overflow-x-auto p-3">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${totalWidth} ${totalHeight}`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerLeave={() => {
            setHoverInfo(null);
            dragRef.current = null;
          }}
          onPointerDown={handleStaffSlotClick}
          onContextMenu={(e) => e.preventDefault()}
          className="w-full min-w-[740px] h-auto block select-none touch-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="0" y="0" width={totalWidth} height={totalHeight} fill="#FAF7F0" />

          {/* Score Title & Markings */}
          <text x={totalWidth / 2} y={28} textAnchor="middle" fontSize="20" fontWeight="600" fontFamily="Georgia, serif" fill="#16171A">
            {score.title}
          </text>
          <text x={leftMargin} y={50} fontSize="11.5" fontFamily="Georgia, serif" fill="#3F424A">
            {`♩ = ${score.tempo}   ·   ${score.key}   ·   ${score.timeNum}/${score.timeDen}`}
          </text>

          {/* Left System Bracket */}
          {visibleTracks.length > 1 && (
            <line
              x1={leftMargin - 38}
              y1={headerHeight + 22}
              x2={leftMargin - 38}
              y2={headerHeight + (visibleTracks.length - 1) * trackRowGap + 22 + staffHeight}
              stroke="#1E2025"
              strokeWidth={2.5}
            />
          )}

          {/* Live Playhead */}
          {isPlaying && barIndices.includes(currentBar) && (() => {
            const localIdx = barIndices.indexOf(currentBar);
            const px = leftMargin + localIdx * barWidth + 18 + barProgress * (barWidth - 36);
            return (
              <line
                x1={px}
                y1={headerHeight + 8}
                x2={px}
                y2={headerHeight + (visibleTracks.length - 1) * trackRowGap + staffHeight + 34}
                stroke="rgba(217, 119, 6, 0.72)"
                strokeWidth={2}
                className="pointer-events-none"
              />
            );
          })()}

          {/* Ghost Hover Notehead Preview */}
          {hoverInfo && !dragRef.current && (
            <g className="pointer-events-none">
              <ellipse
                cx={hoverInfo.x}
                cy={hoverInfo.y}
                rx={4.8}
                ry={3.5}
                transform={`rotate(-18 ${hoverInfo.x} ${hoverInfo.y})`}
                fill="rgba(217, 119, 6, 0.25)"
                stroke="rgba(180, 83, 9, 0.55)"
                strokeWidth={1}
              />
              <text
                x={hoverInfo.x}
                y={hoverInfo.y - 9}
                textAnchor="middle"
                fontSize="9"
                fontFamily="'IBM Plex Mono', monospace"
                fill="#B45309"
              >
                {hoverInfo.noteLabel}
              </text>
            </g>
          )}

          {/* Render Each Voice Staff */}
          {visibleTracks.map((track, tIdx) => {
            const clef = trackClefs[tIdx];
            const staffTop = headerHeight + tIdx * trackRowGap + 22;
            const muted = mutedIds.has(track.id);

            return (
              <g key={track.id} opacity={muted ? 0.35 : 1}>
                {/* Track Name (click to mute) */}
                <g
                  className="cursor-pointer"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onToggleMute(track.id);
                  }}
                >
                  <text x={leftMargin - 46} y={staffTop + staffHeight / 2 + 1} textAnchor="end" fontSize="12" fontWeight="600" fontFamily="'DM Sans', sans-serif" fill="#1E2025">
                    {track.name}
                  </text>
                  <text x={leftMargin - 46} y={staffTop + staffHeight / 2 + 14} textAnchor="end" fontSize="9.5" fontFamily="'IBM Plex Mono', monospace" fill="#6E727C">
                    {muted ? 'muted' : track.drumLane ? track.drumLane : track.instrument}
                  </text>
                </g>

                {/* 5 Horizontal Staff Lines */}
                {[0, 1, 2, 3, 4].map((lineIdx) => (
                  <line
                    key={lineIdx}
                    x1={leftMargin - 38}
                    y1={staffTop + lineIdx * lineGap}
                    x2={totalWidth - rightMargin}
                    y2={staffTop + lineIdx * lineGap}
                    stroke="#6B6E76"
                    strokeWidth={0.95}
                    className="pointer-events-none"
                  />
                ))}

                {renderClef(clef, leftMargin - 33, staffTop)}
                {pageStart === 0 && (
                  <g fontFamily="Georgia, serif" fontWeight="bold" fontSize="16" fill="#1B1C20" textAnchor="middle" className="pointer-events-none">
                    <text x={leftMargin - 7} y={staffTop + 14}>{score.timeNum}</text>
                    <text x={leftMargin - 7} y={staffTop + 30}>{score.timeDen}</text>
                  </g>
                )}

                {barIndices.map((barIdx, col) => {
                  const barX = leftMargin + col * barWidth;
                  const targetBarIdx = barIdx % Math.max(1, track.bars.length);
                  const bar = track.bars[targetBarIdx] ?? [];
                  const isCurrent = isPlaying && currentBar === barIdx;
                  const activeStep = isCurrent ? Math.floor(barProgress * bar.length) : -1;
                  const isLastBar = barIdx === score.totalBars - 1;

                  return (
                    <g key={barIdx}>
                      {/* Clickable Measure Number to Jump Playback */}
                      {tIdx === 0 && (
                        <text
                          x={barX + 6}
                          y={staffTop - 16}
                          fontSize="10"
                          fontWeight="600"
                          fontFamily="'IBM Plex Mono', monospace"
                          fill={isCurrent ? '#B45309' : '#6A655C'}
                          className="cursor-pointer"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onJumpBar(barIdx);
                          }}
                        >
                          Bar {barIdx + 1}
                        </text>
                      )}

                      <line x1={barX} y1={staffTop} x2={barX} y2={staffTop + staffHeight} stroke="#494C54" strokeWidth={col === 0 ? 1.3 : 1} className="pointer-events-none" />

                      {col === barIndices.length - 1 && (
                        <g className="pointer-events-none">
                          <line x1={barX + barWidth - (isLastBar ? 4 : 0)} y1={staffTop} x2={barX + barWidth - (isLastBar ? 4 : 0)} y2={staffTop + staffHeight} stroke="#2A2D33" strokeWidth={1} />
                          {isLastBar && (
                            <line x1={barX + barWidth} y1={staffTop} x2={barX + barWidth} y2={staffTop + staffHeight} stroke="#16171A" strokeWidth={2.8} />
                          )}
                        </g>
                      )}

                      {bar.map((tok, i) => {
                        const usableBar = barWidth - 36;
                        const slotW = usableBar / Math.max(1, bar.length);
                        const nx = barX + 18 + (i + 0.5) * slotW;
                        const endX = barX + 18 + (i + tok.holdSteps - 0.5) * slotW;
                        const isLit = isCurrent && activeStep >= i && activeStep < i + tok.holdSteps && tok.type !== 'rest' && tok.type !== 'dynamic';
                        const isSel = selected?.trackId === track.id && selected.barIndex === targetBarIdx && selected.stepInBar === i;
                        return renderNoteEvent(tok, track, clef, nx, endX, staffTop, isLit, isSel);
                      })}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
