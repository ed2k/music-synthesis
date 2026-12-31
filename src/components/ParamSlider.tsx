import React from 'react';

interface ParamSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  defaultValue?: number;
  decimals?: number;
  format?: (val: number) => string;
  onChange: (val: number) => void;
}

export const ParamSlider: React.FC<ParamSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 0.01,
  unit = '',
  defaultValue,
  decimals = 2,
  format,
  onChange,
}) => {
  const display = format
    ? format(value)
    : `${Number(value).toFixed(decimals)}${unit ? ` ${unit}` : ''}`;

  const handleReset = () => {
    if (defaultValue !== undefined) onChange(defaultValue);
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <label
          onDoubleClick={handleReset}
          title={defaultValue !== undefined ? 'Double-click to reset' : undefined}
          className="text-xs text-[#A3A6AD] select-none truncate cursor-default"
        >
          {label}
        </label>
        <span className="font-mono text-xs tabular-nums text-[#EAE8E3] whitespace-nowrap shrink-0">
          {display}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onDoubleClick={handleReset}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
};
