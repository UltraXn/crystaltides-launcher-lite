import { describe, expect, it } from 'vitest';
import { createIconFromFile, getLoaderIcon, isCustomIcon } from './instanceIcon';

describe('instanceIcon', () => {
  it('distingue bloques, loaders e imágenes propias', () => {
    expect(getLoaderIcon('loader:fabric')).toBe('fabric');
    expect(getLoaderIcon('cube')).toBeNull();
    expect(isCustomIcon('data:image/webp;base64,AAAA')).toBe(true);
    expect(isCustomIcon('crystal')).toBe(false);
  });

  it('rechaza archivos que no son PNG, JPG o WebP', async () => {
    const svg = new File(['<svg/>'], 'icono.svg', { type: 'image/svg+xml' });
    await expect(createIconFromFile(svg)).rejects.toThrow();
  });
});
