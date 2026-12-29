import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pipette, X } from '../icons';
import { useT } from '../../store/launcherStore';
import { hexToHsv, hsvToRgb, rgbToHex, type Hsv } from '../../utils/colorUtils';
import { HexField } from './HexField';

export interface CustomColorPickerProps {
  color: string;
  onChange: (hex: string) => void;
  label?: string;
  /** Marca el botón cuando el color propio es la opción en uso. */
  selected?: boolean;
  /** Botón con texto, solo icono, o muestra dentro de una fila de colores. */
  variant?: 'choice' | 'icon' | 'swatch';
}

const PRESET_SWATCHES = [
  '#f8fafc',
  '#94a3b8',
  '#475569',
  '#38bdf8',
  '#818cf8',
  '#c084fc',
  '#fb7185',
  '#fb923c',
  '#eab308',
  '#34d399',
] as const;

const WINDOW_MARGIN = 12;
const HEADER_HEIGHT = 56;
const GAP = 8;

const clampUnit = (n: number): number => Math.min(1, Math.max(0, n));

interface EyeDropperApi {
  open: () => Promise<{ sRGBHex: string }>;
}

/** Cuentagotas del sistema: existe en WebView2 (Windows), no en WebKit (macOS y Linux). */
const getEyeDropper = (): (new () => EyeDropperApi) | undefined =>
  (window as Window & { EyeDropper?: new () => EyeDropperApi }).EyeDropper;

const SHADE_KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

interface ColorPopoverProps {
  color: string;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onChange: (hex: string) => void;
  onClose: () => void;
}

const ColorPopover: React.FC<ColorPopoverProps> = ({ color, triggerRef, onChange, onClose }) => {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(color));
  const [placement, setPlacement] = useState<React.CSSProperties>({});
  const shadeRef = useRef<HTMLDivElement>(null);
  const EyeDropper = getEyeDropper();

  // Va suelto sobre la ventana para que ningún panel lo recorte: bajo el botón, o encima si no cabe.
  useLayoutEffect(() => {
    const place = () => {
      const box = ref.current;
      const trigger = triggerRef.current?.getBoundingClientRect();
      if (!box || !trigger) return;
      const { offsetWidth: width, offsetHeight: height } = box;
      const below = trigger.bottom + GAP;
      const fitsBelow = below + height + WINDOW_MARGIN <= window.innerHeight;
      const above = Math.max(HEADER_HEIGHT, trigger.top - GAP - height);
      setPlacement({
        left: Math.max(
          WINDOW_MARGIN,
          Math.min(trigger.left, window.innerWidth - width - WINDOW_MARGIN),
        ),
        top: fitsBelow ? below : above,
      });
    };
    place();
    shadeRef.current?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [triggerRef]);

  const applyHsv = (next: Hsv) => {
    setHsv(next);
    onChange(rgbToHex(...hsvToRgb(next.h, next.s, next.v)));
  };

  const applyHex = (hex: string) => {
    setHsv(hexToHsv(hex));
    onChange(hex);
  };

  const pickShade = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    applyHsv({
      h: hsv.h,
      s: clampUnit((e.clientX - box.left) / box.width),
      v: 1 - clampUnit((e.clientY - box.top) / box.height),
    });
  };

  const nudgeShade = (e: React.KeyboardEvent) => {
    const direction = SHADE_KEYS[e.key];
    if (!direction) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.1 : 0.01;
    applyHsv({
      h: hsv.h,
      s: clampUnit(hsv.s + direction[0] * step),
      v: clampUnit(hsv.v + direction[1] * step),
    });
  };

  const pickFromScreen = async () => {
    if (!EyeDropper) return;
    // Cancelar con Escape rechaza la promesa: se queda el color que había.
    const picked = await new EyeDropper().open().catch(() => null);
    if (picked) applyHex(picked.sRGBHex);
  };

  return createPortal(
    <dialog
      open
      ref={ref}
      className="color-popover"
      aria-label={t.ui.colorPicker}
      data-inspector="true"
      data-color-popover="true"
      style={placement}
    >
      <div className="color-popover-head">
        <span>{t.ui.colorPicker}</span>
        <button
          type="button"
          className="ui-icon-btn"
          onClick={onClose}
          aria-label={t.ui.closeColorPicker}
        >
          <X size={18} />
        </button>
      </div>
      <div
        ref={shadeRef}
        role="application"
        aria-roledescription="2D color slider"
        tabIndex={0}
        className="color-shade"
        aria-label={t.ui.satBrightPicker}
        aria-valuetext={`${Math.round(hsv.s * 100)} %, ${Math.round(hsv.v * 100)} %`}
        style={{ backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}
        onKeyDown={nudgeShade}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pickShade(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) pickShade(e);
        }}
      >
        <span
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: color }}
        />
      </div>
      <input
        type="range"
        className="accent-hue is-pure"
        aria-label={t.ui.huePicker}
        min={0}
        max={360}
        value={hsv.h}
        onChange={(e) => applyHsv({ ...hsv, h: Number(e.target.value) })}
      />
      <div className="color-code">
        <HexField color={color} onChange={applyHex} />
        {EyeDropper && (
          <button
            type="button"
            className="ui-btn"
            onClick={() => void pickFromScreen()}
            title={t.ui.pickFromScreen}
            aria-label={t.ui.pickFromScreen}
          >
            <Pipette size={18} />
          </button>
        )}
      </div>
      <div className="color-swatches">
        {PRESET_SWATCHES.map((swatch) => (
          <button
            key={swatch}
            type="button"
            className="swatch"
            aria-pressed={color.toLowerCase() === swatch}
            aria-label={t.ui.selectColor.replace('{color}', swatch)}
            onClick={() => applyHex(swatch)}
          >
            <span className="swatch-color" style={{ background: swatch }} />
          </button>
        ))}
      </div>
    </dialog>,
    document.body,
  );
};

const TRIGGER_CLASS = {
  choice: 'ui-btn choice',
  icon: 'ui-icon-btn',
  swatch: 'swatch',
} as const;

export const CustomColorPicker: React.FC<CustomColorPickerProps> = ({
  color,
  onChange,
  label,
  selected,
  variant = 'choice',
}) => {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const name = label ?? t.ui.ownColor;

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (e: MouseEvent) => {
      const target = e.target as Element;
      if (triggerRef.current?.contains(target) || target.closest('[data-color-popover]')) return;
      setIsOpen(false);
    };
    // En captura y sin dejarlo seguir: Escape cierra el selector, no la ventana que hay detrás.
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape, true);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape, true);
    };
  }, [isOpen]);

  const dot =
    variant === 'swatch' ? (
      <span
        className={`swatch-color ${selected ? '' : 'is-any'}`}
        style={selected ? { background: color } : undefined}
      />
    ) : (
      <span className="accent-dot" style={{ background: color }} />
    );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={TRIGGER_CLASS[variant]}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-pressed={selected}
        title={variant === 'icon' ? `${name} (${color.toUpperCase()})` : undefined}
        onClick={() => setIsOpen((open) => !open)}
      >
        {dot}
        {variant !== 'icon' && name}
      </button>
      {isOpen && (
        <ColorPopover
          color={color}
          triggerRef={triggerRef}
          onChange={onChange}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
};
