import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Pipette, X, Check } from 'lucide-react';
import { useT } from '../../store/launcherStore';
import { uiText } from '../../i18n/uiText';

export interface CustomColorPickerProps {
  color: string;
  onChange: (hex: string) => void;
  label?: string;
  compact?: boolean;
  alignRight?: boolean;
}

// Convert HSV to RGB [0-255, 0-255, 0-255]
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  };
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)];
}

// Convert RGB to HEX #rrggbb
function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Convert HEX string to HSV { h: 0-360, s: 0-1, v: 0-1 }
function hexToHsv(hexStr: string): { h: number; s: number; v: number } {
  let clean = hexStr.replace(/^#/, '').trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-f]{6}$/i.test(clean)) {
    return { h: 215, s: 0.15, v: 0.95 };
  }
  const r = Number.parseInt(clean.substring(0, 2), 16) / 255;
  const g = Number.parseInt(clean.substring(2, 4), 16) / 255;
  const b = Number.parseInt(clean.substring(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) {
      h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    } else if (max === g) {
      h = ((b - r) / d + 2) * 60;
    } else {
      h = ((r - g) / d + 4) * 60;
    }
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h: Math.round(h), s, v };
}

const PRESET_SWATCHES = [
  '#f8fafc', // Blanco Cristal / Frost
  '#94a3b8', // Plata Pizarra / Slate
  '#475569', // Titanio Grafito
  '#38bdf8', // Azul Éter Suave
  '#818cf8', // Índigo Crepúsculo
  '#c084fc', // Lavanda Satinado
  '#fb7185', // Rosa Cuarzo Cálido
  '#fb923c', // Ámbar Crepúsculo
  '#eab308', // Oro Champagne
  '#34d399', // Salvia Esmeralda
] as const;

interface ColorPickerTriggerProps {
  color: string;
  isOpen: boolean;
  label: string;
  compact: boolean;
  onToggle: () => void;
}

const ColorPickerTrigger: React.FC<ColorPickerTriggerProps> = ({
  color = '#38bdf8',
  isOpen,
  label,
  compact,
  onToggle,
}) => {
  const safeColor = color || '#38bdf8';
  const title = compact ? `${label} (${safeColor.toUpperCase()})` : undefined;

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`accent-custom-picker-btn ${compact ? 'compact' : ''}`}
      title={title}
      style={{
        border: isOpen
          ? '1px solid rgba(56, 189, 248, 0.45)'
          : '1px solid rgba(255, 255, 255, 0.12)',
        background: isOpen ? 'rgba(56, 189, 248, 0.12)' : 'rgba(255, 255, 255, 0.05)',
        gap: compact ? '2px' : '6px',
      }}
    >
      <div
        style={{
          width: compact ? '10px' : '14px',
          height: compact ? '10px' : '14px',
          borderRadius: compact ? '3px' : '4px',
          backgroundColor: safeColor,
          boxShadow: `0 0 4px ${safeColor}60`,
          border: '1px solid rgba(255, 255, 255, 0.25)',
          flexShrink: 0,
        }}
      />
      <Pipette
        size={compact ? 10 : 13}
        style={{ color: compact ? '#cbd5e1' : safeColor, flexShrink: 0 }}
      />
      {!compact && (
        <span>
          {label} ({safeColor.toUpperCase()})
        </span>
      )}
    </button>
  );
};

interface ColorPickerSvCanvasProps {
  hsv: { h: number; s: number; v: number };
  svBoxRef: React.RefObject<HTMLButtonElement | null>;
  onMouseDown: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

const ColorPickerSvCanvas: React.FC<ColorPickerSvCanvasProps> = ({
  hsv,
  svBoxRef,
  onMouseDown,
}) => {
  const t = useT();
  return (
  <button
    ref={svBoxRef}
    type="button"
    aria-label={t.ui.satBrightPicker}
    onMouseDown={onMouseDown}
    style={{
      position: 'relative',
      width: '100%',
      height: '140px',
      borderRadius: '8px',
      cursor: 'crosshair',
      overflow: 'hidden',
      backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
      backgroundImage:
        'linear-gradient(to top, #000 0%, transparent 100%), linear-gradient(to right, #fff 0%, transparent 100%)',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      padding: 0,
      margin: 0,
      outline: 'none',
      display: 'block',
    }}
  >
    <div
      style={{
        position: 'absolute',
        left: `${hsv.s * 100}%`,
        top: `${(1 - hsv.v) * 100}%`,
        transform: 'translate(-50%, -50%)',
        width: '14px',
        height: '14px',
        borderRadius: '50%',
        border: '2px solid #ffffff',
        boxShadow: '0 0 4px rgba(0, 0, 0, 0.9), inset 0 0 2px rgba(0, 0, 0, 0.5)',
        pointerEvents: 'none',
      }}
    />
  </button>
);
};

interface ColorPickerHueBarProps {
  hue: number;
  hueBarRef: React.RefObject<HTMLButtonElement | null>;
  onMouseDown: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

const ColorPickerHueBar: React.FC<ColorPickerHueBarProps> = ({ hue, hueBarRef, onMouseDown }) => {
  const t = useT();
  return (
  <button
    ref={hueBarRef}
    type="button"
    aria-label={t.ui.huePicker}
    onMouseDown={onMouseDown}
    style={{
      position: 'relative',
      width: '100%',
      height: '12px',
      borderRadius: '999px',
      marginTop: '10px',
      marginBottom: '12px',
      cursor: 'pointer',
      background:
        'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
      border: '1px solid rgba(255, 255, 255, 0.18)',
      padding: 0,
      margin: 0,
      outline: 'none',
      display: 'block',
    }}
  >
    <div
      style={{
        position: 'absolute',
        left: `${(hue / 360) * 100}%`,
        top: '50%',
        transform: 'translate(-50%, -50%)',
        width: '15px',
        height: '15px',
        borderRadius: '50%',
        backgroundColor: `hsl(${hue}, 100%, 50%)`,
        border: '2px solid #ffffff',
        boxShadow: '0 0 4px rgba(0, 0, 0, 0.8)',
        pointerEvents: 'none',
      }}
    />
  </button>
);
};

interface ColorPickerHexInputProps {
  color: string;
  displayHex: string;
  onHexChange: (val: string) => void;
}

const ColorPickerHexInput: React.FC<ColorPickerHexInputProps> = ({
  color,
  displayHex,
  onHexChange,
}) => {
  const t = useT();
  return (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      marginBottom: '10px',
    }}
  >
    <div
      style={{
        width: '32px',
        height: '32px',
        borderRadius: '6px',
        backgroundColor: color,
        boxShadow: `0 0 10px ${color}66`,
        border: '1px solid rgba(255, 255, 255, 0.25)',
        flexShrink: 0,
      }}
    />
    <div
      style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '6px',
        padding: '6px 10px',
      }}
    >
      <span
        style={{
          fontSize: '11px',
          color: 'rgba(248, 250, 252, 0.4)',
          fontWeight: 600,
        }}
      >
        HEX
      </span>
      <input
        type="text"
        value={displayHex}
        onChange={(e) => onHexChange(e.target.value)}
        placeholder="#00E5FF"
        aria-label={t.ui.hexCode}
        style={{
          flex: 1,
          background: 'transparent',
          border: 'none',
          outline: 'none',
          color: '#f8fafc',
          fontSize: '12px',
          fontFamily: 'monospace',
          fontWeight: 600,
          width: '100%',
        }}
      />
    </div>
  </div>
);
};

interface ColorPickerSwatchesProps {
  color: string;
  onSelectSwatch: (hex: string) => void;
}

const ColorPickerSwatches: React.FC<ColorPickerSwatchesProps> = ({ color, onSelectSwatch }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(5, 1fr)',
      gap: '5px',
      paddingTop: '8px',
      borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    }}
  >
    {PRESET_SWATCHES.map((swatch) => {
      const isSelected = color.toLowerCase() === swatch.toLowerCase();
      return (
        <button
          key={swatch}
          type="button"
          onClick={() => onSelectSwatch(swatch)}
          aria-label={uiText().selectColor.replace('{color}', swatch)}
          style={{
            height: '22px',
            borderRadius: '4px',
            backgroundColor: swatch,
            border: isSelected ? '2px solid #ffffff' : '1px solid rgba(255, 255, 255, 0.15)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: isSelected ? `0 0 8px ${swatch}` : 'none',
          }}
        >
          {isSelected && <Check size={12} color="#ffffff" strokeWidth={3} />}
        </button>
      );
    })}
  </div>
);

interface ColorPickerDropdownProps {
  color: string;
  onChange: (hex: string) => void;
  onClose: () => void;
  alignRight: boolean;
}

const ColorPickerDropdown: React.FC<ColorPickerDropdownProps> = ({
  color,
  onChange,
  onClose,
  alignRight,
}) => {
  const t = useT();
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [typedHex, setTypedHex] = useState<string | null>(null);

  const svBoxRef = useRef<HTMLButtonElement>(null);
  const hueBarRef = useRef<HTMLButtonElement>(null);
  const isDraggingSvRef = useRef(false);
  const isDraggingHueRef = useRef(false);
  const hsvRef = useRef(hsv);
  const cleanupSvDragRef = useRef<(() => void) | null>(null);
  const cleanupHueDragRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupSvDragRef.current?.();
      cleanupHueDragRef.current?.();
    };
  }, []);

  useEffect(() => {
    hsvRef.current = hsv;
  }, [hsv]);

  const updateSvFromCoords = useCallback(
    (clientX: number, clientY: number) => {
      if (!svBoxRef.current) return;
      const rect = svBoxRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
      const s = Math.round((x / rect.width) * 100) / 100;
      const v = Math.round((1 - y / rect.height) * 100) / 100;

      const nextHsv = { h: hsvRef.current.h, s, v };
      setHsv(nextHsv);
      setTypedHex(null);

      const [r, g, b] = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
      onChange(rgbToHex(r, g, b));
    },
    [onChange],
  );

  const handleSvMouseDown = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      isDraggingSvRef.current = true;
      updateSvFromCoords(e.clientX, e.clientY);

      const cleanup = () => {
        isDraggingSvRef.current = false;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        cleanupSvDragRef.current = null;
      };

      const onMouseMove = (ev: MouseEvent) => {
        if (isDraggingSvRef.current) {
          updateSvFromCoords(ev.clientX, ev.clientY);
        }
      };
      const onMouseUp = () => {
        cleanup();
      };

      cleanupSvDragRef.current = cleanup;
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    },
    [updateSvFromCoords],
  );

  const updateHueFromCoords = useCallback(
    (clientX: number) => {
      if (!hueBarRef.current) return;
      const rect = hueBarRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const ratio = x / rect.width;
      const h = Math.round(Math.max(0, Math.min(360, ratio * 360)));

      const nextHsv = { ...hsvRef.current, h };
      setHsv(nextHsv);
      setTypedHex(null);

      const [r, g, b] = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
      onChange(rgbToHex(r, g, b));
    },
    [onChange],
  );

  const handleHueMouseDown = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      isDraggingHueRef.current = true;
      updateHueFromCoords(e.clientX);

      const cleanup = () => {
        isDraggingHueRef.current = false;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        cleanupHueDragRef.current = null;
      };

      const onMouseMove = (ev: MouseEvent) => {
        if (isDraggingHueRef.current) {
          updateHueFromCoords(ev.clientX);
        }
      };
      const onMouseUp = () => {
        cleanup();
      };

      cleanupHueDragRef.current = cleanup;
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    },
    [updateHueFromCoords],
  );

  const handleHexChange = useCallback(
    (val: string) => {
      let clean = val.replace(/[^0-9a-f]/gi, '');
      if (clean.length > 6) clean = clean.substring(0, 6);
      const formatted = '#' + clean.toUpperCase();
      setTypedHex(formatted);
      if (clean.length === 6) {
        const hex = '#' + clean.toLowerCase();
        setHsv(hexToHsv(hex));
        onChange(hex);
      }
    },
    [onChange],
  );

  const handleSelectSwatch = useCallback(
    (hex: string) => {
      setTypedHex(null);
      setHsv(hexToHsv(hex));
      onChange(hex.toLowerCase());
    },
    [onChange],
  );

  const displayHex = typedHex ?? color.toUpperCase();

  return (
    <div
      style={{
        position: 'absolute',
        top: 'calc(100% + 8px)',
        left: alignRight ? 'auto' : 0,
        right: alignRight ? 0 : 'auto',
        zIndex: 1500,
        width: '264px',
        backgroundColor: '#0c1017',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        borderRadius: '12px',
        padding: '12px',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.9), 0 0 20px rgba(56, 189, 248, 0.08)',
        backdropFilter: 'blur(20px)',
        animation: 'fadeIn 0.18s ease-out',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '10px',
        }}
      >
        <span style={{ fontSize: '12px', fontWeight: 600, color: '#f8fafc' }}>
          {t.ui.colorPicker}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.ui.closeColorPicker}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'rgba(248, 250, 252, 0.5)',
            cursor: 'pointer',
            padding: '2px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={14} />
        </button>
      </div>

      <ColorPickerSvCanvas hsv={hsv} svBoxRef={svBoxRef} onMouseDown={handleSvMouseDown} />

      <ColorPickerHueBar hue={hsv.h} hueBarRef={hueBarRef} onMouseDown={handleHueMouseDown} />

      <ColorPickerHexInput color={color} displayHex={displayHex} onHexChange={handleHexChange} />

      <ColorPickerSwatches color={color} onSelectSwatch={handleSelectSwatch} />
    </div>
  );
};

export const CustomColorPicker: React.FC<CustomColorPickerProps> = ({
  color,
  onChange,
  label = 'Personalizado',
  compact = false,
  alignRight = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleToggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <div style={{ position: 'relative', display: 'inline-block' }} ref={popoverRef}>
      <ColorPickerTrigger
        color={color}
        isOpen={isOpen}
        label={label}
        compact={compact}
        onToggle={handleToggle}
      />

      {isOpen && (
        <ColorPickerDropdown
          color={color}
          onChange={onChange}
          onClose={handleClose}
          alignRight={alignRight}
        />
      )}
    </div>
  );
};
