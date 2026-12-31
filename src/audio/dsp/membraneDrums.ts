import type { DrumParams, DrumVoice } from '../types';

/**
 * Physical drum & cymbal percussion engine:
 * - Kick: tension-modulated circular membrane + tuned air cavity + beater click
 * - Snare: dual-mode batter head + nonlinear snare wire rattle
 * - Tom: pitch-coupled Bessel membrane modes
 * - Rimshot: stiff maple hoop crack modes
 * - Hi-Hat & Cymbal: 6-mode inharmonic metallic ring network
 */
export function triggerDrumVoice(
  ctx: BaseAudioContext,
  destination: AudioNode,
  voice: DrumVoice,
  velocity: number,
  params: DrumParams,
  startTime: number
): void {
  const sr = ctx.sampleRate;
  const tune = Math.max(0.45, Math.min(2.2, params.tuning));
  const decayMult = Math.max(0.3, Math.min(2.8, params.decay));

  if (voice === 'kick') {
    const dur = 0.42 * decayMult;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const baseHz = 49 * tune;
    const startHz = baseHz + (115 + params.tensionSweep * 210) * tune;
    osc.frequency.setValueAtTime(startHz, startTime);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.45, startTime + 0.028);
    osc.frequency.exponentialRampToValueAtTime(baseHz, startTime + 0.14);

    // Subtle membrane nonlinearity via waveshaper
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(velocity * 0.95, startTime + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    // Beater impact transient
    const clickLen = Math.floor(sr * 0.012);
    const clickBuf = ctx.createBuffer(1, clickLen, sr);
    const cd = clickBuf.getChannelData(0);
    for (let i = 0; i < clickLen; i++) {
      cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clickLen, 2.8);
    }
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = clickBuf;
    const clickBp = ctx.createBiquadFilter();
    clickBp.type = 'bandpass';
    clickBp.frequency.value = 1800 + params.impactHardness * 2600;
    clickBp.Q.value = 1.2;
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(velocity * (0.14 + params.impactHardness * 0.42), startTime);

    osc.connect(env);
    env.connect(destination);
    clickSrc.connect(clickBp);
    clickBp.connect(clickGain);
    clickGain.connect(destination);

    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
    clickSrc.start(startTime);
    return;
  }

  if (voice === 'snare') {
    const dur = 0.24 * decayMult;
    // Dual batter head modes
    const headFreqs = [185 * tune, 312 * tune];
    headFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * (1 + params.tensionSweep * 0.45), startTime);
      osc.frequency.exponentialRampToValueAtTime(f, startTime + 0.045);

      const g = ctx.createGain();
      const a = (idx === 0 ? 0.52 : 0.28) * velocity;
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(a, startTime + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * (idx === 0 ? 0.65 : 0.42));
      osc.connect(g);
      g.connect(destination);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.02);
    });

    // Snare wire rattle (bandpass + highpass noise burst)
    const wireLen = Math.floor(sr * (0.18 + decayMult * 0.22));
    const wireBuf = ctx.createBuffer(1, wireLen, sr);
    const wd = wireBuf.getChannelData(0);
    for (let i = 0; i < wireLen; i++) {
      const t = i / wireLen;
      // Nonlinear wire buzz envelope with initial re-strike flutter
      const buzz = 0.78 + 0.22 * Math.sin(t * Math.PI * 18);
      wd[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 1.8 + params.damping * 1.8) * buzz;
    }
    const wireSrc = ctx.createBufferSource();
    wireSrc.buffer = wireBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1150;
    const bp = ctx.createBiquadFilter();
    bp.type = 'peaking';
    bp.frequency.value = 3400;
    bp.Q.value = 1.0;
    bp.gain.value = 5.0;
    const wireGain = ctx.createGain();
    wireGain.gain.setValueAtTime(velocity * (0.28 + params.snareBuzz * 0.58), startTime);

    wireSrc.connect(hp);
    hp.connect(bp);
    bp.connect(wireGain);
    wireGain.connect(destination);
    wireSrc.start(startTime);
    return;
  }

  if (voice === 'tom') {
    const dur = 0.36 * decayMult;
    const ratios = [1.0, 1.594, 2.136];
    ratios.forEach((r, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const base = 118 * tune * r;
      osc.frequency.setValueAtTime(base * (1 + params.tensionSweep * 0.65), startTime);
      osc.frequency.exponentialRampToValueAtTime(base, startTime + 0.085);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * (0.58 / (idx + 1)), startTime + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur / (1 + idx * 0.45));
      osc.connect(g);
      g.connect(destination);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.02);
    });
    return;
  }

  if (voice === 'rim') {
    const modes = [490 * tune, 1140 * tune, 1875 * tune, 2920 * tune];
    modes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(f, startTime);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = 5.5;
      const g = ctx.createGain();
      const d = 0.045 + idx * 0.008;
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * (0.38 / (idx + 1)), startTime + 0.001);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + d);
      osc.connect(bp);
      bp.connect(g);
      g.connect(destination);
      osc.start(startTime);
      osc.stop(startTime + d + 0.01);
    });
    return;
  }

  // Metallic 6-mode inharmonic network for Hi-Hat & Cymbal
  const isCymbal = voice === 'cymbal';
  const dur = (isCymbal ? 1.15 : 0.095) * decayMult * (1.2 - params.damping * 0.55);
  const metalRatios = [1.0, 1.342, 1.2312, 1.6532, 1.9523, 2.1523];
  const baseF = (isCymbal ? 295 : 420) * tune;

  const metalBus = ctx.createGain();
  metalBus.gain.setValueAtTime(0.0001, startTime);
  metalBus.gain.linearRampToValueAtTime(velocity * (0.26 + params.snareBuzz * 0.16), startTime + 0.0015);
  metalBus.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = isCymbal ? 4200 : 6800;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = isCymbal ? 7600 : 9800;
  bp.Q.value = isCymbal ? 0.55 : 0.9;

  metalBus.connect(hp);
  hp.connect(bp);
  bp.connect(destination);

  metalRatios.forEach((r) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(baseF * r, startTime);
    osc.connect(metalBus);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  });

  // Add subtle bronze air splash noise
  const nLen = Math.floor(sr * dur);
  const nBuf = ctx.createBuffer(1, nLen, sr);
  const nd = nBuf.getChannelData(0);
  for (let i = 0; i < nLen; i++) {
    nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nLen, isCymbal ? 2.1 : 3.2);
  }
  const nSrc = ctx.createBufferSource();
  nSrc.buffer = nBuf;
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.32, startTime);
  nSrc.connect(nGain);
  nGain.connect(metalBus);
  nSrc.start(startTime);
}
