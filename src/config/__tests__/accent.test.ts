import { describe, expect, it } from 'vitest';
import { ACCENT_PRESETS } from '../../store/launcherStore';
import { accentVariables, contrastRatio, DEFAULT_ACCENT, inkOn } from '../accent';

const CARD = '#10151d';

describe('acento', () => {
  it('usa aguamarina como primer color de la paleta', () => {
    expect(ACCENT_PRESETS[0].hex).toBe(DEFAULT_ACCENT);
  });

  it.each([...ACCENT_PRESETS.map((p) => p.hex), '#000000', '#0a1a6b', '#ffffff', '#7f0000'])(
    'mantiene legible el texto con %s',
    (hex) => {
      const vars = accentVariables(hex);
      expect(contrastRatio(vars['--on-accent'], vars['--accent-primary'])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--accent-text'], CARD)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('cambia la tinta según el fondo', () => {
    expect(inkOn('#ffffff')).toBe('#041312');
    expect(inkOn('#0a1a6b')).toBe('#ffffff');
  });

  it('cae en aguamarina si el valor guardado no es un color', () => {
    expect(accentVariables('roto')['--accent-primary']).toBe(DEFAULT_ACCENT);
  });
});
