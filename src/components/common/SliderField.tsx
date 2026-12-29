import React from 'react';

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display: string;
  onChange: (value: number) => void;
}

export const SliderField: React.FC<SliderFieldProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange,
}) => {
  const fill = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return (
    <label className="ui-slider-field">
      <span className="ui-slider-head">
        <span>{label}</span>
        <span className="ui-slider-value">{display}</span>
      </span>
      <input
        type="range"
        className="papyrus-range-slider"
        aria-label={label}
        aria-valuetext={display}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--slider-fill': `${fill}%` } as React.CSSProperties}
      />
    </label>
  );
};
