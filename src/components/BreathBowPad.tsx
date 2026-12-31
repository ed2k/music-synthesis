import React, { useRef, useState } from 'react';
import type { BlownParams } from '../audio/types';

interface BreathBowPadProps {
  params: BlownParams;
  onChange: (patch: Partial<BlownParams>) => void;
  onTrigger: () => void;
}

export const BreathBowPad: React.FC<BreathBowPadProps> = ({ params, onChange, onTrigger }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const x = Math.max(0.08, Math.min(0.85, (clientX - rect.left) / rect.width));
    const y = Math.max(0.15, Math.min(1.0, 1 - (clientY - rect.top) / rect.height));
    onChange({ position: x, pressure: y });
  };

  const isBowed = params.model === 'bowed';

  // Generate schematic pressure/displacement curve preview
  const points: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    let y = 0;
    if (params.model === 'flute') {
      y = Math.sin(u * Math.PI * 4) * (0.5 + params.pressure * 0.4) + Math.sin(u * Math.PI * 8) * params.pressure * 0.2;
    } else if (params.model === 'clarinet') {
      y = Math.tanh(Math.sin(u * Math.PI * 4) * (1.5 + params.pressure * 2.5));
    } else if (params.model === 'brass') {
      const ph = (u * 2) % 1;
      y = Math.tanh((Math.pow(Math.max(0, 1 - Math.abs(ph * 2 - 1)), 0.8 + (1 - params.pressure) * 1.2) * 2 - 1) * 1.8);
    } else {
      const bp = Math.max(0.08, Math.min(0.45, params.position * 0.5));
      const ph = (u * 2) % 1;
      y = (ph < bp ? ph / bp : (1 - ph) / (1 - bp)) * 2 - 1;
    }
    points.push(`${(u * 100).toFixed(2)},${(50 - y * 34).toFixed(2)}`);
  }

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        updateFromPointer(e.clientX, e.clientY);
        onTrigger();
      }}
      onPointerMove={(e) => {
        if (dragging) updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={() => setDragging(false)}
      className="relative h-[270px] rounded-sm border border-[#262930] bg-[#0D0E10] cursor-crosshair select-none touch-none overflow-hidden"
    >
      {/* Subtle coordinate grid */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="25" y1="0" x2="25" y2="100" stroke="#1D2025" strokeWidth="0.4" />
        <line x1="50" y1="0" x2="50" y2="100" stroke="#1D2025" strokeWidth="0.4" />
        <line x1="75" y1="0" x2="75" y2="100" stroke="#1D2025" strokeWidth="0.4" />
        <line x1="0" y1="25" x2="100" y2="25" stroke="#1D2025" strokeWidth="0.4" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="#1D2025" strokeWidth="0.4" />
        <line x1="0" y1="75" x2="100" y2="75" stroke="#1D2025" strokeWidth="0.4" />
        <polyline
          fill="none"
          stroke="rgba(245, 158, 11, 0.35)"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
          points={points.join(' ')}
        />
      </svg>

      {/* Active XY Handle */}
      <div
        style={{
          left: `${(params.position / 0.9) * 100}%`,
          top: `${(1 - params.pressure) * 85 + 8}%`,
        }}
        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
      >
        <div className="w-5 h-5 rounded-full border-2 border-amber-500 bg-amber-500/20" />
      </div>

      {/* Axis labels */}
      <div className="absolute top-2.5 left-3 font-mono text-[11px] text-[#8A8E96] pointer-events-none">
        {isBowed ? 'Bow Force' : 'Breath Pressure'}: {(params.pressure * 100).toFixed(0)}%
      </div>
      <div className="absolute bottom-2.5 left-3 font-mono text-[11px] text-[#8A8E96] pointer-events-none">
        {isBowed ? 'Bridge Distance' : 'Embouchure Offset'}: {(params.position * 100).toFixed(0)}%
      </div>
      <div className="absolute bottom-2.5 right-3 font-mono text-[11px] text-[#787C85] pointer-events-none">
        Click &amp; drag to sound {params.model}
      </div>
    </div>
  );
};
