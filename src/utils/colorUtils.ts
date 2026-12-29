export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export const hsvToRgb = (h: number, s: number, v: number): [number, number, number] => {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  };
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)];
};

export const rgbToHex = (r: number, g: number, b: number): string => {
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

const hueOf = (r: number, g: number, b: number, max: number, delta: number): number => {
  if (delta === 0) return 0;
  if (max === r) return ((g - b) / delta + (g < b ? 6 : 0)) * 60;
  if (max === g) return ((b - r) / delta + 2) * 60;
  return ((r - g) / delta + 4) * 60;
};

export const hexToHsv = (hexStr: string): Hsv => {
  let clean = hexStr.replace(/^#/, '').trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-f]{6}$/i.test(clean)) return { h: 215, s: 0.15, v: 0.95 };

  const r = Number.parseInt(clean.substring(0, 2), 16) / 255;
  const g = Number.parseInt(clean.substring(2, 4), 16) / 255;
  const b = Number.parseInt(clean.substring(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  return {
    h: Math.round(hueOf(r, g, b, max, delta)),
    s: max === 0 ? 0 : delta / max,
    v: max,
  };
};

/** Acento de cualquier tono con la misma viveza que los de fábrica. */
export const accentFromHue = (hue: number): string => rgbToHex(...hsvToRgb(hue, 0.41, 0.95));
