import { triggerBlownNote } from './dsp/blownBowed';
import { triggerStringNote } from './dsp/karplusStrong';
import { triggerDrumVoice } from './dsp/membraneDrums';
import { triggerModalNote } from './dsp/modalSynth';
import { renderSfxBuffer } from './dsp/sfxModels';
import { triggerVocalNote, VOCAL_PHONEMES } from './dsp/vocalTract';
import { createImpulseResponse } from './reverb';
import { degreeToMidi, midiToHz } from './scales';
import type {
  BlownParams,
  DrumParams,
  DrumVoice,
  ModalParams,
  ReverbSpace,
  SequencerState,
  SfxKind,
  StringParams,
  VocalParams,
  VocalPhraseNote,
} from './types';

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16-bit
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) channels.push(buffer.getChannelData(ch));

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

class PhysicsAudioEngine {
  private ctx: AudioContext | null = null;
  private busInput: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private previewOffCtx: OfflineAudioContext | null = null;
  public analyser: AnalyserNode | null = null;

  private masterVol = 0.8;
  private reverbMix = 0.28;
  private reverbSpace: ReverbSpace = 'hall';

  ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.busInput = this.ctx.createGain();
      this.busInput.gain.value = 1;

      this.dryGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = createImpulseResponse(this.ctx, this.reverbSpace);

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVol;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.82;

      this.dryGain.gain.value = 1 - this.reverbMix * 0.35;
      this.wetGain.gain.value = this.reverbMix;

      // Parallel dry + convolution reverb bus
      this.busInput.connect(this.dryGain);
      this.busInput.connect(this.wetGain);
      this.dryGain.connect(this.compressor);
      this.wetGain.connect(this.convolver);
      this.convolver.connect(this.compressor);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private getBus(): AudioNode {
    this.ensureContext();
    return this.busInput!;
  }

  getLiveBus(): AudioNode {
    return this.getBus();
  }

  getMasterOutput(): { ctx: AudioContext; node: AudioNode; analyser: AnalyserNode | null } {
    const ctx = this.ensureContext();
    return { ctx, node: this.masterGain!, analyser: this.analyser };
  }

  playMetronomeClick(isDownbeat = false): void {
    const ctx = this.ensureContext();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDownbeat ? 1320 : 880, t);
    osc.frequency.exponentialRampToValueAtTime(isDownbeat ? 660 : 440, t + 0.028);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(isDownbeat ? 0.28 : 0.16, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

    osc.connect(g);
    g.connect(this.masterGain!);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  setMasterVolume(vol: number): void {
    this.masterVol = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVol, this.ctx.currentTime, 0.02);
    }
  }

  setReverbMix(mix: number): void {
    this.reverbMix = Math.max(0, Math.min(1, mix));
    if (this.wetGain && this.dryGain && this.ctx) {
      this.wetGain.gain.setTargetAtTime(this.reverbMix, this.ctx.currentTime, 0.03);
      this.dryGain.gain.setTargetAtTime(1 - this.reverbMix * 0.35, this.ctx.currentTime, 0.03);
    }
  }

  setReverbSpace(space: ReverbSpace): void {
    this.reverbSpace = space;
    if (this.convolver && this.ctx) {
      this.convolver.buffer = createImpulseResponse(this.ctx, space);
    }
  }

  playString(freq: number, params: StringParams, velocity = 0.85, whenOffset = 0): void {
    const ctx = this.ensureContext();
    triggerStringNote(ctx, this.getBus(), freq, velocity, params, ctx.currentTime + whenOffset);
  }

  playModal(freq: number, params: ModalParams, velocity = 0.85, whenOffset = 0): void {
    const ctx = this.ensureContext();
    triggerModalNote(ctx, this.getBus(), freq, velocity, params, ctx.currentTime + whenOffset);
  }

  playBlown(freq: number, params: BlownParams, velocity = 0.85, duration = 0.8, whenOffset = 0): void {
    const ctx = this.ensureContext();
    triggerBlownNote(ctx, this.getBus(), freq, velocity, params, ctx.currentTime + whenOffset, duration);
  }

  playDrum(voice: DrumVoice, params: DrumParams, velocity = 0.9, whenOffset = 0): void {
    const ctx = this.ensureContext();
    triggerDrumVoice(ctx, this.getBus(), voice, velocity, params, ctx.currentTime + whenOffset);
  }

  playVocal(
    params: VocalParams,
    duration = 0.8,
    velocity = 0.85,
    consonant: 'none' | 'p' | 't' | 'k' | 's' | 'm' | 'n' | 'f' = 'none',
    whenOffset = 0
  ): void {
    const ctx = this.ensureContext();
    triggerVocalNote(ctx, this.getBus(), params, ctx.currentTime + whenOffset, duration, velocity, consonant);
  }

  playVocalPhrase(
    baseParams: VocalParams,
    notes: VocalPhraseNote[],
    bpm: number,
    onStep?: (index: number) => void
  ): void {
    const ctx = this.ensureContext();
    const beatSec = 60 / Math.max(40, bpm);
    let offset = 0.04;

    notes.forEach((n, idx) => {
      const ph = VOCAL_PHONEMES.find((p) => p.id === n.phoneme) ?? VOCAL_PHONEMES[3];
      const dur = n.beats * beatSec;
      const pitchHz = baseParams.pitchHz * Math.pow(2, n.degree / 12);
      triggerVocalNote(
        ctx,
        this.getBus(),
        { ...baseParams, f1: ph.f1, f2: ph.f2, f3: ph.f3, f4: ph.f4, pitchHz, nasality: Math.max(baseParams.nasality, ph.nasality) },
        ctx.currentTime + offset,
        Math.max(0.18, dur * 0.92),
        0.82,
        n.consonant ?? 'none'
      );
      if (onStep) {
        const delayMs = offset * 1000;
        window.setTimeout(() => onStep(idx), delayMs);
      }
      offset += dur;
    });
    if (onStep) {
      window.setTimeout(() => onStep(-1), (offset + 0.1) * 1000);
    }
  }

  playSfx(kind: SfxKind, values: Record<string, number>, volume = 0.85): Float32Array {
    const ctx = this.ensureContext();
    const buf = renderSfxBuffer(ctx, kind, values);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(g);
    g.connect(this.dryGain!);
    g.connect(this.wetGain!);
    src.start();
    return buf.getChannelData(0);
  }

  previewSfxWaveform(kind: SfxKind, values: Record<string, number>): Float32Array {
    if (!this.previewOffCtx) {
      this.previewOffCtx = new OfflineAudioContext(1, 22050 * 4, 22050);
    }
    const buf = renderSfxBuffer(this.previewOffCtx, kind, values);
    return buf.getChannelData(0);
  }

  async exportSfxWav(kind: SfxKind, values: Record<string, number>): Promise<Blob> {
    const previewCtx = new OfflineAudioContext(1, 44100, 44100);
    const dryBuf = renderSfxBuffer(previewCtx, kind, values);
    const tailSec = 1.0;
    const totalLen = dryBuf.length + Math.floor(44100 * tailSec);
    const off = new OfflineAudioContext(2, totalLen, 44100);

    const src = off.createBufferSource();
    src.buffer = dryBuf;

    const dry = off.createGain();
    dry.gain.value = 1 - this.reverbMix * 0.25;
    const wet = off.createGain();
    wet.gain.value = this.reverbMix * 0.7;
    const conv = off.createConvolver();
    conv.buffer = createImpulseResponse(off, this.reverbSpace);

    src.connect(dry);
    src.connect(wet);
    dry.connect(off.destination);
    wet.connect(conv);
    conv.connect(off.destination);
    src.start(0);

    const rendered = await off.startRendering();
    return encodeWav(rendered);
  }

  async exportSequenceWav(
    seq: SequencerState,
    stringParams: StringParams,
    modalParams: ModalParams,
    vocalParams: VocalParams,
    drumParams: DrumParams,
    bars = 2
  ): Promise<Blob> {
    const sr = 44100;
    const stepDur = 60 / seq.bpm / 4;
    const totalSteps = 16 * bars;
    const tailSec = 2.4;
    const totalSec = totalSteps * stepDur + tailSec;
    const off = new OfflineAudioContext(2, Math.floor(totalSec * sr), sr);

    const dry = off.createGain();
    dry.gain.value = 1 - this.reverbMix * 0.3;
    const wet = off.createGain();
    wet.gain.value = this.reverbMix;
    const conv = off.createConvolver();
    conv.buffer = createImpulseResponse(off, this.reverbSpace);
    const comp = off.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = 4;
    const master = off.createGain();
    master.gain.value = this.masterVol;

    dry.connect(comp);
    wet.connect(conv);
    conv.connect(comp);
    comp.connect(master);
    master.connect(off.destination);

    const hasSolo = seq.tracks.some((t) => t.solo);

    for (let s = 0; s < totalSteps; s++) {
      const stepIdx = s % 16;
      const swingShift = stepIdx % 2 === 1 ? seq.swing * stepDur : 0;
      const t = 0.04 + s * stepDur + swingShift;

      seq.tracks.forEach((track) => {
        if (hasSolo ? !track.solo : track.muted) return;
        const step = track.steps[stepIdx];
        if (!step || !step.active) return;

        const trackBus = off.createGain();
        trackBus.gain.value = track.volume;
        const panner = off.createStereoPanner();
        panner.pan.value = track.pan;
        trackBus.connect(panner);
        panner.connect(dry);
        panner.connect(wet);

        const jitter = (Math.random() - 0.5) * seq.humanize * 0.018;
        const vel = Math.max(0.12, Math.min(1, step.velocity + (Math.random() - 0.5) * seq.humanize * 0.16));
        const startAt = Math.max(0.01, t + jitter);

        if (track.kind === 'string') {
          const midi = degreeToMidi(seq.rootMidi, seq.scale, step.noteOffset, track.octave);
          triggerStringNote(off, trackBus, midiToHz(midi), vel, stringParams, startAt, stepDur * 6);
        } else if (track.kind === 'modal') {
          const midi = degreeToMidi(seq.rootMidi, seq.scale, step.noteOffset, track.octave);
          triggerModalNote(off, trackBus, midiToHz(midi), vel, modalParams, startAt);
        } else if (track.kind === 'vocal') {
          const midi = degreeToMidi(seq.rootMidi, seq.scale, step.noteOffset, track.octave);
          const ph = VOCAL_PHONEMES[step.phonemeIdx ?? 3] ?? VOCAL_PHONEMES[3];
          triggerVocalNote(
            off,
            trackBus,
            { ...vocalParams, f1: ph.f1, f2: ph.f2, f3: ph.f3, f4: ph.f4, pitchHz: midiToHz(midi) },
            startAt,
            stepDur * 4.5,
            vel,
            'none'
          );
        } else {
          triggerDrumVoice(off, trackBus, track.kind, vel, drumParams, startAt);
        }
      });
    }

    const rendered = await off.startRendering();
    return encodeWav(rendered);
  }
}

export const audioEngine = new PhysicsAudioEngine();
