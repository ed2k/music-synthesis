import type { VocalParams, VocalPhoneme } from '../types';

/**
 * Standard adult acoustic vowel formant table (F1–F4 & bandwidths in Hz)
 * derived from Peterson & Barney (1952) / Fant (1960) source-filter measurements.
 */
export const VOCAL_PHONEMES: VocalPhoneme[] = [
  { id: 'i', symbol: 'i', label: 'ee (beet)', f1: 280, f2: 2290, f3: 3010, f4: 3500, b1: 55, b2: 95, b3: 150, jaw: 0.14, tongueX: 0.88, tongueY: 0.9, lips: 0.12, nasality: 0.05 },
  { id: 'e', symbol: 'e', label: 'eh (bet)', f1: 530, f2: 1840, f3: 2480, f4: 3420, b1: 65, b2: 95, b3: 145, jaw: 0.44, tongueX: 0.72, tongueY: 0.6, lips: 0.2, nasality: 0.05 },
  { id: 'ae', symbol: 'æ', label: 'ae (bat)', f1: 720, f2: 1680, f3: 2410, f4: 3350, b1: 78, b2: 105, b3: 150, jaw: 0.72, tongueX: 0.64, tongueY: 0.28, lips: 0.18, nasality: 0.08 },
  { id: 'a', symbol: 'a', label: 'ah (father)', f1: 740, f2: 1090, f3: 2440, f4: 3300, b1: 82, b2: 92, b3: 140, jaw: 0.88, tongueX: 0.28, tongueY: 0.16, lips: 0.25, nasality: 0.04 },
  { id: 'o', symbol: 'o', label: 'oh (boat)', f1: 500, f2: 880, f3: 2410, f4: 3260, b1: 65, b2: 80, b3: 135, jaw: 0.48, tongueX: 0.18, tongueY: 0.56, lips: 0.78, nasality: 0.05 },
  { id: 'u', symbol: 'u', label: 'oo (boot)', f1: 310, f2: 860, f3: 2250, f4: 3220, b1: 52, b2: 75, b3: 130, jaw: 0.2, tongueX: 0.14, tongueY: 0.86, lips: 0.94, nasality: 0.05 },
  { id: 'schwa', symbol: 'ə', label: 'uh (sofa)', f1: 500, f2: 1480, f3: 2480, f4: 3400, b1: 68, b2: 96, b3: 140, jaw: 0.45, tongueX: 0.48, tongueY: 0.52, lips: 0.42, nasality: 0.06 },
  { id: 'y', symbol: 'y', label: 'ü (lune)', f1: 295, f2: 1720, f3: 2150, f4: 3280, b1: 56, b2: 88, b3: 135, jaw: 0.18, tongueX: 0.76, tongueY: 0.86, lips: 0.9, nasality: 0.06 },
];

export function findPhoneme(id: string): VocalPhoneme {
  return VOCAL_PHONEMES.find((p) => p.id === id) ?? VOCAL_PHONEMES[3];
}

/**
 * Bilinearly maps normalized vowel quadrilateral coordinates (x: back->front, y: low->high)
 * to realistic F1, F2, F3 formant frequencies.
 */
export function vowelXYToFormants(x: number, y: number): { f1: number; f2: number; f3: number; jaw: number; lips: number } {
  const cx = Math.max(0, Math.min(1, x));
  const cy = Math.max(0, Math.min(1, y));
  // High vowels have low F1 (~280 Hz); low open vowels have high F1 (~780 Hz)
  const f1 = 780 - cy * 500;
  // Back vowels have low F2 (~760 Hz); front vowels have high F2 (~2350 Hz)
  const f2 = 760 + cx * (1050 + cy * 540);
  const f3 = 2250 + cx * 720 - (1 - cy) * 140;
  const jaw = Math.max(0.1, Math.min(0.95, 0.92 - cy * 0.76));
  const lips = Math.max(0.08, Math.min(0.95, (1 - cx) * (0.35 + cy * 0.6)));
  return { f1: Math.round(f1), f2: Math.round(f2), f3: Math.round(f3), jaw, lips };
}

/**
 * Synthesizes a Rosenberg glottal pulse train with natural open quotient (tension),
 * aspiration turbulence, optional vibrato, and routes it through a parallel 4-formant
 * vocal tract resonator bank + optional nasal pole.
 */
export function triggerVocalNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  params: VocalParams,
  startTime: number,
  duration = 0.85,
  velocity = 0.85,
  consonant: 'none' | 'p' | 't' | 'k' | 's' | 'm' | 'n' | 'f' = 'none'
): void {
  const sr = ctx.sampleRate;
  const consDur = consonant === 'none' ? 0 : consonant === 's' || consonant === 'f' ? 0.095 : consonant === 'm' || consonant === 'n' ? 0.075 : 0.04;
  const totalSec = Math.max(0.18, duration + consDur + 0.14);
  const numSamples = Math.floor(totalSec * sr);

  // Build glottal excitation source buffer using Rosenberg polynomial model
  const glottalBuf = ctx.createBuffer(1, numSamples, sr);
  const out = glottalBuf.getChannelData(0);

  const voices = params.choirSpread > 0.05 ? 3 : 1;
  const detunes = voices === 3 ? [-params.choirSpread * 0.011, 0, params.choirSpread * 0.012] : [0];
  const phases = new Float64Array(voices);
  for (let v = 0; v < voices; v++) phases[v] = v * 0.31;

  // Open quotient (Oq): lower = pressed/bright, higher = breathy/soft
  const oq = 0.68 - params.tension * 0.28; // 0.40..0.68
  const tp = oq * 0.68; // Glottal peak time
  const tn = oq; // Glottal closure time

  const atk = Math.min(0.06, duration * 0.25);
  const rel = Math.min(0.16, Math.max(0.06, duration * 0.28));
  let breathLp = 0;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sr;

    // Consonant onset burst / fricative before vowel
    let consSig = 0;
    if (consonant !== 'none' && t < consDur) {
      const ct = t / consDur;
      const white = Math.random() * 2 - 1;
      if (consonant === 's' || consonant === 'f') {
        consSig = white * Math.sin(ct * Math.PI) * (consonant === 's' ? 0.42 : 0.22);
      } else if (consonant === 'p' || consonant === 't' || consonant === 'k') {
        consSig = white * Math.pow(1 - ct, 3.0) * 0.65;
      } else {
        // Nasal hum onset
        consSig = Math.sin(2 * Math.PI * params.pitchHz * t) * 0.4;
      }
    }

    const vt = Math.max(0, t - consDur);
    let env = 0;
    if (t >= consDur * 0.65) {
      if (vt < atk) env = Math.sin((vt / Math.max(0.004, atk)) * Math.PI * 0.5);
      else if (vt < duration) env = 1;
      else env = Math.max(0, Math.pow(1 - (vt - duration) / rel, 1.5));
    }

    const vibFade = Math.min(1, Math.max(0, (vt - 0.1) / 0.3));
    const vib = Math.sin(2 * Math.PI * params.vibratoRate * vt) * params.vibratoDepth * 0.025 * vibFade;
    // Slight natural micro-jitter for organic human voice quality
    const jitter = (Math.random() * 2 - 1) * 0.0018;

    let glottalSum = 0;
    for (let v = 0; v < voices; v++) {
      const f = params.pitchHz * (1 + vib + jitter + detunes[v]);
      phases[v] += f / sr;
      if (phases[v] >= 1) phases[v] -= 1;
      const p = phases[v];

      // Rosenberg glottal pulse wave
      let g = 0;
      if (p < tp) {
        g = 0.5 * (1 - Math.cos((Math.PI * p) / tp));
      } else if (p < tn) {
        g = Math.cos((Math.PI * (p - tp)) / (2 * Math.max(0.01, tn - tp)));
      }
      // Differentiated glottal flow approximation gives rich -12dB/oct + lip radiation +6dB/oct
      glottalSum += g * 2 - 0.65;
    }

    const white = Math.random() * 2 - 1;
    breathLp += 0.24 * (white - breathLp);
    const aspiration = breathLp * params.breathiness * 0.42;

    out[i] = ((glottalSum / voices) * env * 0.55 + aspiration * env + consSig) * velocity;
  }

  const src = ctx.createBufferSource();
  src.buffer = glottalBuf;

  const tractScale = 1 / Math.max(0.7, Math.min(1.4, params.tractLength));
  const formants = [
    { f: params.f1 * tractScale, q: Math.max(4, (params.f1 * tractScale) / 72), gain: 1.0 },
    { f: params.f2 * tractScale, q: Math.max(6, (params.f2 * tractScale) / 96), gain: 0.72 },
    { f: params.f3 * tractScale, q: Math.max(8, (params.f3 * tractScale) / 138), gain: 0.38 },
    { f: params.f4 * tractScale, q: 12, gain: 0.22 },
  ];

  // Add subtle nasal pole when velum opens
  if (params.nasality > 0.05 || consonant === 'm' || consonant === 'n') {
    const nGain = consonant === 'm' || consonant === 'n' ? 0.55 : params.nasality * 0.55;
    formants.push({ f: 265 * tractScale, q: 5.5, gain: nGain });
  }

  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, startTime);
  bus.gain.linearRampToValueAtTime(1.15, startTime + 0.008);
  bus.gain.setValueAtTime(1.15, startTime + totalSec - 0.04);
  bus.gain.exponentialRampToValueAtTime(0.0001, startTime + totalSec);

  formants.forEach((fm) => {
    const safeF = Math.max(90, Math.min(ctx.sampleRate * 0.42, fm.f));
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(safeF, startTime);
    bp.Q.value = fm.q;
    const fg = ctx.createGain();
    fg.gain.value = fm.gain * 2.1;
    src.connect(bp);
    bp.connect(fg);
    fg.connect(bus);
  });

  // Pass consonant fricative energy around the resonant formants
  if (consonant === 's' || consonant === 'f' || consonant === 't' || consonant === 'p' || consonant === 'k') {
    const hp = ctx.createBiquadFilter();
    hp.type = consonant === 's' ? 'highpass' : 'bandpass';
    hp.frequency.value = consonant === 's' ? 4800 : consonant === 'f' ? 2800 : consonant === 'k' ? 1700 : consonant === 't' ? 3600 : 900;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.65, startTime);
    cg.gain.exponentialRampToValueAtTime(0.0001, startTime + consDur + 0.02);
    src.connect(hp);
    hp.connect(cg);
    cg.connect(bus);
  }

  bus.connect(destination);
  src.start(startTime);
  src.stop(startTime + totalSec + 0.03);
}
