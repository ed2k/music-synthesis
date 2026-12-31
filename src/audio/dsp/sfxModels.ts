import type { SfxKind, SfxModelDef } from '../types';

export const SFX_MODELS: SfxModelDef[] = [
  {
    id: 'bounce',
    name: 'Rigid Body Bounce',
    subtitle: 'Coefficient of restitution series',
    equation: 'Δtₙ = Δt₀ · eⁿ',
    description: 'Models a sphere repeatedly colliding with a rigid surface using gravitational acceleration, restitution loss, and modal body resonances.',
    durationSec: 2.6,
    params: [
      { key: 'restitution', label: 'Restitution (e)', min: 0.35, max: 0.9, step: 0.01, unit: '', defaultValue: 0.76 },
      { key: 'gravity', label: 'Drop Height', min: 0.3, max: 2.2, step: 0.05, unit: 'm', defaultValue: 1.15 },
      { key: 'radius', label: 'Body Size', min: 0.3, max: 2.0, step: 0.05, unit: 'x', defaultValue: 0.9 },
      { key: 'hardness', label: 'Surface Hardness', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.72 },
    ],
  },
  {
    id: 'glass',
    name: 'Glass Shatter',
    subtitle: 'Poisson-process shard cascade',
    equation: 'P(N=k) = λᵏe⁻λ / k!',
    description: 'Primary fracture impulse followed by dozens of randomly scheduled brittle glass shards modeled with stiff high-Q plate modes.',
    durationSec: 2.1,
    params: [
      { key: 'density', label: 'Shard Count', min: 15, max: 95, step: 1, unit: '', defaultValue: 52 },
      { key: 'thickness', label: 'Glass Thickness', min: 0.4, max: 1.8, step: 0.05, unit: 'mm', defaultValue: 1.0 },
      { key: 'energy', label: 'Impact Velocity', min: 0.2, max: 1.0, step: 0.02, unit: '', defaultValue: 0.82 },
      { key: 'spread', label: 'Cascade Duration', min: 0.2, max: 1.6, step: 0.05, unit: 's', defaultValue: 0.75 },
    ],
  },
  {
    id: 'rain',
    name: 'Water Drops',
    subtitle: 'Minnaert bubble resonance chirp',
    equation: 'f = (1/2πR)√(3γP₀/ρ)',
    description: 'Simulates falling rain droplets entraining air bubbles underwater, producing the signature upward-sweeping Minnaert acoustic chirp.',
    durationSec: 3.0,
    params: [
      { key: 'rate', label: 'Drop Density', min: 4, max: 42, step: 1, unit: '/s', defaultValue: 18 },
      { key: 'bubbleSize', label: 'Bubble Radius', min: 0.6, max: 3.4, step: 0.1, unit: 'mm', defaultValue: 1.6 },
      { key: 'chirp', label: 'Rise Sweep', min: 0.1, max: 0.9, step: 0.02, unit: '', defaultValue: 0.48 },
      { key: 'patter', label: 'Surface Splash', min: 0.0, max: 1.0, step: 0.02, unit: '', defaultValue: 0.4 },
    ],
  },
  {
    id: 'footsteps',
    name: 'Footsteps',
    subtitle: 'Heel-toe impact + granular floor',
    equation: 'F(t) = F_heel + F_toe(t−τ)',
    description: 'Generates alternating rhythmic footsteps with separate heel strike, rolling transfer, toe push-off, and granular floor friction.',
    durationSec: 2.8,
    params: [
      { key: 'steps', label: 'Step Count', min: 2, max: 8, step: 1, unit: '', defaultValue: 4 },
      { key: 'pace', label: 'Stride Rate', min: 1.2, max: 3.2, step: 0.05, unit: 'Hz', defaultValue: 1.95 },
      { key: 'grit', label: 'Gravel / Grit', min: 0.0, max: 1.0, step: 0.02, unit: '', defaultValue: 0.52 },
      { key: 'weight', label: 'Mass Load', min: 0.3, max: 1.0, step: 0.02, unit: '', defaultValue: 0.72 },
    ],
  },
  {
    id: 'wind',
    name: 'Wind & Gust',
    subtitle: 'Vortex-shedding swept resonator',
    equation: 'St = f·D / v',
    description: 'Filtered turbulent air driven through a variable Strouhal-frequency whistle cavity with slow barometric gust modulation.',
    durationSec: 3.4,
    params: [
      { key: 'speed', label: 'Wind Speed', min: 0.2, max: 1.0, step: 0.02, unit: '', defaultValue: 0.62 },
      { key: 'whistle', label: 'Eaves Whistle', min: 0.0, max: 1.0, step: 0.02, unit: '', defaultValue: 0.55 },
      { key: 'gustiness', label: 'Gust Variance', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.7 },
      { key: 'aperture', label: 'Gap Width', min: 180, max: 980, step: 10, unit: 'Hz', defaultValue: 460 },
    ],
  },
  {
    id: 'ocean',
    name: 'Ocean Surf',
    subtitle: 'Breaking wave envelope + foam hiss',
    equation: 'N(ω) ∝ 1 / ωᵅ',
    description: 'Low-frequency pink/brown water rumble swells into a crashing wave crest followed by receding shingle foam and micro-bubbles.',
    durationSec: 4.0,
    params: [
      { key: 'swell', label: 'Wave Height', min: 0.25, max: 1.0, step: 0.02, unit: '', defaultValue: 0.75 },
      { key: 'foam', label: 'Foam Wash', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.62 },
      { key: 'shore', label: 'Shore Slope', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.5 },
      { key: 'cycles', label: 'Wave Count', min: 1, max: 3, step: 1, unit: '', defaultValue: 2 },
    ],
  },
  {
    id: 'fire',
    name: 'Fire Crackle',
    subtitle: 'Stochastic thermal pop impulses',
    equation: 'x(t) = r_low(t) + Σ pᵢδ(t−tᵢ)',
    description: 'Combines convective low-frequency flame rumble with stochastic steam-expansion wood pops and dry ember crackles.',
    durationSec: 3.4,
    params: [
      { key: 'rumble', label: 'Draft Rumble', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.64 },
      { key: 'crackRate', label: 'Pop Density', min: 4, max: 40, step: 1, unit: '/s', defaultValue: 18 },
      { key: 'dryness', label: 'Wood Dryness', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.72 },
      { key: 'hiss', label: 'Sap Steam', min: 0.0, max: 1.0, step: 0.02, unit: '', defaultValue: 0.35 },
    ],
  },
  {
    id: 'electric',
    name: 'Electric Arc',
    subtitle: 'Ionized plasma hum & breakdown',
    equation: 'v(t) = A·sgn(sin ω₀t) + η(t)',
    description: 'High-voltage alternating plasma discharge built from 60/120 Hz harmonicbuzz modulated by chaotic ionization crackle.',
    durationSec: 2.0,
    params: [
      { key: 'mains', label: 'Line Frequency', min: 50, max: 180, step: 2, unit: 'Hz', defaultValue: 60 },
      { key: 'voltage', label: 'Arc Intensity', min: 0.2, max: 1.0, step: 0.02, unit: '', defaultValue: 0.78 },
      { key: 'instability', label: 'Flicker Rate', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.65 },
      { key: 'buzz', label: 'Ozone Sizzle', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.6 },
    ],
  },
  {
    id: 'spring',
    name: 'Dispersive Spring',
    subtitle: 'Helical wire group-velocity chirp',
    equation: 'c_g(ω) ∝ √ω',
    description: 'Physical dispersion inside a coiled metal spring or laser-cable strike where high frequencies propagate faster than low frequencies.',
    durationSec: 2.1,
    params: [
      { key: 'startFreq', label: 'Top Pitch', min: 600, max: 5200, step: 50, unit: 'Hz', defaultValue: 2900 },
      { key: 'endFreq', label: 'Base Pitch', min: 60, max: 420, step: 10, unit: 'Hz', defaultValue: 135 },
      { key: 'length', label: 'Coil Decay', min: 0.25, max: 2.0, step: 0.05, unit: 's', defaultValue: 1.15 },
      { key: 'resonance', label: 'Harmonic Echo', min: 0.1, max: 1.0, step: 0.02, unit: '', defaultValue: 0.68 },
    ],
  },
];

export function renderSfxBuffer(
  ctx: BaseAudioContext,
  kind: SfxKind,
  values: Record<string, number>
): AudioBuffer {
  const def = SFX_MODELS.find((m) => m.id === kind) ?? SFX_MODELS[0];
  const sr = ctx.sampleRate;
  const numSamples = Math.floor(def.durationSec * sr);
  const buffer = ctx.createBuffer(1, numSamples, sr);
  const out = buffer.getChannelData(0);

  if (kind === 'bounce') {
    const e = values.restitution ?? 0.76;
    const height = values.gravity ?? 1.15;
    const radius = values.radius ?? 0.9;
    const hard = values.hardness ?? 0.72;
    const baseFreq = (420 / radius) * (0.65 + hard * 0.7);
    let t = 0.04;
    let dt = 0.36 * Math.sqrt(height);
    let vel = 1.0;

    for (let n = 0; n < 24 && t < def.durationSec - 0.05; n++) {
      const start = Math.floor(t * sr);
      const impLen = Math.floor((0.065 + (1 - hard) * 0.06) * sr);
      for (let i = 0; i < impLen && start + i < numSamples; i++) {
        const lt = i / sr;
        const env = Math.exp(-lt * (28 + hard * 45));
        const mode1 = Math.sin(2 * Math.PI * baseFreq * lt);
        const mode2 = Math.sin(2 * Math.PI * baseFreq * 1.594 * lt) * 0.45;
        const mode3 = Math.sin(2 * Math.PI * baseFreq * 2.42 * lt) * 0.25 * hard;
        const click = (Math.random() * 2 - 1) * Math.exp(-lt * 340) * hard * 0.65;
        out[start + i] += (mode1 + mode2 + mode3 + click) * env * vel * 0.55;
      }
      dt *= e;
      t += Math.max(0.024, dt);
      vel *= Math.pow(e, 0.95);
    }
  } else if (kind === 'glass') {
    const density = Math.round(values.density ?? 52);
    const thick = values.thickness ?? 1.0;
    const energy = values.energy ?? 0.82;
    const spread = values.spread ?? 0.75;
    // Initial crack impulse
    for (let i = 0; i < Math.min(numSamples, Math.floor(0.08 * sr)); i++) {
      const lt = i / sr;
      out[i] += (Math.random() * 2 - 1) * Math.exp(-lt * 95) * energy * 0.75;
    }
    // Cascading brittle glass shards
    for (let s = 0; s < density; s++) {
      // Exponentially clustered scatter
      const u = Math.random();
      const t = 0.01 + Math.pow(u, 1.8) * spread;
      const start = Math.floor(t * sr);
      const baseF = (1850 + Math.random() * 5200) / Math.sqrt(thick);
      const ratio2 = 1.63 + Math.random() * 0.9;
      const decayRate = 48 + Math.random() * 140;
      const amp = energy * (0.12 + Math.random() * 0.34) * (1 - (t / def.durationSec) * 0.55);
      const len = Math.floor(0.16 * sr);
      for (let i = 0; i < len && start + i < numSamples; i++) {
        const lt = i / sr;
        const env = Math.exp(-lt * decayRate);
        out[start + i] += (Math.sin(2 * Math.PI * baseF * lt) + Math.sin(2 * Math.PI * baseF * ratio2 * lt) * 0.5) * env * amp;
      }
    }
  } else if (kind === 'rain') {
    const rate = values.rate ?? 18;
    const bubbleR = values.bubbleSize ?? 1.6;
    const chirp = values.chirp ?? 0.48;
    const patter = values.patter ?? 0.4;
    const totalDrops = Math.max(4, Math.floor(rate * def.durationSec));
    // Soft ambient drizzle noise floor
    let lp = 0;
    for (let i = 0; i < numSamples; i++) {
      const w = Math.random() * 2 - 1;
      lp += 0.2 * (w - lp);
      out[i] += lp * patter * 0.12;
    }
    // Minnaert bubble resonance equation: f ~ 3.26 / R_meters (using scaled radius mm)
    for (let d = 0; d < totalDrops; d++) {
      const start = Math.floor(Math.random() * (numSamples - sr * 0.15));
      const rMm = bubbleR * (0.55 + Math.random() * 1.1);
      const f0 = Math.max(260, Math.min(4800, 3260 / rMm));
      const dur = 0.025 + Math.random() * 0.055;
      const len = Math.floor(dur * sr);
      const amp = 0.16 + Math.random() * 0.32;
      let phase = 0;
      for (let i = 0; i < len && start + i < numSamples; i++) {
        const lt = i / len;
        const fInst = f0 * (1 + chirp * lt * lt * 1.25);
        phase += fInst / sr;
        const env = Math.sin(Math.min(1, lt * 6) * Math.PI * 0.5) * Math.exp(-lt * 5.2);
        out[start + i] += Math.sin(2 * Math.PI * phase) * env * amp;
      }
    }
  } else if (kind === 'footsteps') {
    const steps = Math.round(values.steps ?? 4);
    const pace = values.pace ?? 1.95;
    const grit = values.grit ?? 0.52;
    const weight = values.weight ?? 0.72;
    const stepInterval = 1 / pace;

    for (let s = 0; s < steps; s++) {
      const baseT = 0.08 + s * stepInterval + (Math.random() - 0.5) * 0.025;
      // Heel impact + toe transfer
      const subHits = [
        { offset: 0, gain: 0.9 * weight, freq: 92 + Math.random() * 24 },
        { offset: 0.11, gain: 0.55 * weight, freq: 138 + Math.random() * 32 },
      ];
      subHits.forEach((hit) => {
        const start = Math.floor((baseT + hit.offset) * sr);
        const len = Math.floor(0.14 * sr);
        let lp = 0;
        for (let i = 0; i < len && start + i < numSamples; i++) {
          const lt = i / sr;
          const thud = Math.sin(2 * Math.PI * hit.freq * lt * Math.exp(-lt * 10)) * Math.exp(-lt * 34) * hit.gain * 0.65;
          const w = Math.random() * 2 - 1;
          lp += 0.35 * (w - lp);
          const crunchMask = Math.pow(Math.random(), 3) > 0.35 ? 1 : 0.25;
          const gravel = (lp * 0.7 + w * crunchMask * 0.55) * Math.exp(-lt * (24 - grit * 8)) * grit * hit.gain * 0.75;
          out[start + i] += thud + gravel;
        }
      });
    }
  } else if (kind === 'wind') {
    const speed = values.speed ?? 0.62;
    const whistle = values.whistle ?? 0.55;
    const gust = values.gustiness ?? 0.7;
    const aperture = values.aperture ?? 460;
    let b0 = 0, b1 = 0, b2 = 0;
    let bpY1 = 0, bpY2 = 0;
    for (let i = 0; i < numSamples; i++) {
      const t = i / sr;
      const macroEnv = Math.sin((Math.PI * i) / numSamples);
      const lfo = 0.55 + 0.45 * Math.sin(2 * Math.PI * 0.42 * t + Math.sin(2 * Math.PI * 0.19 * t) * 1.8);
      const energy = macroEnv * speed * (1 - gust * 0.45 + gust * 0.65 * lfo);
      const white = Math.random() * 2 - 1;
      // Pink-ish turbulence
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      const pink = (b0 + b1 + b2 + white * 0.18) * 1.8;

      // Swept 2-pole Strouhal cavity whistle resonator
      const fc = aperture * (0.72 + energy * 1.15);
      const w0 = (2 * Math.PI * Math.min(sr * 0.4, fc)) / sr;
      const r = 0.988 - (1 - whistle) * 0.06;
      const bp = (1 - r) * pink + 2 * r * Math.cos(w0) * bpY1 - r * r * bpY2;
      bpY2 = bpY1;
      bpY1 = Math.max(-2, Math.min(2, bp));

      out[i] = (pink * 0.42 + bpY1 * whistle * 0.36) * energy * 1.15;
    }
  } else if (kind === 'ocean') {
    const swell = values.swell ?? 0.75;
    const foam = values.foam ?? 0.62;
    const slope = values.shore ?? 0.5;
    const cycles = Math.round(values.cycles ?? 2);
    let brown = 0;
    let lpFoam = 0;
    for (let i = 0; i < numSamples; i++) {
      const u = i / numSamples;
      const wavePos = (u * cycles) % 1;
      // Asymmetric breaking envelope: slow build, crisp crash, long wash back
      const build = wavePos < 0.38 ? Math.pow(wavePos / 0.38, 1.7) : Math.pow(1 - (wavePos - 0.38) / 0.62, 1.3 + slope * 0.9);
      const crash = wavePos > 0.32 && wavePos < 0.62 ? Math.sin(((wavePos - 0.32) / 0.3) * Math.PI) : 0;
      const fade = Math.sin(Math.min(1, u * 8) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - u) * 8) * Math.PI * 0.5);

      const white = Math.random() * 2 - 1;
      brown = Math.max(-1, Math.min(1, brown * 0.992 + white * 0.06));
      lpFoam += (0.08 + crash * 0.45) * (white - lpFoam);

      out[i] = (brown * swell * build * 1.4 + lpFoam * foam * (0.28 + crash * 0.72)) * fade * 0.75;
    }
  } else if (kind === 'fire') {
    const rumble = values.rumble ?? 0.64;
    const crackRate = values.crackRate ?? 18;
    const dry = values.dryness ?? 0.72;
    const hiss = values.hiss ?? 0.35;
    let low = 0;
    let mid = 0;
    for (let i = 0; i < numSamples; i++) {
      const white = Math.random() * 2 - 1;
      low = low * 0.988 + white * 0.032;
      mid = mid * 0.85 + white * 0.15;
      const mod = 0.65 + 0.35 * Math.sin((i / sr) * 7.2 + Math.sin((i / sr) * 2.1) * 2);
      out[i] = (low * rumble * 2.1 * mod + (white - mid) * hiss * 0.12) * Math.sin((Math.PI * i) / numSamples);
    }
    // Stochastic wood-cell steam pops
    const pops = Math.max(4, Math.floor(crackRate * def.durationSec));
    for (let p = 0; p < pops; p++) {
      const start = Math.floor(Math.random() * (numSamples - sr * 0.03));
      const len = Math.floor((0.004 + Math.random() * 0.016) * sr);
      const amp = (0.2 + Math.random() * 0.65) * (0.5 + dry * 0.5);
      const f = 900 + Math.random() * 3400 * dry;
      for (let i = 0; i < len && start + i < numSamples; i++) {
        const lt = i / sr;
        const pop = (Math.random() * 2 - 1) * 0.6 + Math.sin(2 * Math.PI * f * lt) * 0.5;
        out[start + i] += pop * Math.exp(-lt * (180 + Math.random() * 260)) * amp;
      }
    }
  } else if (kind === 'electric') {
    const mains = values.mains ?? 60;
    const volt = values.voltage ?? 0.78;
    const instab = values.instability ?? 0.65;
    const buzz = values.buzz ?? 0.6;
    let phase = 0;
    for (let i = 0; i < numSamples; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.02) * Math.min(1, (def.durationSec - t) / 0.08);
      const flicker = Math.sin(t * 24) * Math.sin(t * 59 + 1.2) > 0.35 - instab * 0.45 ? 1 : 0.25;
      phase += (mains * (1 + (Math.random() - 0.5) * instab * 0.08)) / sr;
      const p = phase % 1;
      // Rich plasma arc waveform
      const hum = (Math.tanh((p * 2 - 1) * 4.5) * 0.55 + Math.sin(4 * Math.PI * p) * 0.35);
      const crackle = (Math.random() * 2 - 1) * (Math.random() > 0.96 - instab * 0.08 ? 1.4 : 0.22) * buzz;
      out[i] = (hum * 0.55 + crackle * 0.6) * flicker * env * volt * 0.68;
    }
  } else if (kind === 'spring') {
    const startF = values.startFreq ?? 2900;
    const endF = values.endFreq ?? 135;
    const lenSec = values.length ?? 1.15;
    const res = values.resonance ?? 0.68;
    let phase1 = 0;
    let phase2 = 0;
    const echoes = 3;
    for (let ec = 0; ec < echoes; ec++) {
      const offset = Math.floor(ec * 0.085 * sr);
      const gain = ec === 0 ? 1 : res * Math.pow(0.45, ec);
      phase1 = 0;
      phase2 = 0;
      for (let i = 0; i + offset < numSamples; i++) {
        const t = i / sr;
        const decay = Math.exp(-t / Math.max(0.12, lenSec * 0.42));
        // Dispersive wire sweep: high freq arrives early, decays toward endFreq
        const fInst = endF + (startF - endF) * Math.exp(-t * (4.8 / Math.max(0.25, lenSec)));
        phase1 += fInst / sr;
        phase2 += (fInst * 1.47) / sr;
        const sig = Math.sin(2 * Math.PI * phase1) + Math.sin(2 * Math.PI * phase2) * 0.35 * res;
        out[i + offset] += sig * decay * gain * 0.55;
      }
    }
  }

  // Normalize buffer safely to -1.5 dBFS peak
  let peak = 0;
  for (let i = 0; i < numSamples; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  const scale = peak > 0.001 ? 0.84 / peak : 1;
  for (let i = 0; i < numSamples; i++) out[i] *= scale;

  return buffer;
}
