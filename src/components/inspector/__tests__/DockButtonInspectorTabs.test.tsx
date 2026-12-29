import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import {
  DockButtonInspectorBgTab,
  DockButtonInspectorIconTab,
  DockButtonInspectorFxTab,
  DockButtonInspectorShapeTab,
  COLOR_PRESETS,
  EFFECT_OPTIONS,
} from '../DockButtonInspectorTabs';
import { DockButtonInspector } from '../../DockButtonInspector';
import { DEFAULT_DOCK_CONFIG, launcherActions } from '../../../store/launcherStore';

vi.mock('../../../utils/wallpaperStorage', () => ({
  saveDockPanoramaFile: vi.fn().mockResolvedValue({ url: 'file:///dock_pano.mp4', isVideo: true }),
  clearButtonMedia: vi.fn().mockResolvedValue(true),
  clearDockPanorama: vi.fn().mockResolvedValue(true),
}));

describe('DockButtonInspectorTabs Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockCustomization = {
    bgType: 'color' as const,
    bgColor: 'rgba(18, 22, 30, 0.92)',
    iconType: 'default' as const,
    iconScale: 1.2,
    specialEffect: 'rainbow_rgb' as const,
    customWidth: 120,
    customHeight: 60,
    hideLabel: false,
    borderRadius: 16,
    rotation: 5,
  };

  const mockDockConfig = {
    position: 'bottom' as const,
    layoutMode: 'dock' as const,
    showLabels: true,
    panoramaButtons: ['play', 'instances'] as any,
    dockBgType: 'video' as const,
    dockBgVideo: 'file:///dock_pano.mp4',
    borderRadius: 14,
    buttonOrder: ['instances', 'about', 'accounts', 'settings', 'launch'],
  } as any;

  const mockFreeDockConfig = {
    ...mockDockConfig,
    layoutMode: 'free_buttons' as const,
  };

  const bgProps = {
    onUpload: vi.fn(),
    onReset: vi.fn(),
    runTask: vi.fn((task: () => Promise<void>) => task()),
  };
  const iconProps = { showLabels: true, onUpload: vi.fn(), onReset: vi.fn() };

  describe('Presets Exportados', () => {
    it('incluye presets de color válidos', () => {
      expect(COLOR_PRESETS.length).toBeGreaterThan(0);
      expect(COLOR_PRESETS[0].label).toBe('Grafito');
    });

    it('incluye opciones de efectos visuales válidas', () => {
      expect(EFFECT_OPTIONS.length).toBeGreaterThan(0);
      expect(EFFECT_OPTIONS.some((e) => e.id === 'rainbow_rgb')).toBe(true);
    });
  });

  describe('DockButtonInspectorBgTab', () => {
    it('renderiza presets de color y permite seleccionar un preset', () => {
      const setCustomizationSpy = vi.spyOn(launcherActions, 'setDockButtonCustomization');

      render(
        <DockButtonInspectorBgTab
          buttonId="play"
          customization={mockCustomization}
          dockConfig={mockDockConfig}
          {...bgProps}
        />
      );

      const grafitoBtn = screen.getByText('Grafito');
      fireEvent.click(grafitoBtn);
      expect(setCustomizationSpy).toHaveBeenCalledWith(
        'play',
        expect.objectContaining({ bgType: 'color' })
      );
    });

    it('permite alternar el fondo panorámico compartido', () => {
      const togglePanoSpy = vi.spyOn(launcherActions, 'togglePanoramaButton');

      render(
        <DockButtonInspectorBgTab
          buttonId="play"
          customization={mockCustomization}
          dockConfig={mockDockConfig}
          {...bgProps}
        />
      );

      const panoBtn = screen.getByRole('checkbox', {
        name: 'Este botón muestra la imagen de la barra',
      });
      fireEvent.click(panoBtn);
      expect(togglePanoSpy).toHaveBeenCalledWith('play');
    });

    it('permite quitar fondo personalizado cuando existe', async () => {
      const setCustomizationSpy = vi.spyOn(launcherActions, 'setDockButtonCustomization');
      render(
        <DockButtonInspectorBgTab
          buttonId="play"
          customization={{ ...mockCustomization, bgType: 'image', bgImage: 'file:///image.png' }}
          dockConfig={mockDockConfig}
          {...bgProps}
        />
      );

      const removeBtn = screen.getByText('Quitar fondo');
      fireEvent.click(removeBtn);
      await waitFor(() => {
        expect(setCustomizationSpy).toHaveBeenCalledWith(
          'play',
          expect.objectContaining({ bgType: 'default' })
        );
      });
    });

    it('permite quitar el fondo panorámico de la barra', async () => {
      const clearDockBgSpy = vi.spyOn(launcherActions, 'clearDockBackground');
      const resetTransformSpy = vi.spyOn(launcherActions, 'resetDockBackgroundTransform');

      render(
        <DockButtonInspectorBgTab
          buttonId="play"
          customization={mockCustomization}
          dockConfig={mockDockConfig}
          {...bgProps}
        />
      );

      const removePanoBtn = screen.getByText('Quitar la imagen de la barra');
      fireEvent.click(removePanoBtn);

      await waitFor(() => {
        expect(clearDockBgSpy).toHaveBeenCalled();
        expect(resetTransformSpy).toHaveBeenCalled();
        expect(bgProps.runTask).toHaveBeenCalledWith(expect.any(Function), 'Imagen quitada');
      });
    });
  });

  describe('DockButtonInspectorIconTab', () => {
    it('permite alternar ocultar/mostrar icono y restablecer svg original', async () => {
      const setCustomizationSpy = vi.spyOn(launcherActions, 'setDockButtonCustomization');

      render(
        <DockButtonInspectorIconTab
          buttonId="play"
          customization={{ ...mockCustomization, customIconUrl: 'file:///icon.png' }}
          {...iconProps}
        />
      );

      const hideBtn = screen.getByRole('checkbox', { name: 'Mostrar icono' });
      fireEvent.click(hideBtn);
      expect(setCustomizationSpy).toHaveBeenCalledWith('play', { iconType: 'none' });

      const resetBtn = screen.getByText('Icono original');
      fireEvent.click(resetBtn);
      await waitFor(() => {
        expect(setCustomizationSpy).toHaveBeenCalledWith('play', {
          iconType: 'default',
          customIconUrl: undefined,
          customSvg: undefined,
        });
      });
    });

    it('permite ajustar la escala del icono mediante el slider', () => {
      const setCustomizationSpy = vi.spyOn(launcherActions, 'setDockButtonCustomization');
      render(
        <DockButtonInspectorIconTab
          buttonId="play"
          customization={mockCustomization}
          {...iconProps}
        />
      );

      const slider = screen.getByRole('slider');
      fireEvent.change(slider, { target: { value: '1.5' } });
      expect(setCustomizationSpy).toHaveBeenCalledWith('play', { iconScale: 1.5 });
    });

    it('permite ajustar la escala del icono hasta 5.0x mediante el slider', () => {
      const setCustomizationSpy = vi.spyOn(launcherActions, 'setDockButtonCustomization');
      render(
        <DockButtonInspectorIconTab
          buttonId="play"
          customization={mockCustomization}
          {...iconProps}
        />
      );

      const slider = screen.getByRole('slider');
      expect(slider.getAttribute('max')).toBe('5');
      fireEvent.change(slider, { target: { value: '5' } });
      expect(setCustomizationSpy).toHaveBeenCalledWith('play', { iconScale: 5 });
    });

    it('sin icono propio no ofrece volver al original', () => {
      render(
        <DockButtonInspectorIconTab
          buttonId="play"
          customization={mockCustomization}
          {...iconProps}
        />
      );
      expect(screen.queryByText('Icono original')).toBeNull();
    });
  });

  describe('DockButtonInspectorFxTab', () => {
    it('permite seleccionar un efecto especial de la lista', () => {
      const setCustomizationSpy = vi.spyOn(launcherActions, 'setDockButtonCustomization');
      render(
        <DockButtonInspectorFxTab
          buttonId="play"
          customization={mockCustomization}
          onReset={vi.fn()}
        />
      );

      const neonBtn = screen.getByText('Pulso luminoso');
      fireEvent.click(neonBtn);
      expect(setCustomizationSpy).toHaveBeenCalledWith('play', { specialEffect: 'neon_pulse' });
    });
  });

  describe('DockButtonInspectorShapeTab', () => {
    describe('Modo Barra Unificada (dock)', () => {
      it('la forma se cambia en la barra entera, sin rotación', () => {
        const setDockConfigSpy = vi.spyOn(launcherActions, 'setDockConfig');
        render(
          <DockButtonInspectorShapeTab
            buttonId="play"
            dockConfig={mockDockConfig}
            customization={mockCustomization}
          />
        );

        expect(
          screen.getByText('En barra unida, la forma se aplica a todos los botones')
        ).toBeDefined();
        expect(screen.getByText('104 px')).toBeDefined();
        expect(screen.queryByRole('slider', { name: /Rotación/ })).toBeNull();

        fireEvent.change(screen.getByRole('slider', { name: /Ancho por botón/ }), {
          target: { value: '100' },
        });
        expect(setDockConfigSpy).toHaveBeenCalledWith({ customSegmentWidth: 100 });
        fireEvent.change(screen.getByRole('slider', { name: /Bordes/ }), {
          target: { value: '24' },
        });
        expect(setDockConfigSpy).toHaveBeenCalledWith({ borderRadius: 24 });
      });

      it('permite restablecer forma completa de la barra', () => {
        const setDockConfigSpy = vi.spyOn(launcherActions, 'setDockConfig');
        render(
          <DockButtonInspectorShapeTab
            buttonId="play"
            dockConfig={{
              ...mockDockConfig,
              borderRadius: 30,
              customSegmentWidth: 150,
            }}
            customization={mockCustomization}
          />
        );

        const resetBarShapeBtn = screen.getByText('Restablecer forma');
        fireEvent.click(resetBarShapeBtn);
        expect(setDockConfigSpy).toHaveBeenCalledWith({
          borderRadius: DEFAULT_DOCK_CONFIG.borderRadius,
          customSegmentWidth: undefined,
          customDockHeight: undefined,
        });
      });
    });

    describe('Modo Botones Libres (free_buttons)', () => {
      it('cambia el tamaño, los bordes y la rotación de ese botón, y los restablece', () => {
        const setCustomizationSpy = vi.spyOn(launcherActions, 'setDockButtonCustomization');
        render(
          <DockButtonInspectorShapeTab
            buttonId="play"
            dockConfig={mockFreeDockConfig}
            customization={mockCustomization}
          />
        );
        expect(screen.getByText('120 px')).toBeDefined();
        expect(screen.getByText('60 px')).toBeDefined();

        const change = (name: RegExp, value: string) =>
          fireEvent.change(screen.getByRole('slider', { name }), { target: { value } });
        change(/Ancho/, '150');
        expect(setCustomizationSpy).toHaveBeenCalledWith('play', { customWidth: 150 });
        change(/Bordes/, '20');
        expect(setCustomizationSpy).toHaveBeenCalledWith('play', { borderRadius: 20 });
        change(/Rotación/, '-10');
        expect(setCustomizationSpy).toHaveBeenCalledWith('play', { rotation: -10 });

        fireEvent.click(screen.getByText('Restablecer forma'));
        expect(setCustomizationSpy).toHaveBeenCalledWith('play', {
          customWidth: undefined,
          customHeight: undefined,
          borderRadius: undefined,
          rotation: undefined,
        });
      });
    });
  });

  it('renderiza DockButtonInspector con overflow hidden en dialog y overscroll-behavior contain', () => {
    const { container } = render(
      <DockButtonInspector buttonId="play" onClose={vi.fn()} />
    );

    const dialog = container.querySelector<HTMLElement>('dialog[data-inspector="true"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.style.overflow).toBe('hidden');
    expect(dialog?.style.margin).toBe('0px');

    const scrollBody = container.querySelector<HTMLElement>('.hud-custom-scrollbar');
    expect(scrollBody).not.toBeNull();
    expect(scrollBody?.style.overscrollBehavior).toBe('contain');
  });
});
