import type { LauncherState } from '../store/launcherStore';
import {
  getElementDimensions,
  getEffectiveDockPosition,
} from './collisionSystem';

export function calculateEffectiveSocialsPosition(
  socPos: { x: number; y: number },
  dockConfig: LauncherState['dockConfig'],
): { x: number; y: number } {
  if (dockConfig.layoutMode !== 'dock') {
    return socPos;
  }

  const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
  const socDims = getElementDimensions('widget:socials', dockConfig);
  const halfSocW = socDims.width / 2;
  const halfSocH = socDims.height / 2;
  const socCenterXPx = (socPos.x / 100) * winW;
  const socCenterYPx = (socPos.y / 100) * winH;

  const currentDockPos = getEffectiveDockPosition(dockConfig);
  const dockDims = getElementDimensions('dock', dockConfig);
  const halfDockW = dockDims.width / 2;
  const halfDockH = dockDims.height / 2;
  const dockCenterXPx = (currentDockPos.x / 100) * winW;
  const dockCenterYPx = (currentDockPos.y / 100) * winH;

  const overlapsX = Math.abs(socCenterXPx - dockCenterXPx) < halfSocW + halfDockW + 4;
  const overlapsY = Math.abs(socCenterYPx - dockCenterYPx) < halfSocH + halfDockH + 4;

  if (overlapsX && overlapsY) {
    const dockBottomPx = dockCenterYPx + halfDockH;
    const safeY = Math.min(
      96,
      Math.max(94, Math.round(((dockBottomPx + halfSocH + 8) / winH) * 100 * 10) / 10),
    );
    return { x: socPos.x, y: safeY };
  }

  return socPos;
}

export function getWidgetCursor(isEditingHud: boolean, isDragging: boolean): string {
  if (!isEditingHud) return 'default';
  return isDragging ? 'grabbing' : 'grab';
}

/** Con holgura: versiones anteriores guardaban la posición de fábrica ligeramente corregida. */
export const isSamePosition = (a: { x: number; y: number }, b: { x: number; y: number }): boolean =>
  Math.abs(a.x - b.x) <= 2.5 && Math.abs(a.y - b.y) <= 2.5;

const EDGE_MARGIN = 24;

/**
 * Un widget que nadie ha movido se pega a su esquina con margen fijo; en cuanto
 * se arrastra, pasa a posicionarse por el porcentaje guardado de su centro.
 */
export const getWidgetPlacement = (
  pos: { x: number; y: number },
  defaultPos: { x: number; y: number },
  align: 'left' | 'center' | 'right',
): React.CSSProperties => {
  if (!isSamePosition(pos, defaultPos)) {
    return { left: `${pos.x}%`, top: `${pos.y}%`, transform: 'translate(-50%, -50%)' };
  }
  if (align === 'left') return { left: EDGE_MARGIN, bottom: EDGE_MARGIN };
  if (align === 'right') return { right: EDGE_MARGIN, bottom: EDGE_MARGIN };
  return { left: '50%', bottom: EDGE_MARGIN, transform: 'translateX(-50%)' };
};
