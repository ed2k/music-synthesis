import type { StringParams } from '../types';

/**
 * Extended Karplus-Strong digital waveguide plucked string.
 * Includes:
 * - Fractional delay length tuning (linear interpolation)
 * - Pluck-position comb filter (models node cancellation at 1/p harmonics)
 * - One-pole string damping filter in the feedback loop
 * - First-order allpass dispersion filter for wire/steel stiffness inharmonicity
 * - Coupled wooden body cavity resonance via biquad filter bank
 */
export function triggerStringNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  freq: number,
  velocity: number,
  params: StringParams,
  startTime: number,
  durationHint?: number
): void {
  const sr = ctx.sampleRate;
  const safeFreq = Math.max(40, Math.min(2400, freq));
  const totalSec = Math.max(0.35, Math.min(params.decay * 1.45, durationHint ?? params.decay * 1.35));
  const numSamples = Math.floor(totalSec * sr);
  const buffer = ctx.createBuffer(1, numSamples, sr);
  const out = buffer.getChannelData(0);

  // Material shaping coefficients
  const matProfile = {
    nylon: { brightnessMult: 0.72, dampAdd: 0.14, dispMult: 0.25, noiseMix: 0.55 },
    steel: { brightnessMult: 1.0, dampAdd: 0.0, dispMult: 1.0, noiseMix: 0.85 },
    gut: { brightnessMult: 0.58, dampAdd: 0.22, dispMult: 0.15, noiseMix: 0.45 },
    wire: { brightnessMult: 1.15, dampAdd: -0.05, dispMult: 1.35, noiseMix: 0.92 },
  }[params.material];

  // Exact delay line length with allpass phase compensation estimate
  const dispCoeff = Math.min(0.62, params.inharmonicity * 0.48 * matProfile.dispMult);
  const periodSamples = sr / safeFreq;
  const delayLen = Math.max(4, Math.floor(periodSamples + 2));
  const exactDelay = Math.max(2.5, periodSamples - (0.5 + dispCoeff * 0.35));
  const delayLine = new Float32Array(delayLen);

  // Fill excitation buffer: triangular displacement + filtered plectrum noise
  const p = Math.max(0.05, Math.min(0.5, params.pluckPosition));
  const burstLen = Math.max(2, Math.floor(exactDelay));
  let excLp = 0;
  const excBright = Math.max(0.08, Math.min(0.98, params.brightness * matProfile.brightnessMult * (0.45 + 0.55 * velocity)));

  for (let i = 0; i < burstLen; i++) {
    const pos = i / burstLen;
    // Triangular plucked string initial shape
    const tri = pos < p ? pos / p : (1 - pos) / (1 - p);
    const triCentered = tri * 2 - 1;
    // Filtered plectrum noise
    const white = Math.random() * 2 - 1;
    excLp = excLp + excBright * (white - excLp);
    const raw = triCentered * (1 - matProfile.noiseMix * 0.6) + excLp * matProfile.noiseMix;
    delayLine[i] = raw * 0.85;
  }

  // Apply pluck-position comb filter (models node cancellation)
  const combOffset = Math.max(1, Math.floor(burstLen * p));
  for (let i = burstLen - 1; i >= combOffset; i--) {
    delayLine[i] -= delayLine[i - combOffset] * 0.68;
  }

  // Compute loop feedback gain from desired RT60 decay time
  const loopsPerSec = safeFreq;
  const targetDbPerLoop = -60 / Math.max(1, params.decay * loopsPerSec);
  const loopGain = Math.min(0.9985, Math.max(0.88, Math.pow(10, targetDbPerLoop / 20)));

  // Damping coefficient (0 = bright open, 0.85 = heavy wool mute)
  const damp = Math.max(0.05, Math.min(0.86, params.damping * 0.72 + matProfile.dampAdd));

  // Allpass state for string stiffness dispersion
  let apInPrev = 0;
  let apOutPrev = 0;
  let writeIdx = 0;
  let prevFiltered = 0;
  let dcX = 0;
  let dcY = 0;

  for (let i = 0; i < numSamples; i++) {
    // Fractional read index
    let readPos = writeIdx - exactDelay;
    while (readPos < 0) readPos += delayLen;
    const idx0 = Math.floor(readPos) % delayLen;
    const idx1 = (idx0 + 1) % delayLen;
    const frac = readPos - Math.floor(readPos);
    const delayed = delayLine[idx0] * (1 - frac) + delayLine[idx1] * frac;

    // One-pole low-pass string damping filter (weighted average)
    const damped = delayed * (1 - damp * 0.5) + prevFiltered * (damp * 0.5);
    prevFiltered = damped;

    // First-order dispersion allpass filter for realistic overtone stretch
    let nextSample = damped * loopGain;
    if (dispCoeff > 0.005) {
      const apOut = dispCoeff * nextSample + apInPrev - dispCoeff * apOutPrev;
      apInPrev = nextSample;
      apOutPrev = apOut;
      nextSample = apOut;
    }

    // DC blocker to prevent low-frequency offset buildup
    const dcOut = nextSample - dcX + 0.995 * dcY;
    dcX = nextSample;
    dcY = dcOut;

    delayLine[writeIdx] = dcOut;
    writeIdx = (writeIdx + 1) % delayLen;

    // Smooth tail fade in final 6%
    const tailFade = i > numSamples * 0.94 ? (numSamples - i) / (numSamples * 0.06) : 1;
    out[i] = Math.max(-1, Math.min(1, dcOut * tailFade));
  }

  // Build playback graph with coupled acoustic body resonances
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(velocity * 0.62, startTime + 0.004);
  gain.gain.setValueAtTime(velocity * 0.62, startTime + Math.max(0.02, totalSec - 0.06));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + totalSec);

  // Subtle body cavity modes (Helmholtz air + top plate dipole)
  if (params.bodyResonance > 0.02) {
    const bodyMix = params.bodyResonance;
    const airBody = ctx.createBiquadFilter();
    airBody.type = 'peaking';
    airBody.frequency.value = 108;
    airBody.Q.value = 2.6;
    airBody.gain.value = 5.5 * bodyMix;

    const plateBody = ctx.createBiquadFilter();
    plateBody.type = 'peaking';
    plateBody.frequency.value = 248;
    plateBody.Q.value = 2.1;
    plateBody.gain.value = 4.2 * bodyMix;

    const bridgeWarmth = ctx.createBiquadFilter();
    bridgeWarmth.type = 'peaking';
    bridgeWarmth.frequency.value = 820;
    bridgeWarmth.Q.value = 1.4;
    bridgeWarmth.gain.value = 2.5 * bodyMix;

    src.connect(airBody);
    airBody.connect(plateBody);
    plateBody.connect(bridgeWarmth);
    bridgeWarmth.connect(gain);
  } else {
    src.connect(gain);
  }

  if (typeof ctx.createStereoPanner === 'function' && params.stereoSpread > 0.01) {
    const pan = ctx.createStereoPanner();
    // Map pitch slightly across stereo field like a harp/guitar soundboard
    const panVal = Math.max(-0.85, Math.min(0.85, ((Math.log2(safeFreq / 261.63)) / 2.5) * params.stereoSpread));
    pan.pan.value = panVal;
    gain.connect(pan);
    pan.connect(destination);
  } else {
    gain.connect(destination);
  }

  src.start(startTime);
  src.stop(startTime + totalSec + 0.02);
}
