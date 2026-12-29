/** Color de identidad: aguamarina. Cada persona puede cambiarlo en la personalización. */
export const DEFAULT_ACCENT = '#8fe3e0';

/** Color del botón de jugar, del progreso y del estado en línea. No sigue al acento. */
export const PLAY_GREEN = '#51e066';

/** Acento por defecto hasta la v0.1.4. Se guardaba aunque nadie lo hubiera elegido. */
export const LEGACY_DEFAULT_ACCENT = '#16a085';

const DARK_INK = '#041312';
const LIGHT_INK = '#ffffff';
const CARD_SURFACE = '#10151d';
const MIN_TEXT_CONTRAST = 4.5;

type Rgb = [number, number, number];

export const parseHex = (hex: string): Rgb | null => {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!match) return null;
  return [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
};

const toHex = (rgb: Rgb): string =>
  `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

const mix = (from: Rgb, to: Rgb, amount: number): Rgb => [
  from[0] + (to[0] - from[0]) * amount,
  from[1] + (to[1] - from[1]) * amount,
  from[2] + (to[2] - from[2]) * amount,
];

const luminance = (rgb: Rgb): number => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastRatio = (a: string, b: string): number => {
  const [first, second] = [parseHex(a), parseHex(b)];
  if (!first || !second) return 1;
  const [l1, l2] = [luminance(first), luminance(second)];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

/** Tinta que mejor se lee encima de un color. */
export const inkOn = (hex: string): string =>
  contrastRatio(DARK_INK, hex) >= contrastRatio(LIGHT_INK, hex) ? DARK_INK : LIGHT_INK;

/** Aclara un color solo lo necesario para que se lea como texto sobre las tarjetas. */
const readableOnCard = (rgb: Rgb): string => {
  for (let amount = 0; amount < 1; amount += 0.05) {
    const candidate = toHex(mix(rgb, [255, 255, 255], amount));
    if (contrastRatio(candidate, CARD_SURFACE) >= MIN_TEXT_CONTRAST) return candidate;
  }
  return LIGHT_INK;
};

/** Variables CSS que dependen del acento elegido. */
export const accentVariables = (hex: string): Record<string, string> => {
  const rgb = parseHex(hex) ?? (parseHex(DEFAULT_ACCENT) as Rgb);
  const primary = toHex(rgb);
  return {
    '--accent-primary': primary,
    '--accent-hover': toHex(mix(rgb, [255, 255, 255], 0.18)),
    '--accent-rgb': rgb.join(', '),
    '--accent-text': readableOnCard(rgb),
    '--on-accent': inkOn(primary),
  };
};
