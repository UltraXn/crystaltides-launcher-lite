import type { CSSProperties } from 'react';
import type { HudPlacementSide } from './collisionSystem';

const PANEL_WIDTH = 640;
const WINDOW_MARGIN = 24;
/** Alto con el que caben todas las pestañas sin desplazarse. */
const COMFORTABLE_HEIGHT = 240;
const BELOW_HEADER = 64;
/** Espacio reservado en el lado en que está la barra de edición. */
const BELOW_EDIT_BAR = 126;
const ABOVE_EDIT_BAR = 146;

interface HudPanelPlacementInput {
  /** Centro horizontal deseado, en píxeles de ventana. */
  anchorX: number;
  /** Borde superior e inferior de lo que se está editando. */
  surface: { top: number; bottom: number };
  win: { width: number; height: number };
  hudSide: HudPlacementSide;
  gap?: number;
}

/** Coloca un panel del editor bajo lo que edita, o encima si debajo no cabe. */
export const getHudPanelPlacement = ({
  anchorX,
  surface,
  win,
  hudSide,
  gap = 10,
}: HudPanelPlacementInput): CSSProperties => {
  const width = Math.min(PANEL_WIDTH, win.width - WINDOW_MARGIN * 2);
  const maxLeft = win.width - WINDOW_MARGIN - width;
  const left = Math.max(WINDOW_MARGIN, Math.min(maxLeft, Math.round(anchorX - width / 2)));

  const topInset = hudSide === 'top' ? BELOW_EDIT_BAR : BELOW_HEADER;
  const bottomInset = hudSide === 'bottom' ? ABOVE_EDIT_BAR : WINDOW_MARGIN;
  const roomAbove = surface.top - gap - topInset;
  const roomBelow = win.height - surface.bottom - gap - bottomInset;

  if (roomBelow >= COMFORTABLE_HEIGHT || roomBelow >= roomAbove) {
    return { left, width, top: surface.bottom + gap, maxHeight: roomBelow };
  }
  return { left, width, bottom: win.height - surface.top + gap, maxHeight: roomAbove };
};
