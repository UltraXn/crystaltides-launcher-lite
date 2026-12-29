import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { HomeDock } from '../HomeDock';
import { CoordBadge } from '../common/CoordBadge';
import {
  resolveButtonBg,
  resolveStatusClass,
  resolveButtonCursor,
  resolveButtonZIndex,
  resolveAccountAvatarSrc,
  resolveButtonColor,
  resolveButtonBorder,
  getEffectClassName,
  resolveFreeButtonBorder,
} from '../../utils/homeDockUtils';
import { LAUNCH_WIDTH_RATIO } from '../../utils/collisionSystem';
import { useLauncherStore } from '../../store/launcherStore';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

describe('HomeDock Component & Helpers Suite', () => {
  describe('HomeDock Helper Functions', () => {
    it('resolveButtonBg resuelve fondos de color, imagen, launch y color personalizado', () => {
      // Color
      expect(
        resolveButtonBg({
          btnCustom: { bgType: 'color', bgColor: '#112233' },
          isLaunch: false,
          isRunning: false,
          isLaunching: false,
          startHoverBg: '#22c55e',
          startSubtleBg: '#15803d',
        }),
      ).toBe('#112233');

      // Imagen
      expect(
        resolveButtonBg({
          btnCustom: { bgType: 'image', bgImage: 'file:///pic.png' },
          isLaunch: false,
          isRunning: false,
          isLaunching: false,
          startHoverBg: '#22c55e',
          startSubtleBg: '#15803d',
        }),
      ).toContain('url(file:///pic.png)');

      // Launch running
      expect(
        resolveButtonBg({
          isLaunch: true,
          isRunning: true,
          isLaunching: false,
          startHoverBg: '#22c55e',
          startSubtleBg: '#15803d',
        }),
      ).toBe('#22c55e');

      // Launch idle
      expect(
        resolveButtonBg({
          isLaunch: true,
          isRunning: false,
          isLaunching: false,
          startHoverBg: '#22c55e',
          startSubtleBg: '#15803d',
        }),
      ).toBe('#15803d');

      // Custom color
      expect(
        resolveButtonBg({
          isLaunch: false,
          isRunning: false,
          isLaunching: false,
          startHoverBg: '#22c55e',
          startSubtleBg: '#15803d',
          customBtnColor: '#38bdf8',
        }),
      ).toBe('#38bdf818');

      // Fallback
      expect(
        resolveButtonBg({
          isLaunch: false,
          isRunning: false,
          isLaunching: false,
          startHoverBg: '#22c55e',
          startSubtleBg: '#15803d',
          fallbackBg: '#rgba(0,0,0,0.5)',
        }),
      ).toBe('#rgba(0,0,0,0.5)');
    });

    it('resolveStatusClass retorna la clase css adecuada según estado', () => {
      expect(resolveStatusClass(true, false)).toBe('running');
      expect(resolveStatusClass(false, true)).toBe('launching');
      expect(resolveStatusClass(false, false)).toBe('');
    });

    it('resolveButtonCursor gestiona cursores de arrastre en modo HUD', () => {
      expect(resolveButtonCursor(false, false)).toBe('pointer');
      expect(resolveButtonCursor(true, true)).toBe('grabbing');
      expect(resolveButtonCursor(true, false)).toBe('grab');
    });

    it('resolveButtonZIndex asigna el zIndex correcto según el contexto', () => {
      expect(resolveButtonZIndex(true, true)).toBe(990);
      expect(resolveButtonZIndex(false, true, true)).toBe(980);
      expect(resolveButtonZIndex(false, true)).toBe(940);
      expect(resolveButtonZIndex(false, false)).toBe(25);
    });

    it('resolveAccountAvatarSrc genera la URL del avatar de Minecraft o fallback nulo', () => {
      expect(resolveAccountAvatarSrc({ skinUrl: 'https://skin.png' } as any)).toBe(
        'https://skin.png',
      );
      expect(
        resolveAccountAvatarSrc({
          uuid: '11111111-2222-3333-4444-555555555555',
        } as any),
      ).toBe('https://mc-heads.net/avatar/11111111-2222-3333-4444-555555555555/48');
      expect(
        resolveAccountAvatarSrc({
          uuid: '00000000-0000-0000-0000-000000000000',
        } as any),
      ).toBeNull();
      expect(resolveAccountAvatarSrc(null)).toBeNull();
    });

    it('resolveButtonColor resuelve el color de contenido, launch o acento', () => {
      expect(resolveButtonColor({ contentColor: '#f43f5e' }, false, '#22c55e')).toBe('#f43f5e');
      expect(resolveButtonColor(null, true, '#22c55e')).toBe('#22c55e');
      expect(resolveButtonColor(null, false, '#22c55e', '#38bdf8')).toBe('#38bdf8');
      expect(resolveButtonColor(null, false, '#22c55e')).toBe('var(--text-secondary)');
    });

    it('resolveButtonBorder maneja bordes con color, imagen, acento y borde normal', () => {
      expect(resolveButtonBorder({ bgType: 'color', bgColor: '#112233' })).toBe(
        '1px solid #11223380',
      );
      expect(resolveButtonBorder({ bgType: 'image', bgImage: 'file:///pic.png' })).toBe(
        '1px solid rgba(255, 255, 255, 0.16)',
      );
      expect(resolveButtonBorder(null, '#38bdf8')).toBe('1px solid #38bdf880');
      expect(resolveButtonBorder(null, null, 'accent')).toContain('var(--border-accent');
      expect(resolveButtonBorder(null)).toBe('1px solid var(--hairline)');
    });

    it('getEffectClassName mapea efectos a clases CSS', () => {
      expect(getEffectClassName('rainbow_rgb')).toBe('btn-fx-rainbow-rgb');
      expect(getEffectClassName('neon_pulse')).toBe('btn-fx-neon-pulse');
      expect(getEffectClassName('glitch')).toBe('btn-fx-glitch');
      expect(getEffectClassName('hologram')).toBe('btn-fx-hologram');
      expect(getEffectClassName('fire')).toBe('btn-fx-fire');
      expect(getEffectClassName('')).toBe('');
    });

    it('CoordBadge muestra la posición y avisa si no cabe', () => {
      const { rerender } = render(<CoordBadge pos={{ x: 50, y: 80 }} isColliding={false} />);
      expect(screen.getByRole('status').textContent).toBe('X 50 % · Y 80 %');

      rerender(<CoordBadge pos={{ x: 50, y: 5 }} isColliding />);
      expect(screen.getByRole('status').textContent).toContain('No cabe ahí');
      expect(screen.getByRole('status').className).toContain('below');
    });

    it('resolveFreeButtonBorder solo marca en rojo el botón que choca', () => {
      const border = (edit: { isEditing: boolean; isSelected: boolean; isColliding: boolean }) =>
        resolveFreeButtonBorder(edit, null, '#00e5ff');
      expect(border({ isEditing: true, isSelected: true, isColliding: true })).toContain('--danger');
      expect(border({ isEditing: true, isSelected: true, isColliding: false })).toContain('solid');
      expect(border({ isEditing: true, isSelected: false, isColliding: false })).toContain('dashed');
      expect(border({ isEditing: false, isSelected: false, isColliding: false })).toBe(
        '1px solid #00e5ff80',
      );
    });
  });

  describe('HomeDock Component Render & Interactions', () => {
    beforeEach(() => {
      useLauncherStore.setState({
        currentView: 'home',
        isEditingHud: false,
        activeModal: 'none',
        selectedDockButtonId: null,
        dockConfig: {
          layoutMode: 'dock',
          position: 'bottom',
          activeButtons: ['launch', 'settings', 'instances', 'mods', 'accounts', 'about'],
          buttonOrder: ['launch', 'settings', 'instances', 'mods', 'accounts', 'about'],
          visibleButtons: ['launch', 'settings', 'instances', 'mods', 'accounts', 'about'],
          buttonScale: 1,
          showLabels: true,
          enableCollisionPush: true,
          buttonPositions: {
            launch: { x: 50, y: 85 },
            settings: { x: 30, y: 85 },
            instances: { x: 70, y: 85 },
          },
          customColors: {
            settings: '#38bdf8',
          },
          buttonCustomizations: {
            launch: {
              bgType: 'color',
              bgColor: '#22c55e',
              specialEffect: 'rainbow_rgb',
              customIconUrl: 'file:///icon.png',
            },
            settings: {
              bgType: 'image',
              bgImage: 'file:///btn.png',
              customSvg: '<svg viewBox="0 0 10 10"><path d="M0 0h10v10H0z"/></svg>',
            },
          },
        } as any,
        accentColor: '#00e5ff',
        accounts: [
          {
            id: 'acc-1',
            username: 'Hero',
            active: true,
            uuid: '12345678-1234-1234-1234-123456789abc',
          },
        ] as any,
        activeAccountId: 'acc-1',
        launch: {
          status: 'IDLE',
          progress: 0,
          message: 'Listo para jugar',
        },
      });
    });

    it('renderiza la barra Dock con los botones activos en modo dock', () => {
      render(<HomeDock />);
      expect(screen.getByRole('toolbar', { name: /Barra de botones del dock/i })).toBeDefined();
    });

    it('permite hacer click en los botones del dock', () => {
      render(<HomeDock />);

      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);

      for (const btn of buttons) {
        fireEvent.click(btn);
      }
    });

    it('renderiza handles de redimensionado y arrastre en modo de edición HUD con accentColor', () => {
      useLauncherStore.setState({
        isEditingHud: true,
        selectedDockButtonId: 'settings',
        accentColor: '#16A085',
      });
      render(<HomeDock />);

      expect(screen.getByTestId('dock-selection-frame')).toBeDefined();
      expect(
        screen.getByRole('button', { name: /Arrastra para cambiar ancho y alto de la barra/i }),
      ).toBeDefined();
    });

    it('oculta la etiqueta del botón cuando se redimensiona a dimensiones compactas en modo free_buttons', () => {
      useLauncherStore.setState({
        dockConfig: {
          ...useLauncherStore.getState().dockConfig,
          layoutMode: 'free_buttons',
          showLabels: true,
          buttonCustomizations: {
            settings: { customHeight: 50, customWidth: 50 },
          },
        },
      });

      render(<HomeDock />);
      expect(screen.queryByText(/Ajustes/i)).toBeNull();
    });

    it('muestra la etiqueta en modo dock unificado incluso si buttonCustomizations tiene dimensiones compactas de modo libre', () => {
      useLauncherStore.setState({
        dockConfig: {
          ...useLauncherStore.getState().dockConfig,
          layoutMode: 'dock',
          showLabels: true,
          buttonCustomizations: {
            settings: { customHeight: 50, customWidth: 50 },
          },
        },
      });

      render(<HomeDock />);
      expect(screen.getByText(/Ajustes/i)).toBeDefined();
    });

    it('renderiza en modo free_buttons flotante con posiciones individuales', () => {
      useLauncherStore.setState({
        dockConfig: {
          ...useLauncherStore.getState().dockConfig,
          layoutMode: 'free_buttons',
        },
      });

      render(<HomeDock />);
      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);

      fireEvent.click(buttons[0]);
    });

    it('maneja eventos de mousedown, arrastre y click derecho para abrir inspector', () => {
      useLauncherStore.setState({
        isEditingHud: true,
        dockConfig: {
          ...useLauncherStore.getState().dockConfig,
          layoutMode: 'free_buttons',
        },
      });

      render(<HomeDock />);
      const buttons = screen.getAllByRole('button');
      if (buttons.length > 0) {
        fireEvent.contextMenu(buttons[0]);
        fireEvent.mouseDown(buttons[0], { clientX: 100, clientY: 100 });
        fireEvent.mouseMove(window, { clientX: 150, clientY: 150 });
        fireEvent.mouseUp(window);
      }
      expect(useLauncherStore.getState().isEditingHud).toBe(true);
    });

    it('renderiza diferentes estados de ejecución del juego', () => {
      useLauncherStore.setState({
        launch: {
          status: 'RUNNING',
          progress: 100,
          message: '¡Minecraft en ejecución!',
        },
      });

      const { rerender } = render(<HomeDock />);
      expect(screen.getByRole('toolbar', { name: /Barra de botones del dock/i })).toBeDefined();

      useLauncherStore.setState({
        launch: {
          status: 'DOWNLOADING',
          progress: 45,
          message: 'Descargando librerías...',
        },
      });
      rerender(<HomeDock />);

      expect(screen.getByText(/^45\s%$/)).toBeDefined();
    });

    it('renderiza customSvg y customIconUrl y gestiona clicks y redimensionamiento en modo edición HUD', () => {
      useLauncherStore.setState({
        isEditingHud: true,
        selectedDockButtonId: 'launch',
        dockConfig: {
          ...useLauncherStore.getState().dockConfig,
          buttonCustomizations: {
            launch: {
              iconType: 'custom_svg',
              customSvg: '<svg data-testid="launch-svg"><path d="M0 0"/></svg>',
              customWidth: 110,
              customHeight: 55,
            },
            instances: {
              iconType: 'custom_image',
              customIconUrl: 'file:///custom_instance_icon.png',
            },
          },
        },
      });

      render(<HomeDock />);
      const customSvgBtn = screen.getByTestId('launch-svg');
      expect(customSvgBtn).toBeDefined();
      fireEvent.click(customSvgBtn);

      const instancesBtn = screen.getByRole('button', { name: /Instancias/i });
      expect(instancesBtn).toBeDefined();
      fireEvent.click(instancesBtn);

      // Probar corner resize handle (SE)
      const seHandle = screen.getByRole('button', {
        name: /arrastra para cambiar ancho y alto/i,
      });
      expect(seHandle).toBeDefined();
      fireEvent.mouseDown(seHandle, { clientX: 100, clientY: 100 });
      fireEvent.mouseMove(window, { clientX: 160, clientY: 150 });
      fireEvent.mouseUp(window);
    });

    it('selecciona el botón con un clic simple y abre el inspector con doble clic o clic derecho', () => {
      useLauncherStore.setState({
        isEditingHud: true,
        selectedDockButtonId: null,
        isButtonInspectorOpen: false,
        dockConfig: {
          ...useLauncherStore.getState().dockConfig,
          layoutMode: 'dock',
          showLabels: true,
        },
      });

      render(<HomeDock />);

      // Verificar que no existen botones anidados (HTML estricto y válido)
      const buttons = screen.getAllByRole('button');
      for (const btn of buttons) {
        expect(within(btn).queryAllByRole('button')).toHaveLength(0);
      }

      const settingsLabel = screen.getByText(/Ajustes/i);

      // 1. Clic simple -> Selecciona el botón, pero NO abre el inspector
      fireEvent.click(settingsLabel);
      expect(useLauncherStore.getState().selectedDockButtonId).toBe('settings');
      expect(useLauncherStore.getState().isButtonInspectorOpen).toBe(false);
      expect(screen.queryByRole('dialog', { name: /Opciones del botón/i })).toBeNull();

      // 2. Doble clic en el icono de Ajustes -> Abre inspector en pestaña "icon"
      const settingsIcon = screen.getByTestId('dock-icon-settings');
      expect(settingsIcon).toBeDefined();
      fireEvent.doubleClick(settingsIcon);

      expect(useLauncherStore.getState().selectedDockButtonId).toBe('settings');
      expect(useLauncherStore.getState().isButtonInspectorOpen).toBe(true);
      expect(screen.getByRole('dialog', { name: /Opciones del botón/i })).toBeDefined();
      expect(screen.getByText(/Tamaño del icono/i)).toBeDefined();

      // Cerrar inspector
      useLauncherStore.setState({ isButtonInspectorOpen: false, selectedDockButtonId: null });

      // 3. Clic derecho en el botón -> Abre directamente el inspector en pestaña "bg"
      fireEvent.contextMenu(settingsLabel);

      expect(useLauncherStore.getState().selectedDockButtonId).toBe('settings');
      expect(useLauncherStore.getState().isButtonInspectorOpen).toBe(true);
      expect(screen.getByRole('dialog', { name: /Opciones del botón/i })).toBeDefined();
      expect(screen.getByText(/Color de fondo/i)).toBeDefined();

      // Verificar nuevamente que no existen botones anidados
      const updatedButtons = screen.getAllByRole('button');
      for (const btn of updatedButtons) {
        expect(within(btn).queryAllByRole('button')).toHaveLength(0);
      }
    });

    it('restringe las dimensiones del dock en modo barra para que los botones nunca superen el límite permitido', () => {
      useLauncherStore.setState({
        dockConfig: {
          ...useLauncherStore.getState().dockConfig,
          layoutMode: 'dock',
          scale: 'normal',
          showLabels: true,
          customSegmentWidth: 500, // Valor desmedido fuera de límites
          customDockHeight: 400, // Valor desmedido fuera de límites
        },
      });

      render(<HomeDock />);
      const dock = screen.getByRole('toolbar', { name: /Barra de botones del dock/i });
      expect(dock).toBeDefined();

      // Los botones deben estar acotados al tope permitido (180px para normales y 130px de alto)
      const buttons = screen.getAllByRole('button');
      const firstButton = buttons[0];
      expect(firstButton).toBeDefined();
      expect(parseInt(firstButton.style.width, 10)).toBeLessThanOrEqual(Math.round(180 * LAUNCH_WIDTH_RATIO));
      expect(parseInt(firstButton.style.height, 10)).toBeLessThanOrEqual(130);
    });

    it('mantiene el inspector abierto tras mover la barra o hacer clic mientras se edita', () => {
      useLauncherStore.setState({
        isEditingHud: true,
        selectedDockButtonId: 'settings',
        isButtonInspectorOpen: true,
      });

      render(<HomeDock />);

      expect(useLauncherStore.getState().isButtonInspectorOpen).toBe(true);
      expect(screen.getByRole('dialog', { name: /Opciones del botón/i })).toBeDefined();

      const dock = screen.getByRole('toolbar', { name: /Barra de botones del dock/i });
      const settingsLabel = within(dock).getByText(/Ajustes/i);
      fireEvent.click(settingsLabel); // Botón de Ajustes

      // El inspector debe permanecer abierto
      expect(useLauncherStore.getState().isButtonInspectorOpen).toBe(true);
      expect(screen.getByRole('dialog', { name: /Opciones del botón/i })).toBeDefined();
    });

    it('oculta automáticamente el texto de un botón si su icono escala a un tamaño que cortaría las letras', () => {
      useLauncherStore.setState({
        dockConfig: {
          ...useLauncherStore.getState().dockConfig,
          layoutMode: 'dock',
          scale: 'normal',
          showLabels: true,
          buttonCustomizations: {
            launch: {
              iconScale: 3.9,
            },
            instances: {
              iconScale: 1.0,
            },
          },
        },
      });

      render(<HomeDock />);

      // El botón de instances (escala 1.0) debe mostrarse
      const instancesLabel = screen.queryByText(/Instancias/i);
      expect(instancesLabel).not.toBeNull();

      // El botón de launch (escala 3.9) debe ocultar su texto automáticamente
      const launchLabel = screen.queryByText(/Iniciar Juego|Lanzar/i);
      expect(launchLabel).toBeNull();
    });

    it('muestra las coordenadas de la barra solo mientras se arrastra', () => {
      useLauncherStore.setState({ isEditingHud: true });
      render(<HomeDock />);
      const dock = screen.getByRole('toolbar', { name: /Barra de botones del dock/i });
      expect(screen.queryByText(/^X \S+ % · Y \S+ %$/)).toBeNull();

      fireEvent.mouseDown(dock, { button: 0, clientX: 500, clientY: 500 });
      fireEvent.mouseMove(window, { clientX: 520, clientY: 480 });
      expect(screen.getByText(/^X \S+ % · Y \S+ %$/)).toBeDefined();

      fireEvent.mouseUp(window);
      expect(screen.queryByText(/^X \S+ % · Y \S+ %$/)).toBeNull();
    });
  });
});
