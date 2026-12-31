import type { ReverbSpace } from './types';

function seededNoise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

/**
 * Generates a physically plausible stereo room impulse response using
 * early image-source reflections plus a frequency-damped diffused tail.
 */
export function createImpulseResponse(
  ctx: BaseAudioContext,
  space: ReverbSpace
): AudioBuffer {
  const sr = ctx.sampleRate;
  const cfg = {
    room: { duration: 0.75, decay: 3.8, earlyCount: 10, preDelay: 0.008, hfDamp: 0.35, gain: 0.55 },
    hall: { duration: 2.1, decay: 2.8, earlyCount: 16, preDelay: 0.018, hfDamp: 0.52, gain: 0.65 },
    cathedral: { duration: 3.8, decay: 2.2, earlyCount: 22, preDelay: 0.032, hfDamp: 0.64, gain: 0.7 },
    plate: { duration: 1.65, decay: 3.1, earlyCount: 26, preDelay: 0.004, hfDamp: 0.25, gain: 0.62 },
  }[space];

  const length = Math.max(1, Math.floor(sr * cfg.duration));
  const buffer = ctx.createBuffer(2, length, sr);

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    const rand = seededNoise(space.charCodeAt(0) * 9973 + ch * 4129 + 1337);

    // Early specular reflections (image-source approximation)
    const preDelaySamples = Math.floor(cfg.preDelay * sr);
    for (let r = 0; r < cfg.earlyCount; r++) {
      const tSec = cfg.preDelay + 0.007 * (r + 1) * (1 + Math.abs(rand()) * 0.45);
      const idx = Math.floor(tSec * sr);
      if (idx >= 0 && idx < length) {
        const amp = (0.42 / Math.sqrt(r + 1)) * (rand() > 0 ? 1 : -1) * (0.75 + 0.25 * Math.abs(rand()));
        out[idx] += amp;
        if (idx + 1 < length) out[idx + 1] += amp * 0.35;
      }
    }

    // Diffused tail with progressive one-pole air absorption damping
    let lp = 0;
    const attackSamples = Math.floor(sr * 0.018);
    for (let i = preDelaySamples; i < length; i++) {
      const t = (i - preDelaySamples) / Math.max(1, length - preDelaySamples);
      const fadeIn = i - preDelaySamples < attackSamples ? (i - preDelaySamples) / attackSamples : 1;
      const env = Math.pow(1 - t, cfg.decay) * fadeIn;
      const raw = rand() * env;
      // Air absorbs high frequencies over time
      const dampCoeff = Math.min(0.92, cfg.hfDamp * (0.35 + t * 0.65));
      lp = lp + (1 - dampCoeff) * (raw - lp);
      out[i] += lp * cfg.gain;
    }

    // Slight normalization to prevent clipping across spaces
    let peak = 0;
    for (let i = 0; i < length; i++) {
      const v = Math.abs(out[i]);
      if (v > peak) peak = v;
    }
    const norm = peak > 0.001 ? 0.65 / peak : 1;
    for (let i = 0; i < length; i++) out[i] *= norm;
  }

  return buffer;
}
