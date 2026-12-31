import React, { useEffect, useRef, useState } from 'react';
import { Download, Play, Shuffle } from 'lucide-react';
import { SFX_MODELS } from '../audio/dsp/sfxModels';
import { audioEngine } from '../audio/engine';
import type { SfxKind } from '../audio/types';
import { ParamSlider } from './ParamSlider';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const SfxLabView: React.FC = () => {
  const [selectedKind, setSelectedKind] = useState<SfxKind>('bounce');
  const [paramState, setParamState] = useState<Record<SfxKind, Record<string, number>>>(() => {
    const init = {} as Record<SfxKind, Record<string, number>>;
    SFX_MODELS.forEach((m) => {
      init[m.id] = {};
      m.params.forEach((p) => {
        init[m.id][p.key] = p.defaultValue;
      });
    });
    return init;
  });
  const [exporting, setExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const model = SFX_MODELS.find((m) => m.id === selectedKind) ?? SFX_MODELS[0];
  const values = paramState[selectedKind];

  const drawWaveform = (samples: Float32Array) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0D0E10';
    ctx.fillRect(0, 0, w, h);

    // Center line & grid ticks
    ctx.strokeStyle = '#1E2228';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    for (let i = 1; i < 8; i++) {
      const gx = (i / 8) * w;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    const total = Math.min(samples.length, Math.floor(model.durationSec * 22050));
    const step = Math.max(1, Math.floor(total / w));
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const start = x * step;
      let min = 1;
      let max = -1;
      for (let i = 0; i < step && start + i < samples.length; i++) {
        const s = samples[start + i];
        if (s < min) min = s;
        if (s > max) max = s;
      }
      const y1 = h / 2 - max * (h * 0.44);
      const y2 = h / 2 - min * (h * 0.44);
      ctx.moveTo(x, y1);
      ctx.lineTo(x, Math.max(y1 + 1, y2));
    }
    ctx.stroke();
  };

  useEffect(() => {
    const wave = audioEngine.previewSfxWaveform(selectedKind, values);
    drawWaveform(wave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKind, values]);

  const handlePlay = () => {
    const samples = audioEngine.playSfx(selectedKind, values, 0.9);
    // Re-draw from full sample rate render
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0D0E10';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1E2228';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const step = Math.max(1, Math.floor(samples.length / w));
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const start = x * step;
      let min = 1;
      let max = -1;
      for (let i = 0; i < step && start + i < samples.length; i++) {
        const s = samples[start + i];
        if (s < min) min = s;
        if (s > max) max = s;
      }
      ctx.moveTo(x, h / 2 - max * (h * 0.44));
      ctx.lineTo(x, h / 2 - min * (h * 0.44));
    }
    ctx.stroke();
  };

  const handleRandomize = () => {
    const next: Record<string, number> = {};
    model.params.forEach((p) => {
      const raw = p.min + Math.random() * (p.max - p.min);
      const stepped = Math.round(raw / p.step) * p.step;
      next[p.key] = Math.max(p.min, Math.min(p.max, Number(stepped.toFixed(3))));
    });
    setParamState((prev) => ({ ...prev, [selectedKind]: next }));
    audioEngine.playSfx(selectedKind, next, 0.85);
  };

  const handleExportWav = async () => {
    setExporting(true);
    try {
      const blob = await audioEngine.exportSfxWav(selectedKind, values);
      triggerDownload(blob, `resonance-sfx-${selectedKind}.wav`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Model Selector List */}
      <aside className="lg:col-span-4 bg-[#16181C] border border-[#25282E] rounded-sm p-4 flex flex-col gap-1.5">
        <div className="px-1 pb-2">
          <h2 className="text-sm font-semibold text-[#EAE8E3]">Physics SFX Models</h2>
          <p className="text-xs text-[#858992] mt-0.5">
            Procedural foley synthesized from governing equations.
          </p>
        </div>
        {SFX_MODELS.map((m) => {
          const active = m.id === selectedKind;
          return (
            <button
              key={m.id}
              onClick={() => {
                setSelectedKind(m.id);
                audioEngine.playSfx(m.id, paramState[m.id], 0.82);
              }}
              className={`text-left px-3 py-2.5 rounded-sm border transition-colors flex items-baseline justify-between gap-2 ${
                active
                  ? 'bg-[#22262D] border-amber-500/70 text-[#EAE8E3]'
                  : 'bg-[#121417] border-transparent hover:border-[#2C3037] text-[#9A9FA8] hover:text-[#EAE8E3]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-medium truncate">{m.name}</div>
                <div className="text-[11px] text-[#727680] truncate">{m.subtitle}</div>
              </div>
              <span className="font-mono text-[10px] text-[#686D76] tabular-nums shrink-0">
                {m.durationSec.toFixed(1)}s
              </span>
            </button>
          );
        })}
      </aside>

      {/* Active SFX Stage */}
      <section className="lg:col-span-8 flex flex-col gap-5">
        <div className="bg-[#16181C] border border-[#25282E] rounded-sm p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <h1 className="text-lg font-semibold text-[#EAE8E3] tracking-tight">{model.name}</h1>
              <p className="text-xs text-[#8A8E96] mt-1 leading-relaxed">{model.description}</p>
            </div>
            <div className="font-mono text-xs text-amber-400 bg-[#111316] border border-[#2A2E36] rounded-sm px-3 py-1.5 whitespace-nowrap shrink-0">
              {model.equation}
            </div>
          </div>

          {/* Synthesized Waveform Canvas */}
          <div className="relative rounded-sm border border-[#262930] bg-[#0D0E10] overflow-hidden">
            <canvas
              ref={canvasRef}
              width={800}
              height={190}
              onClick={handlePlay}
              className="w-full h-[190px] block cursor-pointer"
            />
            <div className="absolute bottom-2 left-3 font-mono text-[10px] text-[#787C85] pointer-events-none tabular-nums">
              0.00 s
            </div>
            <div className="absolute bottom-2 right-3 font-mono text-[10px] text-[#787C85] pointer-events-none tabular-nums">
              {model.durationSec.toFixed(2)} s · click waveform to play
            </div>
          </div>

          {/* Physical Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 border-t border-[#24272D] pt-4">
            {model.params.map((p) => (
              <ParamSlider
                key={p.key}
                label={p.label}
                value={values[p.key] ?? p.defaultValue}
                min={p.min}
                max={p.max}
                step={p.step}
                unit={p.unit}
                decimals={p.step >= 1 ? 0 : 2}
                defaultValue={p.defaultValue}
                onChange={(val) =>
                  setParamState((prev) => ({
                    ...prev,
                    [selectedKind]: { ...prev[selectedKind], [p.key]: val },
                  }))
                }
              />
            ))}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#24272D] pt-4">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePlay}
                className="px-4 py-2 rounded-sm bg-amber-500 hover:bg-amber-400 text-[#111214] text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Trigger SFX
              </button>
              <button
                onClick={handleRandomize}
                className="px-3.5 py-2 rounded-sm bg-[#121417] border border-[#2C3038] hover:border-amber-500/60 text-[#EAE8E3] text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Variation
              </button>
            </div>

            <button
              onClick={handleExportWav}
              disabled={exporting}
              className="px-3.5 py-2 rounded-sm bg-[#121417] border border-[#2C3038] hover:border-amber-500/60 text-[#EAE8E3] text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Rendering…' : 'Export SFX WAV'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
