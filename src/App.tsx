import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { VOCAL_PHONEMES } from './audio/dsp/vocalTract';
import { audioEngine } from './audio/engine';
import {
  BLOWN_PRESETS,
  DEFAULT_DRUM_PARAMS,
  DEFAULT_VOCAL_PARAMS,
  MODAL_PRESETS,
  SEQUENCER_PRESETS,
  STRING_PRESETS,
} from './audio/presets';
import { degreeToMidi, midiToHz, midiToName } from './audio/scales';
import type {
  BlownParams,
  DrumParams,
  DrumVoice,
  InstrumentKind,
  LastModalHitEvent,
  LastPluckEvent,
  ModalParams,
  ReverbSpace,
  SequencerState,
  StringParams,
  StudioTab,
  VocalParams,
  VocalPhraseNote,
} from './audio/types';
import { studioRecorder, type RecordedTake } from './audio/recorder';
import { InstrumentsView } from './components/InstrumentsView';
import { RecorderDrawer } from './components/RecorderDrawer';
import { ScoreStudioView } from './components/ScoreStudioView';
import { SequencerView } from './components/SequencerView';
import { SfxLabView } from './components/SfxLabView';
import { VisualizerStrip } from './components/VisualizerStrip';
import { VocalTractView } from './components/VocalTractView';

const STORAGE_KEY = 'resonance_studio_seq_v1';

const KEY_TO_OFFSET: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11,
  k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17,
};

const KEY_TO_DRUM: Record<string, DrumVoice> = {
  z: 'kick', x: 'snare', c: 'tom', v: 'rim', b: 'hihat', n: 'cymbal',
};

const NAV_TABS: { id: StudioTab; label: string }[] = [
  { id: 'score', label: 'Text Score' },
  { id: 'instruments', label: 'Instruments' },
  { id: 'vocal', label: 'Vocal Tract' },
  { id: 'sfx', label: 'SFX Lab' },
  { id: 'sequencer', label: 'Sequencer' },
];

export default function App() {
  const [tab, setTab] = useState<StudioTab>('score');
  const [instKind, setInstKind] = useState<InstrumentKind>('string');

  const [stringParams, setStringParams] = useState<StringParams>(STRING_PRESETS.acoustic.params);
  const [modalParams, setModalParams] = useState<ModalParams>(MODAL_PRESETS.bell.params);
  const [blownParams, setBlownParams] = useState<BlownParams>(BLOWN_PRESETS.flute.params);
  const [drumParams, setDrumParams] = useState<DrumParams>(DEFAULT_DRUM_PARAMS);
  const [vocalParams, setVocalParams] = useState<VocalParams>(DEFAULT_VOCAL_PARAMS);

  const [reverbSpace, setReverbSpace] = useState<ReverbSpace>('hall');
  const [reverbMix, setReverbMix] = useState<number>(0.28);
  const [masterVolume, setMasterVolume] = useState<number>(0.82);

  const [baseMidi, setBaseMidi] = useState<number>(60); // C4
  const [activeMidi, setActiveMidi] = useState<number | null>(null);
  const [activeNoteLabel, setActiveNoteLabel] = useState<string>('--');
  const [lastPluck, setLastPluck] = useState<LastPluckEvent | null>(null);
  const [lastModalHit, setLastModalHit] = useState<LastModalHitEvent | null>(null);

  const [sequencer, setSequencer] = useState<SequencerState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as SequencerState;
    } catch {
      // Ignore storage errors
    }
    return SEQUENCER_PRESETS.glass.state;
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [exporting, setExporting] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState(0);
  const [recordedNoteCount, setRecordedNoteCount] = useState(0);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [takes, setTakes] = useState<RecordedTake[]>([]);
  const [takesOpen, setTakesOpen] = useState(false);
  const [externalScore, setExternalScore] = useState<{ id: string; text: string } | null>(null);

  // Refs for jitter-free real-time scheduling with live parameter updates
  const seqRef = useRef(sequencer);
  const stringRef = useRef(stringParams);
  const modalRef = useRef(modalParams);
  const vocalRef = useRef(vocalParams);
  const drumRef = useRef(drumParams);

  useEffect(() => {
    seqRef.current = sequencer;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sequencer));
    } catch {
      // Ignore quota errors
    }
  }, [sequencer]);

  useEffect(() => { stringRef.current = stringParams; }, [stringParams]);
  useEffect(() => { modalRef.current = modalParams; }, [modalParams]);
  useEffect(() => { vocalRef.current = vocalParams; }, [vocalParams]);
  useEffect(() => { drumRef.current = drumParams; }, [drumParams]);

  const handleMasterVolume = (v: number) => {
    setMasterVolume(v);
    audioEngine.setMasterVolume(v);
  };

  const handleReverbMix = (v: number) => {
    setReverbMix(v);
    audioEngine.setReverbMix(v);
  };

  const handleReverbSpace = (space: ReverbSpace) => {
    setReverbSpace((prev) => {
      if (prev === space) return prev;
      audioEngine.setReverbSpace(space);
      return space;
    });
  };

  const playNote = useCallback(
    (midi: number, velocity = 0.85) => {
      const hz = midiToHz(midi);
      setActiveMidi(midi);
      setActiveNoteLabel(midiToName(midi));
      window.setTimeout(() => setActiveMidi((prev) => (prev === midi ? null : prev)), 180);

      if (tab === 'vocal') {
        audioEngine.playVocal({ ...vocalRef.current, pitchHz: hz }, 0.72, velocity);
        studioRecorder.recordEvent({ instrument: 'vocal', midi, vowel: 'a', velocity });
        return;
      }

      if (instKind === 'string') {
        audioEngine.playString(hz, stringRef.current, velocity);
        studioRecorder.recordEvent({
          instrument: stringRef.current.material === 'nylon' ? 'nylon' : stringRef.current.material === 'gut' ? 'harp' : stringRef.current.material === 'wire' ? 'koto' : 'steel',
          midi,
          velocity,
        });
        setLastPluck({
          time: performance.now(),
          position: stringRef.current.pluckPosition,
          freq: hz,
          velocity,
          damping: stringRef.current.damping,
          decay: stringRef.current.decay,
        });
      } else if (instKind === 'modal') {
        audioEngine.playModal(hz, modalRef.current, velocity);
        studioRecorder.recordEvent({
          instrument: modalRef.current.geometry === 'bar' ? 'marimba' : modalRef.current.geometry === 'membrane' ? 'bell' : modalRef.current.geometry,
          midi,
          velocity,
        });
        setLastModalHit({
          time: performance.now(),
          x: modalRef.current.strikeX,
          y: modalRef.current.strikeY,
          geometry: modalRef.current.geometry,
          velocity,
          freq: hz,
          decay: modalRef.current.decay,
        });
      } else if (instKind === 'blown') {
        audioEngine.playBlown(hz, blownParams, velocity, 0.75);
        studioRecorder.recordEvent({
          instrument: blownParams.model === 'brass' ? 'horn' : blownParams.model === 'bowed' ? 'cello' : blownParams.model,
          midi,
          velocity,
        });
      } else {
        const voices: DrumVoice[] = ['kick', 'snare', 'tom', 'rim', 'hihat', 'cymbal'];
        const dv = voices[Math.abs(midi) % voices.length];
        audioEngine.playDrum(dv, drumRef.current, velocity);
        studioRecorder.recordEvent({ instrument: 'drums', drumVoice: dv, velocity });
      }
    },
    [tab, instKind, blownParams]
  );

  const handlePluckString = useCallback((position: number, velocity: number, freqOffsetSemi: number) => {
    const midi = baseMidi + freqOffsetSemi;
    const hz = midiToHz(midi);
    const updated = { ...stringRef.current, pluckPosition: position };
    setStringParams(updated);
    setActiveNoteLabel(midiToName(midi));
    audioEngine.playString(hz, updated, velocity);
    studioRecorder.recordEvent({
      instrument: updated.material === 'nylon' ? 'nylon' : updated.material === 'gut' ? 'harp' : updated.material === 'wire' ? 'koto' : 'steel',
      midi,
      velocity,
    });
  }, [baseMidi]);

  const handleStrikeModal = useCallback((x: number, y: number, velocity: number) => {
    const updated = { ...modalRef.current, strikeX: x, strikeY: y };
    setModalParams(updated);
    const hz = midiToHz(baseMidi);
    setActiveNoteLabel(midiToName(baseMidi));
    audioEngine.playModal(hz, updated, velocity);
    studioRecorder.recordEvent({
      instrument: updated.geometry === 'bar' ? 'marimba' : updated.geometry === 'membrane' ? 'bell' : updated.geometry,
      midi: baseMidi,
      velocity,
    });
    setLastModalHit({
      time: performance.now(),
      x,
      y,
      geometry: updated.geometry,
      velocity,
      freq: hz,
      decay: updated.decay,
    });
  }, [baseMidi]);

  const handlePlayDrum = useCallback((voice: DrumVoice, velocity = 0.9) => {
    setActiveNoteLabel(voice.toUpperCase());
    audioEngine.playDrum(voice, drumRef.current, velocity);
    studioRecorder.recordEvent({ instrument: 'drums', drumVoice: voice, velocity });
  }, []);

  const handleTriggerVocal = useCallback((override?: Partial<VocalParams>, duration = 0.85) => {
    const next = { ...vocalRef.current, ...override };
    setActiveNoteLabel(`${Math.round(next.pitchHz)}Hz`);
    audioEngine.playVocal(next, duration, 0.86);
    const midi = Math.round(69 + 12 * Math.log2(Math.max(40, next.pitchHz) / 440));
    studioRecorder.recordEvent({ instrument: 'vocal', midi, vowel: 'a', velocity: 0.86 });
  }, []);

  const handlePlayPhrase = useCallback((notes: VocalPhraseNote[], onStep: (i: number) => void) => {
    audioEngine.playVocalPhrase(vocalRef.current, notes, seqRef.current.bpm, onStep);
  }, []);

  // Real-time 16-step scheduler
  useEffect(() => {
    if (!isPlaying) return;
    let stepIdx = 0;
    let timerId = 0;
    let active = true;

    const tick = () => {
      if (!active) return;
      const seq = seqRef.current;
      const stepDurSec = 60 / Math.max(50, seq.bpm) / 4;
      const hasSolo = seq.tracks.some((t) => t.solo);

      setCurrentStep(stepIdx);

      seq.tracks.forEach((track) => {
        if (hasSolo ? !track.solo : track.muted) return;
        const st = track.steps[stepIdx];
        if (!st || !st.active) return;

        const vel = Math.max(0.12, Math.min(1, st.velocity * track.volume + (Math.random() - 0.5) * seq.humanize * 0.14));
        const offset = Math.max(0, (Math.random() - 0.5) * seq.humanize * 0.016);

        if (track.kind === 'string') {
          const midi = degreeToMidi(seq.rootMidi, seq.scale, st.noteOffset, track.octave);
          audioEngine.playString(midiToHz(midi), stringRef.current, vel, offset);
          setActiveNoteLabel(midiToName(midi));
        } else if (track.kind === 'modal') {
          const midi = degreeToMidi(seq.rootMidi, seq.scale, st.noteOffset, track.octave);
          audioEngine.playModal(midiToHz(midi), modalRef.current, vel, offset);
        } else if (track.kind === 'vocal') {
          const midi = degreeToMidi(seq.rootMidi, seq.scale, st.noteOffset, track.octave);
          const ph = VOCAL_PHONEMES[st.phonemeIdx ?? 3] ?? VOCAL_PHONEMES[3];
          audioEngine.playVocal(
            { ...vocalRef.current, f1: ph.f1, f2: ph.f2, f3: ph.f3, f4: ph.f4, pitchHz: midiToHz(midi) },
            stepDurSec * 4.5,
            vel,
            'none',
            offset
          );
        } else {
          audioEngine.playDrum(track.kind, drumRef.current, vel, offset);
        }
      });

      const swingMs = stepIdx % 2 === 0 ? stepDurSec * (1 + seq.swing) * 1000 : stepDurSec * (1 - seq.swing) * 1000;
      stepIdx = (stepIdx + 1) % 16;
      timerId = window.setTimeout(tick, Math.max(55, swingMs));
    };

    tick();
    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [isPlaying]);

  // Live recording timer & note counter updater
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordElapsedSec(studioRecorder.getElapsedSec());
      setRecordedNoteCount(studioRecorder.getEventCount());
    }, 100);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Standalone metronome click loop (plays whenever Click is on)
  useEffect(() => {
    if (!metronomeOn) return;
    let beat = 0;
    let timer = 0;
    let active = true;
    const tick = () => {
      if (!active) return;
      audioEngine.playMetronomeClick(beat % 4 === 0);
      beat += 1;
      const ms = (60 / Math.max(50, seqRef.current.bpm)) * 1000;
      timer = window.setTimeout(tick, ms);
    };
    tick();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [metronomeOn]);

  const handleToggleRecord = async () => {
    if (isRecording) {
      const { node } = audioEngine.getMasterOutput();
      const take = await studioRecorder.stop(takes.length + 1, node);
      setIsRecording(false);
      setRecordElapsedSec(0);
      setRecordedNoteCount(0);
      setTakes((prev) => [take, ...prev]);
      setTakesOpen(true);
    } else {
      const { ctx, node, analyser } = audioEngine.getMasterOutput();
      studioRecorder.start(ctx, node, analyser, seqRef.current.bpm);
      setIsRecording(true);
      setRecordElapsedSec(0);
      setRecordedNoteCount(0);
    }
  };

  // Global keyboard shortcuts (Space play/stop, A-L melodic, Z-N drums)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
        return;
      }

      const key = e.key.toLowerCase();
      if (key in KEY_TO_DRUM) {
        handlePlayDrum(KEY_TO_DRUM[key], 0.9);
        return;
      }
      if (key in KEY_TO_OFFSET) {
        playNote(baseMidi + KEY_TO_OFFSET[key], 0.85);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [baseMidi, playNote, handlePlayDrum]);

  const handleExportSequence = async () => {
    setExporting(true);
    try {
      const blob = await audioEngine.exportSequenceWav(
        sequencer,
        stringParams,
        modalParams,
        vocalParams,
        drumParams,
        2
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `resonance-sequence-${sequencer.bpm}bpm.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111214] text-[#EAE8E3] flex flex-col">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="border-b border-[#25282E] bg-[#131518]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            onClick={() => setTab('instruments')}
            className="text-base font-semibold tracking-tight text-[#EAE8E3] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Resonance
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="flex items-center gap-6 overflow-x-auto">
            {NAV_TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`text-sm py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#EAE8E3] border-amber-500 font-medium'
                      : 'text-[#8C9098] border-transparent hover:text-[#EAE8E3]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              onClick={handleExportSequence}
              disabled={exporting}
              className="px-3.5 py-1.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-[#111214] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Rendering…' : 'Export WAV'}
            </button>
          </div>
        </div>
      </header>

      {/* Transport & Live Oscilloscope / FFT Strip */}
      <VisualizerStrip
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        isRecording={isRecording}
        onToggleRecord={handleToggleRecord}
        recordElapsedSec={recordElapsedSec}
        metronomeOn={metronomeOn}
        onToggleMetronome={() => setMetronomeOn((m) => !m)}
        takesCount={takes.length}
        onToggleTakesDrawer={() => setTakesOpen((o) => !o)}
        bpm={sequencer.bpm}
        onBpmChange={(bpm) => setSequencer((prev) => ({ ...prev, bpm }))}
        reverbSpace={reverbSpace}
        onReverbSpaceChange={handleReverbSpace}
        reverbMix={reverbMix}
        onReverbMixChange={handleReverbMix}
        masterVolume={masterVolume}
        onMasterVolumeChange={handleMasterVolume}
        activeNoteLabel={activeNoteLabel}
      />

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {tab === 'instruments' && (
          <InstrumentsView
            kind={instKind}
            onKindChange={setInstKind}
            stringParams={stringParams}
            onStringParamsChange={setStringParams}
            modalParams={modalParams}
            onModalParamsChange={setModalParams}
            blownParams={blownParams}
            onBlownParamsChange={setBlownParams}
            drumParams={drumParams}
            onDrumParamsChange={setDrumParams}
            baseMidi={baseMidi}
            onBaseMidiChange={setBaseMidi}
            activeMidi={activeMidi}
            lastPluck={lastPluck}
            lastModalHit={lastModalHit}
            onPlayNote={playNote}
            onPlayDrum={handlePlayDrum}
            onPluckString={handlePluckString}
            onStrikeModal={handleStrikeModal}
          />
        )}

        {tab === 'vocal' && (
          <VocalTractView
            params={vocalParams}
            bpm={sequencer.bpm}
            onParamsChange={setVocalParams}
            onTriggerVocal={handleTriggerVocal}
            onPlayPhrase={handlePlayPhrase}
          />
        )}

        {tab === 'sfx' && <SfxLabView />}

        {tab === 'score' && (
          <ScoreStudioView
            stringDefaults={stringParams}
            externalScore={externalScore}
            onSyncTransport={(bpm, mix, space) => {
              setSequencer((prev) => (prev.bpm === bpm ? prev : { ...prev, bpm }));
              handleReverbMix(mix);
              handleReverbSpace(space);
            }}
            onPlayingChange={(playing) => {
              if (playing) setIsPlaying(false);
            }}
          />
        )}

        {tab === 'sequencer' && (
          <SequencerView
            sequencer={sequencer}
            currentStep={currentStep}
            isPlaying={isPlaying}
            onChange={setSequencer}
            onLoadPreset={(key) => {
              const preset = SEQUENCER_PRESETS[key];
              if (preset) setSequencer(JSON.parse(JSON.stringify(preset.state)));
            }}
          />
        )}
      </main>

      <RecorderDrawer
        open={takesOpen}
        onClose={() => setTakesOpen(false)}
        takes={takes}
        isRecording={isRecording}
        elapsedSec={recordElapsedSec}
        recordedNoteCount={recordedNoteCount}
        onDeleteTake={(id) => {
          setTakes((prev) => {
            const target = prev.find((t) => t.id === id);
            if (target?.audioUrl) URL.revokeObjectURL(target.audioUrl);
            return prev.filter((t) => t.id !== id);
          });
        }}
        onSendToScore={(take) => {
          setExternalScore({ id: take.id, text: take.scoreText });
          setTab('score');
          setTakesOpen(false);
        }}
      />
    </div>
  );
}
