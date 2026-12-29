import { invoke } from '@tauri-apps/api/core';
import type { BlockIcon } from '../utils/instanceIcon';

type Textures = Record<string, string>;

/** Verde de llanura: Minecraft guarda el césped en gris y lo tiñe según el bioma. */
const GRASS_TINT = '#91BD59';
const TEXEL = 16;
const EDGE = 48;
const HALF_WIDTH = EDGE * Math.cos(Math.PI / 6);

const createCanvas = (size: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
};

const loadImage = async (base64: string): Promise<HTMLImageElement> => {
  const image = new Image();
  image.src = `data:image/png;base64,${base64}`;
  await image.decode();
  return image;
};

/** Cara de 16×16; de las texturas animadas toma solo el primer fotograma. */
const loadFace = async (base64: string, tint?: string): Promise<HTMLCanvasElement> => {
  const image = await loadImage(base64);
  const [canvas, ctx] = createCanvas(TEXEL);
  const draw = () =>
    ctx.drawImage(image, 0, 0, image.width, image.width, 0, 0, TEXEL, TEXEL);
  draw();
  if (tint) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, TEXEL, TEXEL);
    ctx.globalCompositeOperation = 'destination-in';
    draw();
  }
  return canvas;
};

const loadBlockFaces = async (icon: BlockIcon, t: Textures) => {
  if (icon === 'cube') {
    const top = await loadFace(t.grass_block_top, GRASS_TINT);
    const side = await loadFace(t.grass_block_side);
    const overlay = await loadFace(t.grass_block_side_overlay, GRASS_TINT);
    side.getContext('2d')?.drawImage(overlay, 0, 0);
    return { top, side };
  }
  if (icon === 'feather') {
    return { top: await loadFace(t.snow), side: await loadFace(t.grass_block_snow) };
  }
  const single = { sword: 'oak_planks', shield: 'cobblestone', crystal: 'diamond_block', flame: 'magma' };
  const face = await loadFace(t[single[icon]]);
  return { top: face, side: face };
};

const composeBlock = async (icon: BlockIcon, textures: Textures): Promise<string> => {
  const { top, side } = await loadBlockFaces(icon, textures);
  const [canvas, ctx] = createCanvas(EDGE * 2);
  const w = HALF_WIDTH / TEXEL;
  const h = EDGE / 2 / TEXEL;
  const drawFace = (face: HTMLCanvasElement, matrix: DOMMatrix2DInit, shade: number) => {
    ctx.setTransform(matrix);
    ctx.drawImage(face, 0, 0);
    ctx.fillStyle = `rgba(0, 0, 0, ${shade})`;
    ctx.fillRect(0, 0, TEXEL, TEXEL);
  };
  drawFace(top, { a: w, b: h, c: -w, d: h, e: EDGE, f: 0 }, 0);
  drawFace(side, { a: w, b: h, c: 0, d: h * 2, e: EDGE - HALF_WIDTH, f: EDGE / 2 }, 0.2);
  drawFace(side, { a: w, b: -h, c: 0, d: h * 2, e: EDGE, f: EDGE }, 0.4);
  return canvas.toDataURL();
};

let texturesRequest: Promise<Textures> | null = null;
const blockCache = new Map<BlockIcon, Promise<string | null>>();

const requestTextures = (): Promise<Textures> => {
  texturesRequest ??= invoke<Textures | null>('read_block_textures')
    .then((textures) => textures ?? {})
    .catch(() => ({}));
  return texturesRequest;
};

const renderBlock = async (icon: BlockIcon): Promise<string | null> => {
  const textures = await requestTextures();
  if (Object.keys(textures).length === 0) {
    // Aún no se ha descargado Minecraft: se vuelve a intentar la próxima vez que se pida.
    texturesRequest = null;
    blockCache.delete(icon);
    return null;
  }
  return composeBlock(icon, textures).catch(() => null);
};

/** Imagen del bloque con las texturas del Minecraft instalado, o `null` si no hay ninguno. */
export const getBlockImage = (icon: BlockIcon): Promise<string | null> => {
  const cached = blockCache.get(icon);
  if (cached) return cached;
  const request = renderBlock(icon);
  blockCache.set(icon, request);
  return request;
};
