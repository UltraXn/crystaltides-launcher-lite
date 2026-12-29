import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { DockBackgroundAdjuster } from '../DockBackgroundAdjuster';
import { HudEditorBar } from '../HudEditorBar';
import {
  DEFAULT_DOCK_CONFIG,
  getLauncherState,
  useLauncherStore,
  type LauncherState,
} from '../../../store/launcherStore';
import { getHudPanelPlacement } from '../../../utils/panelPlacement';

describe('HUD Panels Suite', () => {
  beforeEach(() => {
    useLauncherStore.setState({ language: 'es', dockConfig: DEFAULT_DOCK_CONFIG });
  });

  it('DockBackgroundAdjuster encuadra la imagen y permite deshacerlo', () => {
    render(<DockBackgroundAdjuster />);
    expect(screen.queryByRole('button', { name: 'Restablecer encuadre' })).toBeNull();

    fireEvent.change(screen.getByRole('slider', { name: /Encuadre horizontal/ }), {
      target: { value: '70' },
    });
    expect(getLauncherState().dockConfig.dockBgPosX).toBe(70);

    fireEvent.click(screen.getByRole('button', { name: 'Restablecer encuadre' }));
    expect(getLauncherState().dockConfig.dockBgPosX).toBe(50);
  });

  describe('HudEditorBar', () => {
    const renderBar = (dockConfig: Partial<LauncherState['dockConfig']> = {}) => {
      const onToggleColor = vi.fn();
      render(
        <HudEditorBar
          dockConfig={{ ...DEFAULT_DOCK_CONFIG, ...dockConfig }}
          accentColor="#8fe3e0"
          side="top"
          isColorOpen={false}
          onToggleColor={onToggleColor}
        />,
      );
      return onToggleColor;
    };

    it('cambia el modo, el tamaño, el texto y la posición de la barra', () => {
      renderBar();
      fireEvent.click(screen.getByRole('button', { name: 'Compacto' }));
      fireEvent.click(screen.getByRole('button', { name: 'Sin texto' }));
      fireEvent.click(screen.getByRole('button', { name: 'Abajo' }));
      expect(getLauncherState().dockConfig).toMatchObject({
        scale: 'compact',
        showLabels: false,
        positionPreset: 'bottom',
      });

      fireEvent.click(screen.getByRole('button', { name: 'Botones libres' }));
      expect(getLauncherState().dockConfig.layoutMode).toBe('free_buttons');
    });

    it('con los botones sueltos no ofrece posiciones de la barra', () => {
      renderBar({ layoutMode: 'free_buttons' });
      expect(screen.queryByRole('button', { name: 'Abajo' })).toBeNull();
    });

    it('abre el panel de color', () => {
      const onToggleColor = renderBar();
      fireEvent.click(screen.getByRole('button', { name: 'Color' }));
      expect(onToggleColor).toHaveBeenCalledTimes(1);
    });
  });

  describe('getHudPanelPlacement', () => {
    const win = { width: 1280, height: 720 };

    it('se abre debajo de lo que edita y sin salirse por los lados', () => {
      const placement = getHudPanelPlacement({
        anchorX: 40,
        surface: { top: 200, bottom: 310 },
        win,
        hudSide: 'top',
      });
      expect(placement).toEqual({ left: 24, width: 640, top: 320, maxHeight: 376 });
    });

    it('se abre encima cuando debajo no cabe', () => {
      const placement = getHudPanelPlacement({
        anchorX: 640,
        surface: { top: 520, bottom: 630 },
        win,
        hudSide: 'top',
      });
      expect(placement).toEqual({ left: 320, width: 640, bottom: 210, maxHeight: 384 });
    });
  });
});
