import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Play, Save, Square, Trash2 } from 'lucide-react';
import { cycleDrumHit, replaceTokenInScoreText } from '../audio/scoreEditor';
import {
  auditionScoreToken,
  parseScoreText,
  playScoreBar,
  renderScoreWav,
  SCORE_PRESETS,
  type ParsedScore,
  type ScoreTrack,
} from '../audio/scoreParser';
import type { ReverbSpace, StringParams } from '../audio/types';
import { SheetMusicView, type SelectedNoteRef } from './SheetMusicView';

interface ScoreStudioViewProps {
  stringDefaults: StringParams;
  externalScore?: { id: string; text: string } | null;
  onSyncTransport?: (bpm: number, reverbMix: number, space: ReverbSpace) => void;
  onPlayingChange?: (playing: boolean) => void;
}

interface SavedScore {
  id: string;
  name: string;
  text: string;
  updatedAt: number;
}

const SAVED_SCORES_KEY = 'resonance_saved_scores_v1';

const INSERT_GROUPS: Array<{ title: string; items: Array<{ label: string; text: string }> }> = [
  {
    title: 'Voices & Instruments',
    items: [
      { label: 'Steel Guitar', text: '\n[Guitar | steel]\n| D3 F3 A3 D4 . A3 F3 E3 |\n' },
      { label: 'Nylon Chords', text: '\n[Chords | nylon]\n| Dm7 ~ ~ ~ C7 ~ ~ ~ |\n' },
      { label: 'Concert Harp', text: '\n[Harp | harp]\n| F3 A3 C4 E4 G4 E4 C4 A3 |\n' },
      { label: 'Flute Melody', text: '\n[Flute | flute]\n| . A4 ~ G4 F4 E4 D4 ~ |\n' },
      { label: 'Vocal Choir', text: '\n[Choir | vocal a o u e]\n| D3 ~ ~ ~ ~ ~ ~ ~ |\n' },
      { label: 'Glass Bowls', text: '\n[Glass | glass]\n| D5 . . A4 . . C5 . |\n' },
      { label: 'Drum Groove', text: '\n[Drums]\nKick:  | x . . . x . x . |\nSnare: | . . . . x . . . |\nHat:   | x . o . x . o x |\n' },
    ],
  },
  {
    title: 'Chords & Markings',
    items: [
      { label: 'Am', text: 'Am ' },
      { label: 'F', text: 'F ' },
      { label: 'C', text: 'C ' },
      { label: 'G', text: 'G ' },
      { label: 'Dm7', text: 'Dm7 ' },
      { label: 'Bbmaj7', text: 'Bbmaj7 ' },
      { label: '~ hold', text: '~ ' },
      { label: '. rest', text: '. ' },
      { label: '! accent', text: '!' },
      { label: '? soft', text: '?' },
      { label: 'mp', text: 'mp ' },
      { label: 'f', text: 'f ' },
    ],
  },
];

function escapeHtml(src: string): string {
  return src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightScoreText(src: string): string {
  return src
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
        return `<span class="text-[#6B717C] italic">${escapeHtml(line)}</span>`;
      }
      if (/^\[[^\]]+\]$/.test(trimmed)) {
        return `<span class="text-amber-400 font-semibold">${escapeHtml(line)}</span>`;
      }
      if (/^[A-Za-z]+\s*:/.test(trimmed) && !line.includes('|')) {
        const idx = line.indexOf(':');
        return `<span class="text-[#D4A276]">${escapeHtml(line.slice(0, idx + 1))}</span><span class="text-[#EAE8E3]">${escapeHtml(line.slice(idx + 1))}</span>`;
      }
      // Highlight measure lines musically
      return line.replace(
        /(\|)|(^[A-Za-z]+:)|("[^"]*")|(\b(?:pp|p|mp|mf|f|ff)\b)|([A-G][#b]?(?:maj7|min7|madd9|add9|sus2|sus4|dim|aug|min|maj|m7|m|7|5)[!?]?)|([A-G][#b]?-?\d[!?]?)|([~_])|(\.)|([xXo])/g,
        (m, bar, lane, vowel, dyn, chord, note, hold, rest, hit) => {
          if (bar) return `<span class="text-[#565B66]">${escapeHtml(bar)}</span>`;
          if (lane) return `<span class="text-[#D4A276]">${escapeHtml(lane)}</span>`;
          if (vowel) return `<span class="text-emerald-400">${escapeHtml(vowel)}</span>`;
          if (dyn) return `<span class="text-sky-300 italic">${escapeHtml(dyn)}</span>`;
          if (chord) return `<span class="text-[#86B88E] font-medium">${escapeHtml(chord)}</span>`;
          if (note) return `<span class="text-[#EAE8E3]">${escapeHtml(note)}</span>`;
          if (hold) return `<span class="text-amber-500/80">${escapeHtml(hold)}</span>`;
          if (rest) return `<span class="text-[#585D66]">${escapeHtml(rest)}</span>`;
          if (hit) return `<span class="text-amber-300">${escapeHtml(hit)}</span>`;
          return escapeHtml(m);
        }
      );
    })
    .join('\n');
}

export const ScoreStudioView: React.FC<ScoreStudioViewProps> = ({
  stringDefaults,
  externalScore,
  onSyncTransport,
  onPlayingChange,
}) => {
  const [presetId, setPresetId] = useState<string>(SCORE_PRESETS[0].id);
  const [scoreText, setScoreText] = useState<string>(SCORE_PRESETS[0].text);
  const [mutedIds, setMutedIds] = useState<Set<string>>(new Set());
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBar, setCurrentBar] = useState(0);
  const [barProgress, setBarProgress] = useState(0); // 0..1 within current bar
  const [exporting, setExporting] = useState(false);
  const [viewMode, setViewMode] = useState<'sheet' | 'grid'>('sheet');
  const [selectedNote, setSelectedNote] = useState<SelectedNoteRef | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [savedScores, setSavedScores] = useState<SavedScore[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_SCORES_KEY);
      if (raw) return JSON.parse(raw) as SavedScore[];
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const parsed: ParsedScore = useMemo(() => parseScoreText(scoreText), [scoreText]);
  const highlighted = useMemo(() => highlightScoreText(scoreText + '\n'), [scoreText]);
  const lineCount = useMemo(() => scoreText.split('\n').length, [scoreText]);

  const parsedRef = useRef(parsed);
  const mutedRef = useRef(mutedIds);
  const stringRef = useRef(stringDefaults);
  const startBarRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const lastSyncRef = useRef<{ tempo: number; mix: number; space: ReverbSpace }>({
    tempo: -1,
    mix: -1,
    space: 'hall',
  });

  useEffect(() => {
    parsedRef.current = parsed;
    const prev = lastSyncRef.current;
    if (prev.tempo !== parsed.tempo || prev.mix !== parsed.reverbMix || prev.space !== parsed.reverbSpace) {
      lastSyncRef.current = { tempo: parsed.tempo, mix: parsed.reverbMix, space: parsed.reverbSpace };
      onSyncTransport?.(parsed.tempo, parsed.reverbMix, parsed.reverbSpace);
    }
  }, [parsed, onSyncTransport]);

  useEffect(() => { mutedRef.current = mutedIds; }, [mutedIds]);
  useEffect(() => { stringRef.current = stringDefaults; }, [stringDefaults]);
  useEffect(() => { onPlayingChange?.(isPlaying); }, [isPlaying, onPlayingChange]);

  useEffect(() => {
    if (!externalScore) return;
    setScoreText(externalScore.text);
    setPresetId('');
    setSelectedNote(null);
    setCurrentBar(0);
    startBarRef.current = 0;
    setViewMode('sheet');
    setStatusMsg('Loaded recorded take');
    window.setTimeout(() => setStatusMsg(''), 2800);
  }, [externalScore]);

  // Bar-accurate playback loop with smooth playhead progress
  useEffect(() => {
    if (!isPlaying) {
      setBarProgress(0);
      return;
    }

    let active = true;
    let barIdx = startBarRef.current % Math.max(1, parsedRef.current.totalBars);
    let timerId = 0;
    let rafId = 0;
    let barStartWall = performance.now();
    let barDurMs = 2000;

    const tickBar = () => {
      if (!active) return;
      const sc = parsedRef.current;
      const idx = barIdx % Math.max(1, sc.totalBars);
      setCurrentBar(idx);
      const durSec = playScoreBar(sc, idx, mutedRef.current, stringRef.current);
      barStartWall = performance.now();
      barDurMs = durSec * 1000;
      barIdx = (idx + 1) % Math.max(1, sc.totalBars);
      timerId = window.setTimeout(tickBar, Math.max(250, barDurMs));
    };

    const tickProgress = () => {
      if (!active) return;
      const pct = Math.max(0, Math.min(0.999, (performance.now() - barStartWall) / Math.max(1, barDurMs)));
      setBarProgress(pct);
      rafId = requestAnimationFrame(tickProgress);
    };

    tickBar();
    rafId = requestAnimationFrame(tickProgress);

    return () => {
      active = false;
      window.clearTimeout(timerId);
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      startBarRef.current = currentBar;
      setIsPlaying(true);
    }
  };

  const handleJumpBar = (barIdx: number) => {
    startBarRef.current = barIdx;
    setCurrentBar(barIdx);
    if (isPlaying) {
      setIsPlaying(false);
      window.setTimeout(() => setIsPlaying(true), 25);
    }
  };

  const toggleMute = (id: string) => {
    setMutedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleEditToken = (track: ScoreTrack, barIndex: number, stepInBar: number, newRaw: string) => {
    setScoreText((prev) => replaceTokenInScoreText(prev, track, barIndex, stepInBar, newRaw));
    setPresetId('');
  };

  const handleInsert = (snippet: string) => {
    const ta = textareaRef.current;
    if (!ta) {
      setScoreText((prev) => `${prev}${snippet}`);
      return;
    }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const next = scoreText.slice(0, start) + snippet + scoreText.slice(end);
    setScoreText(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + snippet.length;
    });
  };

  const handleSave = () => {
    const name = parsed.title || 'Untitled Score';
    const next: SavedScore[] = [
      { id: `${Date.now()}`, name, text: scoreText, updatedAt: Date.now() },
      ...savedScores.filter((s) => s.name !== name),
    ].slice(0, 12);
    setSavedScores(next);
    try {
      localStorage.setItem(SAVED_SCORES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    setStatusMsg(`Saved "${name}"`);
    window.setTimeout(() => setStatusMsg(''), 2500);
  };

  const handleExportWav = async () => {
    setExporting(true);
    try {
      const blob = await renderScoreWav(parsed, mutedIds, stringDefaults);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `resonance-${parsed.title.toLowerCase().replace(/\s+/g, '-') || 'score'}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const syncScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleTogglePlay();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Score Editor & Visual Sheet (8 cols) */}
      <section className="lg:col-span-8 flex flex-col gap-5">
        {/* Preset Selector & Transport Row */}
        <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SCORE_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setPresetId(p.id);
                  setScoreText(p.text);
                  setMutedIds(new Set());
                  setCurrentBar(0);
                  startBarRef.current = 0;
                }}
                className={`px-2.5 py-1 text-[11px] rounded-sm border transition-colors whitespace-nowrap shrink-0 ${
                  presetId === p.id
                    ? 'bg-[#242830] border-amber-500/70 text-amber-400 font-medium'
                    : 'bg-[#111316] border-[#262930] text-[#9A9FA8] hover:text-[#EAE8E3]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleTogglePlay}
              className={`px-3.5 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                isPlaying
                  ? 'bg-[#2B201E] border border-rose-500/60 text-rose-200 hover:bg-[#3A2724]'
                  : 'bg-amber-500 hover:bg-amber-400 text-[#111214]'
              }`}
            >
              {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {isPlaying ? 'Stop Score' : 'Play Score'}
            </button>

            <button
              onClick={handleSave}
              className="px-3 py-1.5 rounded-sm bg-[#121417] border border-[#2E333C] hover:border-amber-500/60 text-[#EAE8E3] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>

            <button
              onClick={handleExportWav}
              disabled={exporting}
              className="px-3 py-1.5 rounded-sm bg-[#121417] border border-[#2E333C] hover:border-amber-500/60 text-[#EAE8E3] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Rendering…' : 'Export WAV'}
            </button>
          </div>
        </div>

        {/* Text Score Editor */}
        <div className="bg-[#0D0E10] border border-[#262930] rounded-sm overflow-hidden flex flex-col">
          {/* Parsed Song Summary Bar (clean unboxed metadata) */}
          <div className="px-4 py-2 bg-[#14161A] border-b border-[#22252B] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-[#EAE8E3] truncate">{parsed.title}</span>
              <span className="text-[#454A54]" aria-hidden="true">·</span>
              <span className="text-[#9A9FA8] font-mono tabular-nums">{parsed.tempo} BPM</span>
              <span className="text-[#454A54]" aria-hidden="true">·</span>
              <span className="text-[#9A9FA8]">{parsed.key}</span>
              <span className="text-[#454A54]" aria-hidden="true">·</span>
              <span className="text-[#9A9FA8] font-mono tabular-nums">{parsed.timeNum}/{parsed.timeDen}</span>
            </div>
            <div className="font-mono text-[11px] tabular-nums text-[#7F848E] whitespace-nowrap shrink-0">
              {statusMsg || `Bar ${currentBar + 1}/${parsed.totalBars} · ${parsed.tracks.length} voices`}
            </div>
          </div>

          <div className="relative flex h-[340px] font-mono text-[13px] leading-[1.65]">
            <div
              ref={gutterRef}
              className="w-10 shrink-0 bg-[#101215] border-r border-[#1F2228] py-3.5 pr-2 text-right text-[#525761] select-none overflow-hidden tabular-nums"
            >
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>

            <div className="relative flex-1 overflow-hidden">
              <pre
                ref={preRef}
                aria-hidden="true"
                className="absolute inset-0 m-0 p-3.5 overflow-hidden whitespace-pre pointer-events-none text-[#DCD9D0]"
                dangerouslySetInnerHTML={{ __html: highlighted }}
              />
              <textarea
                ref={textareaRef}
                value={scoreText}
                onChange={(e) => {
                  setScoreText(e.target.value);
                  setPresetId('');
                }}
                onScroll={syncScroll}
                onKeyDown={handleKeyDown}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                className="absolute inset-0 w-full h-full m-0 p-3.5 bg-transparent text-transparent caret-amber-400 resize-none focus:outline-none whitespace-pre overflow-auto selection:bg-amber-500/25"
                aria-label="Text music score editor"
              />
            </div>
          </div>

          {parsed.warnings.length > 0 && (
            <div className="px-4 py-2 bg-[#262016] border-t border-amber-500/35 text-[11px] font-mono text-amber-200/90">
              {parsed.warnings[0]}
              {parsed.warnings.length > 1 ? ` (+${parsed.warnings.length - 1} more)` : ''}
            </div>
          )}
        </div>

        {/* Live Sheet Music or Bar Grid */}
        <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#EAE8E3]">Live Score View</h2>
            <div className="flex items-center gap-1 p-0.5 bg-[#0F1114] border border-[#262930] rounded-sm">
              <button
                onClick={() => setViewMode('sheet')}
                className={`px-2.5 py-1 text-[11px] rounded-[2px] transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'sheet'
                    ? 'bg-[#252930] text-amber-400 font-medium'
                    : 'text-[#8A8E96] hover:text-[#EAE8E3]'
                }`}
              >
                Sheet Music
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1 text-[11px] rounded-[2px] transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'grid'
                    ? 'bg-[#252930] text-amber-400 font-medium'
                    : 'text-[#8A8E96] hover:text-[#EAE8E3]'
                }`}
              >
                Bar Grid
              </button>
            </div>
          </div>

          {viewMode === 'sheet' ? (
            <SheetMusicView
              score={parsed}
              mutedIds={mutedIds}
              currentBar={currentBar}
              barProgress={barProgress}
              isPlaying={isPlaying}
              stringDefaults={stringDefaults}
              selected={selectedNote}
              onSelect={setSelectedNote}
              onEditToken={handleEditToken}
              onJumpBar={handleJumpBar}
              onToggleMute={toggleMute}
            />
          ) : (
            <div className="overflow-x-auto">
            {(() => {
              const pageStart = Math.floor(currentBar / 4) * 4;
              const pageCount = Math.min(4, Math.max(1, parsed.totalBars - pageStart));
              const visibleBars = Array.from({ length: pageCount }, (_, i) => pageStart + i);
              return (
                <div className="min-w-[680px] flex flex-col gap-2">
                  {/* Bar Headers */}
                  <div
                    className="grid gap-2 items-center"
                    style={{ gridTemplateColumns: `140px repeat(${visibleBars.length}, minmax(0, 1fr))` }}
                  >
                    <div className="text-[11px] font-mono text-[#6F737C]">Voice</div>
                    {visibleBars.map((b) => {
                      const isCurrent = isPlaying && currentBar === b;
                      return (
                        <button
                          key={b}
                          onClick={() => handleJumpBar(b)}
                          className={`text-left px-2 py-0.5 rounded-[2px] font-mono text-[11px] tabular-nums transition-colors ${
                            isCurrent
                              ? 'bg-amber-500 text-[#111214] font-semibold'
                              : 'text-[#8A8E96] hover:text-[#EAE8E3] hover:bg-[#21252C]'
                          }`}
                        >
                          Bar {b + 1}
                        </button>
                      );
                    })}
                  </div>

                  {/* Track Rows */}
                  {parsed.tracks.map((track) => {
                    const muted = mutedIds.has(track.id);
                    return (
                      <div
                        key={track.id}
                        className={`grid gap-2 items-stretch transition-opacity ${muted ? 'opacity-40' : 'opacity-100'}`}
                        style={{ gridTemplateColumns: `140px repeat(${visibleBars.length}, minmax(0, 1fr))` }}
                      >
                        <button
                          onClick={() => toggleMute(track.id)}
                          className="text-left px-2.5 py-2 rounded-sm bg-[#111316] border border-[#242830] hover:border-amber-500/50 transition-colors flex flex-col justify-center"
                        >
                          <span className="text-xs font-medium text-[#EAE8E3] truncate">{track.name}</span>
                          <span className="text-[10px] font-mono text-[#787C85] truncate">
                            {muted ? 'muted' : track.drumLane ? `drum · ${track.drumLane}` : track.instrument}
                          </span>
                        </button>

                        {visibleBars.map((b) => {
                          const targetBarIdx = b % Math.max(1, track.bars.length);
                          const bar = track.bars[targetBarIdx] ?? [];
                          const isCurBar = isPlaying && currentBar === b;
                          const activeStepIdx = isCurBar ? Math.floor(barProgress * bar.length) : -1;

                          return (
                            <div
                              key={b}
                              className={`px-1.5 py-1.5 rounded-sm border flex items-center gap-0.5 overflow-hidden ${
                                isCurBar ? 'bg-[#1C1F25] border-amber-500/45' : 'bg-[#111316] border-[#22252C]'
                              }`}
                            >
                              {bar.map((tok, idx) => {
                                const isLit = isCurBar && activeStepIdx === idx && tok.type !== 'rest' && tok.type !== 'dynamic';
                                const isSel =
                                  selectedNote?.trackId === track.id &&
                                  selectedNote.barIndex === targetBarIdx &&
                                  selectedNote.stepInBar === idx;
                                return (
                                  <button
                                    key={idx}
                                    onClick={() => {
                                      if (track.drumLane) {
                                        const next = cycleDrumHit(tok.raw);
                                        handleEditToken(track, targetBarIdx, idx, next);
                                        if (next !== '.') {
                                          auditionScoreToken(track, [], stringDefaults, next === 'X' ? 0.96 : next === 'o' ? 0.42 : 0.78);
                                        }
                                      } else if (tok.type === 'note' || tok.type === 'chord') {
                                        setSelectedNote({ trackId: track.id, barIndex: targetBarIdx, stepInBar: idx });
                                        auditionScoreToken(track, tok.freqs, stringDefaults, tok.velocity, tok.vowel);
                                      } else if (tok.type === 'rest') {
                                        const nextNote = track.instrument === 'vocal' ? `A3"${track.vowels[0] ?? 'a'}"` : 'A3';
                                        handleEditToken(track, targetBarIdx, idx, nextNote);
                                        auditionScoreToken(track, [220], stringDefaults, 0.78, track.vowels[0]);
                                      }
                                    }}
                                    className={`flex-1 min-w-0 text-center py-1 rounded-[2px] font-mono text-[10px] truncate transition-colors cursor-pointer ${
                                      isLit
                                        ? 'bg-amber-500 text-[#111214] font-semibold'
                                        : isSel
                                        ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-500'
                                        : tok.type === 'chord'
                                        ? 'text-[#86B88E] hover:bg-[#1E222A]'
                                        : tok.type === 'note' || tok.type === 'hit'
                                        ? 'text-[#EAE8E3] hover:bg-[#1E222A]'
                                        : tok.type === 'hold'
                                        ? 'text-amber-500/60 hover:bg-[#1E222A]'
                                        : 'text-[#4D525B] hover:bg-[#1E222A]'
                                    }`}
                                    title={tok.raw}
                                  >
                                    {tok.label}
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
          )}
        </div>
      </section>

      {/* Right Notation Guide & Quick Insert Palette (4 cols) */}
      <aside className="lg:col-span-4 flex flex-col gap-5">
        <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#EAE8E3]">Notation Guide</h2>
            <p className="text-xs text-[#858992] mt-1 leading-relaxed">
              Write music like a plain text chart. Separate measures with <span className="font-mono text-[#EAE8E3]">|</span> and notes with spaces.
            </p>
          </div>

          <div className="border-t border-[#23262D] pt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <div>
              <div className="font-mono text-[#EAE8E3]">D3, F#4, Bb2</div>
              <div className="text-[11px] text-[#7D818A]">Single notes</div>
            </div>
            <div>
              <div className="font-mono text-[#86B88E]">Dm7, G, Bbmaj7</div>
              <div className="text-[11px] text-[#7D818A]">Strummed chords</div>
            </div>
            <div>
              <div className="font-mono text-amber-400">~ or _</div>
              <div className="text-[11px] text-[#7D818A]">Hold previous</div>
            </div>
            <div>
              <div className="font-mono text-[#8A8E96]">. or -</div>
              <div className="text-[11px] text-[#7D818A]">Rest / silence</div>
            </div>
            <div>
              <div className="font-mono text-[#EAE8E3]">D4!  /  D4?</div>
              <div className="text-[11px] text-[#7D818A]">Accent / soft</div>
            </div>
            <div>
              <div className="font-mono text-emerald-400">D3&quot;o&quot;  /  vocal</div>
              <div className="text-[11px] text-[#7D818A]">Sung vowels</div>
            </div>
            <div>
              <div className="font-mono text-sky-300">pp p mp mf f ff</div>
              <div className="text-[11px] text-[#7D818A]">Dynamics</div>
            </div>
            <div>
              <div className="font-mono text-amber-300">x  X  o  .</div>
              <div className="text-[11px] text-[#7D818A]">Drum hits</div>
            </div>
          </div>

          {INSERT_GROUPS.map((grp) => (
            <div key={grp.title} className="border-t border-[#23262D] pt-3 flex flex-col gap-2">
              <div className="text-[11px] font-medium text-[#A3A6AD]">{grp.title}</div>
              <div className="flex flex-wrap gap-1.5">
                {grp.items.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => handleInsert(item.text)}
                    className="px-2.5 py-1 text-[11px] font-mono rounded-sm bg-[#111316] border border-[#272B33] hover:border-amber-500/60 text-[#DCD9D0] hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Saved Scores */}
        <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-medium text-[#EAE8E3]">Saved Scores</h3>
            <span className="font-mono text-[11px] text-[#787C85] tabular-nums">{savedScores.length}</span>
          </div>
          {savedScores.length === 0 ? (
            <p className="text-xs text-[#70747C]">
              Edit any song sheet and click Save to keep it in this browser.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {savedScores.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-sm bg-[#111316] border border-[#242830]"
                >
                  <button
                    onClick={() => {
                      setScoreText(s.text);
                      setPresetId('');
                      setCurrentBar(0);
                    }}
                    className="text-left text-xs text-[#EAE8E3] hover:text-amber-400 truncate flex-1"
                  >
                    {s.name}
                  </button>
                  <button
                    onClick={() => {
                      const next = savedScores.filter((item) => item.id !== s.id);
                      setSavedScores(next);
                      try {
                        localStorage.setItem(SAVED_SCORES_KEY, JSON.stringify(next));
                      } catch {
                        // Ignore storage errors
                      }
                    }}
                    className="text-[#6F737C] hover:text-rose-400 shrink-0"
                    title="Delete score"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
