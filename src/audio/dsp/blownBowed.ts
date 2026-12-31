import type { BlownParams } from '../types';

/**
 * Physical air-column (Flute / Clarinet / Brass) and Stick-Slip Bowed String synthesizer.
 * Computes waveforms directly into an AudioBuffer with:
 * - Nonlinear reed / jet reflection or Helmholtz stick-slip bow friction
 * - Breath/rosin turbulence noise coupling
 * - Pitch-coupled vibrato LFO
 * - Resonant tube/body formant filtering
 */
export function triggerBlownNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  freq: number,
  velocity: number,
  params: BlownParams,
  startTime: number,
  holdDuration = 0.7
): void {
  const sr = ctx.sampleRate;
  const safeFreq = Math.max(55, Math.min(2000, freq));
  const totalSec = Math.max(0.25, holdDuration + params.release + 0.08);
  const numSamples = Math.floor(totalSec * sr);
  const buffer = ctx.createBuffer(1, numSamples, sr);
  const out = buffer.getChannelData(0);

  const atkSamples = Math.max(12, Math.floor(params.attack * sr));
  const relStart = Math.floor(Math.max(0.05, holdDuration) * sr);
  const relSamples = Math.max(24, Math.floor(params.release * sr));

  let phase = 0;
  let lp1 = 0;
  let lp2 = 0;
  let bpNoise = 0;
  const bowPos = Math.max(0.06, Math.min(0.45, params.position * 0.5));

  for (let i = 0; i < numSamples; i++) {
    const t = i / sr;

    // Smooth breath / bow pressure envelope
    let env = 1;
    if (i < atkSamples) {
      env = Math.sin((i / atkSamples) * Math.PI * 0.5);
    } else if (i > relStart) {
      const rt = (i - relStart) / relSamples;
      env = Math.max(0, Math.pow(1 - Math.min(1, rt), 1.8));
    }

    // Delayed vibrato swell
    const vibFade = Math.min(1, Math.max(0, (t - 0.12) / 0.35));
    const vib = Math.sin(2 * Math.PI * params.vibratoRate * t) * params.vibratoDepth * 0.022 * vibFade;
    // Subtle overblow / lip tension drift during attack
    const pitchAtk = i < atkSamples ? (1 - env) * (params.model === 'brass' ? -0.02 : 0.008) : 0;
    const instFreq = safeFreq * (1 + vib + pitchAtk);
    phase += instFreq / sr;
    if (phase >= 1) phase -= 1;

    // Breath / rosin turbulence noise
    const white = Math.random() * 2 - 1;
    bpNoise = bpNoise + 0.18 * (white - bpNoise);
    const noiseAmt = params.breathNoise * (0.14 + 0.25 * (1 - env * 0.5));

    let sample = 0;

    if (params.model === 'flute') {
      // Air jet edge-tone excitation: soft sine + 2nd harmonic + breath chiff
      const chiff = i < atkSamples * 1.4 ? (1 - i / (atkSamples * 1.4)) * white * 0.48 : 0;
      const fundamental = Math.sin(2 * Math.PI * phase);
      const second = Math.sin(4 * Math.PI * phase) * (0.12 + params.pressure * 0.28);
      const third = Math.sin(6 * Math.PI * phase) * params.brightness * 0.1;
      const jet = Math.tanh((fundamental + second + third + bpNoise * noiseAmt * 1.9 + chiff) * (1.1 + params.pressure * 0.8));
      sample = jet * 0.65;
    } else if (params.model === 'clarinet') {
      // Cylindrical closed-pipe reed: strong odd harmonics via asymmetric tanh reflection
      const reedDrive = Math.sin(2 * Math.PI * phase) * (1.5 + params.pressure * 2.4);
      const asym = Math.tanh(reedDrive + 0.08 * (params.position - 0.5)) - Math.tanh(0.08 * (params.position - 0.5));
      const oddCore = asym + Math.sin(6 * Math.PI * phase) * 0.14 * params.brightness;
      sample = (oddCore + bpNoise * noiseAmt * 0.7) * 0.52;
    } else if (params.model === 'brass') {
      // Cup-mouthpiece lip valve: sharper sawtooth-like wave opening with pressure
      const p = phase;
      const lipDrive = Math.pow(Math.max(0, 1 - Math.abs(p * 2 - 1)), 0.75 + (1 - params.pressure) * 1.4) * 2 - 1;
      const rich = Math.tanh((lipDrive * 1.6 + Math.sin(2 * Math.PI * p) * 0.7) * (1.0 + env * params.pressure * 2.2));
      sample = (rich + bpNoise * noiseAmt * 0.4) * 0.55;
    } else {
      // Stick-slip Helmholtz bowed string: position-filtered asymmetric sawtooth + rosin grit
      const saw = phase < bowPos ? phase / bowPos : (1 - phase) / (1 - bowPos);
      const helmholtz = (saw * 2 - 1);
      // Stick-slip rosin micro-modulation
      const slipNoise = bpNoise * (0.12 + params.breathNoise * 0.35);
      const bowed = Math.tanh((helmholtz * (0.9 + params.pressure * 0.9) + slipNoise) * 1.25);
      sample = bowed * 0.55;
    }

    // Gentle acoustic cutoff tracking brightness & envelope
    const cutoffCoeff = Math.max(0.06, Math.min(0.88, 0.12 + params.brightness * 0.45 + env * params.pressure * 0.32));
    lp1 += cutoffCoeff * (sample - lp1);
    lp2 += cutoffCoeff * 0.85 * (lp1 - lp2);
    out[i] = lp2 * env * velocity * 0.75;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  // Instrument body/bore formant shaping
  const body = ctx.createBiquadFilter();
  body.type = 'peaking';
  if (params.model === 'bowed') {
    body.frequency.value = 460;
    body.Q.value = 2.0;
    body.gain.value = 6.5;
  } else if (params.model === 'brass') {
    body.frequency.value = 620 + params.brightness * 1100;
    body.Q.value = 1.6;
    body.gain.value = 4.5;
  } else if (params.model === 'clarinet') {
    body.frequency.value = 1480;
    body.Q.value = 2.2;
    body.gain.value = 5.0;
  } else {
    body.frequency.value = 1120;
    body.Q.value = 1.2;
    body.gain.value = 3.0;
  }

  src.connect(body);
  body.connect(destination);
  src.start(startTime);
  src.stop(startTime + totalSec + 0.02);
}
