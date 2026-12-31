import React, { useEffect, useRef } from 'react';
import { computeChladniGain, MODAL_GEOMETRIES } from '../audio/dsp/modalSynth';
import type { LastModalHitEvent, ModalParams } from '../audio/types';

interface ChladniPlatePadProps {
  params: ModalParams;
  lastHit: LastModalHitEvent | null;
  onStrike: (x: number, y: number, velocity: number) => void;
}

export const ChladniPlatePad: React.FC<ChladniPlatePadProps> = ({
  params,
  lastHit,
  onStrike,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<number>(0);

  useEffect(() => {
    if (lastHit) pulseRef.current = performance.now() / 1000;
  }, [lastHit]);

  useEffect(() => {
    let raf = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#0D0E10';
      ctx.fillRect(0, 0, w, h);

      const geom = MODAL_GEOMETRIES[params.geometry];
      const activeModes = geom.modes.slice(0, Math.min(6, params.modesCount));
      const now = performance.now() / 1000;
      const age = now - pulseRef.current;
      const ringEnv = Math.exp(-age * (2.8 / Math.max(0.5, params.decay)));

      // Compute weighted Chladni standing-wave nodal field
      const res = 6;
      for (let py = 0; py < h; py += res) {
        const y = py / h;
        for (let px = 0; px < w; px += res) {
          const x = px / w;
          let field = 0;
          for (let k = 0; k < activeModes.length; k++) {
            const m = activeModes[k].m ?? k + 1;
            const n = activeModes[k].n ?? k + 2;
            const gain = computeChladniGain(params.strikeX, params.strikeY, m, n) * activeModes[k].amp;
            const phase = Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y) - Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y);
            field += phase * gain;
          }
          // Sand collects along nodal lines where |field| ≈ 0
          const nodal = Math.exp(-Math.abs(field) * 3.6);
          if (nodal > 0.14) {
            const alpha = Math.min(0.92, nodal * (0.34 + 0.58 * ringEnv));
            ctx.fillStyle = `rgba(234, 224, 198, ${alpha.toFixed(3)})`;
            ctx.fillRect(px, py, res - 2, res - 2);
          }
        }
      }

      // Draw circular boundary guide for membrane / glass / bell
      if (params.geometry === 'membrane' || params.geometry === 'glass' || params.geometry === 'bell') {
        ctx.strokeStyle = '#2B3038';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.44, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw expanding acoustic shockwave on recent strike
      const sx = params.strikeX * w;
      const sy = params.strikeY * h;
      if (age < 1.2) {
        const rad = 8 + age * 140;
        const a = Math.max(0, 1 - age / 1.2) * 0.65;
        ctx.strokeStyle = `rgba(245, 158, 11, ${a.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Strike reticle
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy);
      ctx.lineTo(sx + 12, sy);
      ctx.moveTo(sx, sy - 12);
      ctx.lineTo(sx, sy + 12);
      ctx.stroke();

      // Mode readout coordinates
      ctx.fillStyle = '#A3A6AD';
      ctx.font = '11px "IBM Plex Mono", monospace';
      ctx.fillText(`x=${params.strikeX.toFixed(2)}  y=${params.strikeY.toFixed(2)}  modes=${activeModes.length}`, 10, 18);

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [params]);

  const handleClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    pulseRef.current = performance.now() / 1000;
    onStrike(x, y, 0.88);
  };

  return (
    <div className="relative rounded-sm border border-[#262930] overflow-hidden bg-[#0D0E10]">
      <canvas
        ref={canvasRef}
        width={680}
        height={270}
        onPointerDown={handleClick}
        className="w-full h-[270px] block cursor-crosshair touch-none"
      />
      <div className="absolute bottom-2.5 right-3 text-[11px] font-mono text-[#787C85] pointer-events-none">
        Click anywhere to strike nodal plate
      </div>
    </div>
  );
};
