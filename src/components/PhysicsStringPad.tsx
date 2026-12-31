import React, { useEffect, useRef, useState } from 'react';
import type { LastPluckEvent, StringParams } from '../audio/types';

interface PhysicsStringPadProps {
  params: StringParams;
  lastPluck: LastPluckEvent | null;
  onPluck: (position: number, velocity: number, freqOffsetSemitones: number) => void;
  onPositionChange: (pos: number) => void;
}

const STRING_NOTES = [
  { label: 'E2', semi: -12 },
  { label: 'A2', semi: -7 },
  { label: 'D3', semi: -2 },
  { label: 'G3', semi: 3 },
  { label: 'B3', semi: 7 },
  { label: 'E4', semi: 12 },
];

export const PhysicsStringPad: React.FC<PhysicsStringPadProps> = ({
  params,
  lastPluck,
  onPluck,
  onPositionChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dragging, setDragging] = useState<{ idx: number; x: number; pull: number } | null>(null);
  const activePlucksRef = useRef<Array<{ idx: number; t0: number; pos: number; amp: number; decay: number; damp: number }>>([]);

  useEffect(() => {
    if (lastPluck) {
      activePlucksRef.current.push({
        idx: Math.floor(Math.random() * STRING_NOTES.length),
        t0: performance.now() / 1000,
        pos: lastPluck.position,
        amp: lastPluck.velocity * 22,
        decay: Math.max(0.6, lastPluck.decay),
        damp: lastPluck.damping,
      });
      if (activePlucksRef.current.length > 10) activePlucksRef.current.shift();
    }
  }, [lastPluck]);

  useEffect(() => {
    let raf = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(rect.height * dpr);
      }

      const w = rect.width;
      const h = rect.height;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Anodized soundboard surface
      ctx.fillStyle = '#0D0E10';
      ctx.fillRect(0, 0, w, h);

      // Acoustic soundhole subtle arc
      const holeX = w * 0.66;
      const holeY = h * 0.5;
      const holeR = Math.min(w, h) * 0.34;
      ctx.beginPath();
      ctx.arc(holeX, holeY, holeR, 0, Math.PI * 2);
      ctx.fillStyle = '#121417';
      ctx.fill();
      ctx.strokeStyle = '#262930';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Vertical pluck position marker
      const px = params.pluckPosition * w;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(px, 14);
      ctx.lineTo(px, h - 14);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw fret ticks along top & bottom
      ctx.strokeStyle = '#1F2228';
      ctx.lineWidth = 1;
      for (let f = 1; f < 10; f++) {
        const fx = (f / 10) * w;
        ctx.beginPath();
        ctx.moveTo(fx, 0);
        ctx.lineTo(fx, h);
        ctx.stroke();
      }

      const now = performance.now() / 1000;
      const padY = 34;
      const stepY = (h - padY * 2) / (STRING_NOTES.length - 1);

      STRING_NOTES.forEach((sn, sIdx) => {
        const y0 = padY + sIdx * stepY;
        const thickness = 2.4 - sIdx * 0.24;

        // Gather active vibrations for this string
        const vibes = activePlucksRef.current.filter((p) => p.idx === sIdx && now - p.t0 < p.decay * 1.1);

        ctx.beginPath();
        const segs = 120;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          let disp = 0;

          if (dragging && dragging.idx === sIdx) {
            // Exact triangular static displacement while pulling
            const dp = Math.max(0.06, Math.min(0.94, dragging.x));
            disp = u < dp ? (u / dp) * dragging.pull : ((1 - u) / (1 - dp)) * dragging.pull;
          } else {
            // Standing-wave Fourier mode summation (first 6 harmonics)
            for (let v = 0; v < vibes.length; v++) {
              const vb = vibes[v];
              const age = now - vb.t0;
              for (let k = 1; k <= 6; k++) {
                // Exact plucked-string mode amplitude: sin(k * pi * p) / k^2
                const modeAmp = (Math.sin(k * Math.PI * vb.pos) / (k * k)) * vb.amp * 1.45;
                const modeDecay = Math.exp(-age * (1.2 + k * vb.damp * 1.8) * (2.6 / vb.decay));
                const omega = 2 * Math.PI * (5.2 + sIdx * 1.35) * k;
                disp += modeAmp * modeDecay * Math.sin(k * Math.PI * u) * Math.cos(omega * age);
              }
            }
          }

          const x = u * w;
          const y = y0 + disp;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        const isActive = vibes.length > 0 || (dragging && dragging.idx === sIdx);
        ctx.strokeStyle = isActive ? '#F59E0B' : params.material === 'nylon' ? '#C7C3B8' : '#969BA3';
        ctx.lineWidth = isActive ? thickness + 0.6 : thickness;
        ctx.stroke();

        // String pitch label at bridge edge
        ctx.fillStyle = '#70747C';
        ctx.font = '11px "IBM Plex Mono", monospace';
        ctx.fillText(sn.label, 8, y0 - 6);
      });

      // Pluck coordinate label
      ctx.fillStyle = '#A3A6AD';
      ctx.font = '11px "IBM Plex Mono", monospace';
      ctx.fillText(`p = ${params.pluckPosition.toFixed(2)}`, Math.min(w - 72, Math.max(8, px + 6)), 18);

      ctx.restore();
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [dragging, params.pluckPosition, params.material]);

  const getNearestString = (clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const y = clientY - rect.top;
    const padY = 34;
    const stepY = (rect.height - padY * 2) / (STRING_NOTES.length - 1);
    return Math.max(0, Math.min(STRING_NOTES.length - 1, Math.round((y - padY) / stepY)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const idx = getNearestString(e.clientY);
    setDragging({ idx, x, pull: 12 });
    const symP = x > 0.5 ? 1 - x : x;
    onPositionChange(Math.max(0.05, Math.min(0.5, symP)));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const padY = 34;
    const stepY = (rect.height - padY * 2) / (STRING_NOTES.length - 1);
    const y0 = padY + dragging.idx * stepY;
    const pull = Math.max(-28, Math.min(28, e.clientY - rect.top - y0));
    setDragging({ ...dragging, x, pull });
    const symP = x > 0.5 ? 1 - x : x;
    onPositionChange(Math.max(0.05, Math.min(0.5, symP)));
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    const vel = Math.max(0.45, Math.min(1, Math.abs(dragging.pull) / 22 + 0.35));
    const symP = dragging.x > 0.5 ? 1 - dragging.x : dragging.x;
    activePlucksRef.current.push({
      idx: dragging.idx,
      t0: performance.now() / 1000,
      pos: Math.max(0.05, Math.min(0.5, symP)),
      amp: Math.max(10, Math.abs(dragging.pull) * 0.9),
      decay: Math.max(0.8, params.decay),
      damp: params.damping,
    });
    onPluck(Math.max(0.05, Math.min(0.5, symP)), vel, STRING_NOTES[dragging.idx].semi);
    setDragging(null);
  };

  return (
    <div className="relative rounded-sm border border-[#262930] overflow-hidden bg-[#0D0E10]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-full h-[270px] block cursor-crosshair touch-none"
      />
      <div className="absolute bottom-2.5 right-3 text-[11px] font-mono text-[#787C85] pointer-events-none">
        Drag any string to pull &amp; release
      </div>
    </div>
  );
};
