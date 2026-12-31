import type { ModalGeometry, ModalParams } from '../types';

export interface ModeSpec {
  ratio: number;
  amp: number;
  decayScale: number;
  m?: number; // Chladni nodal index X
  n?: number; // Chladni nodal index Y
}

/**
 * Physical eigenfrequency ratios derived from:
 * - Euler-Bernoulli free-free bar (marimba / vibraphone)
 * - Kirchhoff-Love 2D rectangular plate
 * - Bronze church/tubular bell partial series
 * - Circular drum membrane (Bessel J_m zeros)
 * - Glass harmonica (nearly harmonic with subtle split modes)
 * - Javanese gamelan bronze slab (paired beating modes)
 */
export const MODAL_GEOMETRIES: Record<
  ModalGeometry,
  { label: string; subtitle: string; modes: ModeSpec[] }
> = {
  bar: {
    label: 'Wooden Bar',
    subtitle: 'Euler-Bernoulli free-free beam (Marimba / Xylophone)',
    modes: [
      { ratio: 1.0, amp: 1.0, decayScale: 1.0, m: 1, n: 2 },
      { ratio: 2.756, amp: 0.45, decayScale: 0.55, m: 2, n: 1 },
      { ratio: 3.98, amp: 0.55, decayScale: 0.48, m: 2, n: 3 },
      { ratio: 5.404, amp: 0.25, decayScale: 0.28, m: 3, n: 2 },
      { ratio: 8.933, amp: 0.14, decayScale: 0.16, m: 4, n: 1 },
      { ratio: 10.12, amp: 0.08, decayScale: 0.12, m: 4, n: 3 },
      { ratio: 13.34, amp: 0.05, decayScale: 0.09, m: 5, n: 2 },
      { ratio: 18.64, amp: 0.03, decayScale: 0.07, m: 5, n: 4 },
    ],
  },
  plate: {
    label: 'Metal Plate',
    subtitle: 'Kirchhoff-Love 2D Chladni resonant plate',
    modes: [
      { ratio: 1.0, amp: 0.85, decayScale: 1.0, m: 1, n: 2 },
      { ratio: 1.59, amp: 0.72, decayScale: 0.85, m: 2, n: 1 },
      { ratio: 2.13, amp: 0.65, decayScale: 0.78, m: 2, n: 3 },
      { ratio: 2.86, amp: 0.48, decayScale: 0.62, m: 3, n: 2 },
      { ratio: 3.41, amp: 0.42, decayScale: 0.54, m: 1, n: 4 },
      { ratio: 4.18, amp: 0.34, decayScale: 0.44, m: 3, n: 4 },
      { ratio: 5.12, amp: 0.28, decayScale: 0.35, m: 4, n: 2 },
      { ratio: 6.24, amp: 0.22, decayScale: 0.26, m: 4, n: 5 },
      { ratio: 7.45, amp: 0.16, decayScale: 0.2, m: 5, n: 3 },
      { ratio: 8.81, amp: 0.11, decayScale: 0.16, m: 6, n: 2 },
    ],
  },
  bell: {
    label: 'Bronze Bell',
    subtitle: 'Minor-third hum, prime, tierce, quint & nominal partials',
    modes: [
      { ratio: 0.5, amp: 0.75, decayScale: 1.35, m: 1, n: 2 }, // Hum
      { ratio: 1.0, amp: 1.0, decayScale: 1.0, m: 2, n: 1 }, // Prime
      { ratio: 1.183, amp: 0.82, decayScale: 0.88, m: 2, n: 3 }, // Tierce (minor 3rd)
      { ratio: 1.506, amp: 0.52, decayScale: 0.72, m: 3, n: 1 }, // Quint
      { ratio: 2.0, amp: 0.7, decayScale: 0.6, m: 3, n: 2 }, // Nominal
      { ratio: 2.514, amp: 0.38, decayScale: 0.44, m: 4, n: 1 }, // Deciem
      { ratio: 2.999, amp: 0.32, decayScale: 0.35, m: 4, n: 3 },
      { ratio: 4.166, amp: 0.2, decayScale: 0.24, m: 5, n: 2 },
      { ratio: 5.433, amp: 0.12, decayScale: 0.18, m: 5, n: 4 },
      { ratio: 6.796, amp: 0.08, decayScale: 0.13, m: 6, n: 3 },
    ],
  },
  membrane: {
    label: 'Membrane',
    subtitle: 'Circular drumhead Bessel function zeros',
    modes: [
      { ratio: 1.0, amp: 1.0, decayScale: 1.0, m: 1, n: 1 },
      { ratio: 1.594, amp: 0.65, decayScale: 0.74, m: 1, n: 2 },
      { ratio: 2.136, amp: 0.5, decayScale: 0.58, m: 2, n: 1 },
      { ratio: 2.296, amp: 0.44, decayScale: 0.52, m: 2, n: 2 },
      { ratio: 2.653, amp: 0.36, decayScale: 0.42, m: 1, n: 3 },
      { ratio: 2.918, amp: 0.3, decayScale: 0.36, m: 3, n: 1 },
      { ratio: 3.156, amp: 0.24, decayScale: 0.29, m: 3, n: 2 },
      { ratio: 3.501, amp: 0.18, decayScale: 0.23, m: 2, n: 3 },
    ],
  },
  glass: {
    label: 'Glass Bowl',
    subtitle: 'Singing crystal wine glass with split modes',
    modes: [
      { ratio: 1.0, amp: 1.0, decayScale: 1.25, m: 1, n: 2 },
      { ratio: 1.004, amp: 0.62, decayScale: 1.2, m: 2, n: 1 },
      { ratio: 2.32, amp: 0.48, decayScale: 0.85, m: 2, n: 3 },
      { ratio: 2.33, amp: 0.28, decayScale: 0.82, m: 3, n: 2 },
      { ratio: 4.11, amp: 0.24, decayScale: 0.52, m: 3, n: 4 },
      { ratio: 6.22, amp: 0.12, decayScale: 0.32, m: 4, n: 5 },
      { ratio: 8.65, amp: 0.06, decayScale: 0.2, m: 5, n: 4 },
    ],
  },
  gamelan: {
    label: 'Gamelan Slab',
    subtitle: 'Paired ombak beating bronze metallophone',
    modes: [
      { ratio: 1.0, amp: 0.95, decayScale: 1.15, m: 1, n: 2 },
      { ratio: 1.012, amp: 0.82, decayScale: 1.12, m: 2, n: 1 }, // Characteristic ombak beat
      { ratio: 2.71, amp: 0.55, decayScale: 0.65, m: 2, n: 3 },
      { ratio: 2.735, amp: 0.42, decayScale: 0.62, m: 3, n: 2 },
      { ratio: 5.19, amp: 0.26, decayScale: 0.36, m: 3, n: 4 },
      { ratio: 5.24, amp: 0.2, decayScale: 0.34, m: 4, n: 3 },
      { ratio: 8.42, amp: 0.12, decayScale: 0.2, m: 4, n: 5 },
    ],
  },
};

/**
 * Evaluates spatial Chladni plate coupling gain at strike coordinates (x, y) in [0, 1].
 * Striking near a nodal line suppresses that mode; striking an antinode excites it maximally.
 */
export function computeChladniGain(x: number, y: number, m: number, n: number): number {
  const val =
    Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y) -
    Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y);
  return Math.min(1, Math.max(0.08, Math.abs(val) * 0.72));
}

export function triggerModalNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  freq: number,
  velocity: number,
  params: ModalParams,
  startTime: number
): void {
  const geom = MODAL_GEOMETRIES[params.geometry];
  const count = Math.max(3, Math.min(geom.modes.length, Math.round(params.modesCount)));
  const safeFreq = Math.max(55, Math.min(3200, freq));

  // Build modal oscillators into a pre-sum node, then normalize once
  const preSum = ctx.createGain();
  preSum.gain.value = 1;
  const master = ctx.createGain();
  master.gain.value = 0.0001;
  preSum.connect(master);
  master.connect(destination);

  const maxNyquist = ctx.sampleRate * 0.46;

  // Mallet impact transient (short shaped noise burst)
  const impactLen = Math.floor(ctx.sampleRate * (0.006 + (1 - params.malletHardness) * 0.018));
  const impactBuf = ctx.createBuffer(1, impactLen, ctx.sampleRate);
  const impData = impactBuf.getChannelData(0);
  for (let i = 0; i < impactLen; i++) {
    const env = Math.sin((Math.PI * i) / impactLen);
    impData[i] = (Math.random() * 2 - 1) * env;
  }
  const impSrc = ctx.createBufferSource();
  impSrc.buffer = impactBuf;
  const impFilter = ctx.createBiquadFilter();
  impFilter.type = 'bandpass';
  impFilter.frequency.value = 380 + params.malletHardness * 5200;
  impFilter.Q.value = 1.6;
  const impGain = ctx.createGain();
  impGain.gain.setValueAtTime(velocity * (0.08 + params.malletHardness * 0.24), startTime);
  impSrc.connect(impFilter);
  impFilter.connect(impGain);
  impGain.connect(preSum);
  impSrc.start(startTime);

  // Sum excited modal resonators
  let totalAmp = 0;
  const activeModes = geom.modes.slice(0, count);
  for (let i = 0; i < activeModes.length; i++) {
    const mode = activeModes[i];
    const detuneSpread = 1 + (params.detune * 0.025) * ((i % 2 === 0 ? 1 : -1) * (i * 0.35));
    const modeFreq = safeFreq * mode.ratio * detuneSpread;
    if (modeFreq >= maxNyquist || modeFreq < 30) continue;

    // Spatial mode coupling from strike position
    const spatial = computeChladniGain(params.strikeX, params.strikeY, mode.m ?? i + 1, mode.n ?? i + 2);
    // Mallet hardness acts like a spectral tilt favoring higher modes
    const hardnessWeight = Math.pow(mode.ratio, (params.malletHardness - 0.5) * 0.9);
    const amp = mode.amp * spatial * Math.max(0.05, Math.min(2.2, hardnessWeight));
    totalAmp += amp;

    // Higher modes damp faster according to viscoelastic loss
    const dampFactor = 1 + params.damping * Math.pow(Math.max(0.5, mode.ratio), 0.72) * 0.9;
    const modeDecay = Math.max(0.07, (params.decay * mode.decayScale) / dampFactor);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(modeFreq, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(amp, startTime + 0.002 + (1 - params.malletHardness) * 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + modeDecay);

    osc.connect(env);
    env.connect(preSum);
    osc.start(startTime);
    osc.stop(startTime + modeDecay + 0.03);
  }

  const peakGain = totalAmp > 0.001
    ? (velocity * 0.65) / Math.max(1.2, Math.sqrt(totalAmp * 1.4))
    : velocity * 0.42;
  master.gain.setValueAtTime(0.0001, startTime);
  master.gain.linearRampToValueAtTime(peakGain, startTime + 0.003);
}
