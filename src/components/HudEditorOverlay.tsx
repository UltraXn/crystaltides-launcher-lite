import React, { useEffect, useState } from 'react';
import {
  useLauncherStore,
  launcherActions,
  LauncherState,
  getLauncherState,
} from '../store/launcherStore';
import { getEffectiveHudSide } from '../utils/collisionSystem';
import { getHudPanelPlacement } from '../utils/panelPlacement';
import { HudEditorBar } from './hud/HudEditorBar';
import { AccentColorPanel } from './hud/AccentColorPanel';

const DOCK_PARTS = '.dock-segment, .home-unified-dock, .dock-resize-handle';

const useWindowSize = () => {
  const [size, setSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  useEffect(() => {
    const handleResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return size;
};

/** Sin barra unida, el panel ocupa el sitio que tendría debajo de ella. */
const getEditedSurface = (winHeight: number) =>
  document.querySelector('.home-unified-dock')?.getBoundingClientRect() ?? {
    top: winHeight / 2 - 59,
    bottom: winHeight / 2 + 59,
  };

export const HudEditorOverlay: React.FC = () => {
  const isEditingHud = useLauncherStore((s: LauncherState) => s.isEditingHud);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const accentColor = useLauncherStore((s: LauncherState) => s.accentColor);
  const selectedDockButtonId = useLauncherStore((s: LauncherState) => s.selectedDockButtonId);
  const win = useWindowSize();
  const [isColorOpen, setIsColorOpen] = useState(false);

  useEffect(() => {
    if (!isEditingHud || selectedDockButtonId) setIsColorOpen(false);
  }, [isEditingHud, selectedDockButtonId]);

  useEffect(() => {
    if (!isEditingHud) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'F8' || e.key === 'f8' || e.code === 'F8') {
        e.preventDefault();
        e.stopPropagation();
        launcherActions.setEditingHud(false);
        return;
      }
      if (e.key !== 'Escape') return;
      const state = getLauncherState();
      if (isColorOpen) setIsColorOpen(false);
      else if (state.isButtonInspectorOpen) launcherActions.setButtonInspectorOpen(false);
      else if (state.selectedDockButtonId) launcherActions.setSelectedDockButtonId(null);
      else launcherActions.setEditingHud(false);
    };

    const handleWindowMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-inspector], [data-color-toggle]')) return;
      setIsColorOpen(false);
      if (target.closest(DOCK_PARTS)) return;
      const state = getLauncherState();
      if (state.isButtonInspectorOpen) launcherActions.setButtonInspectorOpen(false);
      if (state.selectedDockButtonId) launcherActions.setSelectedDockButtonId(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleWindowMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleWindowMouseDown);
    };
  }, [isEditingHud, isColorOpen]);

  if (!isEditingHud) return null;

  const side = getEffectiveHudSide(dockConfig);

  const toggleColor = () => {
    launcherActions.setSelectedDockButtonId(null);
    setIsColorOpen((open) => !open);
  };

  return (
    <div className="hud-layer">
      <HudEditorBar
        dockConfig={dockConfig}
        accentColor={accentColor}
        side={side}
        isColorOpen={isColorOpen}
        onToggleColor={toggleColor}
      />
      {isColorOpen && (
        <AccentColorPanel
          placement={getHudPanelPlacement({
            anchorX: win.width / 2,
            surface: getEditedSurface(win.height),
            win,
            hudSide: side,
            gap: 13,
          })}
          onClose={() => setIsColorOpen(false)}
        />
      )}
    </div>
  );
};
