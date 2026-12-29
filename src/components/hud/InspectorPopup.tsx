import React, { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DockButtonId } from '../../store/launcherStore';
import type { HudPlacementSide } from '../../utils/collisionSystem';
import { getHudPanelPlacement } from '../../utils/panelPlacement';
import { DockButtonInspector, type InspectorTab } from '../DockButtonInspector';

export interface InspectorPopupProps {
  buttonId: DockButtonId;
  initialTab: InspectorTab;
  hudSide: HudPlacementSide;
  /** Lo que se edita: la barra entera o el botón suelto. */
  surfaceRef: React.RefObject<HTMLElement | null>;
  buttonRefs: React.RefObject<Record<string, HTMLButtonElement | null>>;
  onClose: () => void;
}

/**
 * Panel de un botón, centrado en él. El centro se mide al abrir y no mientras se
 * arrastran los deslizadores: si siguiera al botón, el tirador se escaparía del cursor.
 */
export const InspectorPopup: React.FC<InspectorPopupProps> = ({
  buttonId,
  initialTab,
  hudSide,
  surfaceRef,
  buttonRefs,
  onClose,
}) => {
  const [placement, setPlacement] = useState<React.CSSProperties>();

  useLayoutEffect(() => {
    const button = buttonRefs.current[buttonId];
    const surface = surfaceRef.current ?? button;
    if (!surface) return;

    let anchorX = 0;
    const place = () => {
      const { top, bottom } = surface.getBoundingClientRect();
      const win = { width: window.innerWidth, height: window.innerHeight };
      setPlacement(getHudPanelPlacement({ anchorX, surface: { top, bottom }, win, hudSide }));
    };
    const recenter = () => {
      const box = (button ?? surface).getBoundingClientRect();
      anchorX = box.left + box.width / 2;
      place();
    };

    recenter();
    window.addEventListener('resize', recenter);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    observer?.observe(surface);
    return () => {
      window.removeEventListener('resize', recenter);
      observer?.disconnect();
    };
  }, [buttonId, hudSide, surfaceRef, buttonRefs]);

  return createPortal(
    <DockButtonInspector
      key={`${buttonId}-${initialTab}`}
      buttonId={buttonId}
      initialTab={initialTab}
      placement={placement}
      onClose={onClose}
    />,
    document.body,
  );
};
