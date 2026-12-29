export const BLOCK_ICONS = ['cube', 'sword', 'shield', 'crystal', 'flame', 'feather'] as const;
export const LOADER_ICONS = ['neoforge', 'fabric', 'forge', 'quilt'] as const;

/** Los nombres se conservan de versiones anteriores para no migrar instancias guardadas. */
export type BlockIcon = (typeof BLOCK_ICONS)[number];
export type LoaderIcon = (typeof LOADER_ICONS)[number];
export type CustomIcon = `data:image/${string}`;
export type InstanceIcon = BlockIcon | `loader:${LoaderIcon}` | CustomIcon;

export const isCustomIcon = (icon: string): icon is CustomIcon => icon.startsWith('data:image/');

export const getLoaderIcon = (icon: string): string | null =>
  icon.startsWith('loader:') ? icon.slice('loader:'.length) : null;

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ICON_PX = 112;

/** Recorta el centro de la imagen en cuadrado y la reduce para guardarla con la instancia. */
export const createIconFromFile = async (file: File): Promise<CustomIcon> => {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
    throw new Error('unsupported image');
  }
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = ICON_PX;
  canvas.height = ICON_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    ICON_PX,
    ICON_PX,
  );
  bitmap.close();
  return canvas.toDataURL('image/webp', 0.9) as CustomIcon;
};
