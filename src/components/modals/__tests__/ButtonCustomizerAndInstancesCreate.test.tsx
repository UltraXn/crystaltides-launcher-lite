import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { ButtonCustomizerModal } from '../ButtonCustomizerModal';
import { InstancesCreateTab } from '../InstancesCreateTab';
import { useLauncherStore, launcherActions } from '../../../store/launcherStore';
import { getTranslation } from '../../../i18n';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn().mockImplementation((cmd) => {
    if (cmd === 'get_home_dir') return Promise.resolve('C:\\Users\\Default');
    return Promise.resolve('ok');
  }),
}));

vi.mock('../../../services/minecraftMetadataService', () => ({
  fetchLoaderVersionsForLoader: vi.fn().mockImplementation((_loader, _mc, betas) => {
    if (betas) return Promise.resolve(['21.1.252-beta', '21.1.252']);
    return Promise.resolve(['21.1.252', '21.1.65']);
  }),
  installLoader: vi.fn().mockResolvedValue('¡Loader instalado!'),
  resolveBaseMinecraftVersion: vi.fn((v: string) => v || '1.21.1'),
}));

vi.mock('../../../services/javaService', () => ({
  getJavaVersionForMinecraft: vi.fn().mockReturnValue(21),
  ensureJava: vi.fn().mockResolvedValue('C:\\Java\\bin\\javaw.exe'),
}));

describe('ButtonCustomizerModal & InstancesCreateTab Suite', () => {
  beforeEach(() => {
    useLauncherStore.setState({
      activeModal: 'customizer' as any,
      selectedDockButtonId: 'instances',
      accentColor: '#38bdf8',
      dockConfig: {
        borderRadius: 14,
        scale: 1,
        showLabels: true,
        buttonCustomizations: {},
        panoramaButtons: [],
      } as any,
    });
  });

  const mockT = getTranslation('es');

  describe('InstancesCreateTab', () => {
    it('muestra la RAM global mientras no se elija otra y no la fija al guardar', () => {
      useLauncherStore.setState((prev) => ({ settings: { ...prev.settings, maxRamGb: 6 } }));
      const createInstanceSpy = vi.spyOn(launcherActions, 'createInstance');
      render(<InstancesCreateTab availableVersions={[]} onCancel={vi.fn()} t={mockT} />);

      expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('6');
      fireEvent.change(screen.getByPlaceholderText('Ej. Servidor Vanilla...'), {
        target: { value: 'Sin RAM propia' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Crear Instancia' }));

      const created = createInstanceSpy.mock.lastCall![0];
      expect(created.name).toBe('Sin RAM propia');
      expect(created.maxRamGb).toBeUndefined();
    });

    it('renderiza el formulario y cancela al presionar cancelar', () => {
      const handleCancel = vi.fn();
      render(
        <InstancesCreateTab
          availableVersions={['1.21.1', '1.20.4']}
          onCancel={handleCancel}
          t={mockT}
        />,
      );

      const cancelBtn = screen
        .getAllByRole('button')
        .find((b) => b.textContent?.includes('Cancelar'));
      expect(cancelBtn).toBeDefined();
      if (cancelBtn) {
        fireEvent.click(cancelBtn);
        expect(handleCancel).toHaveBeenCalled();
      }
    });

    it('permite completar el formulario con opciones avanzadas y enviarlo', () => {
      const handleCancel = vi.fn();
      const createInstanceSpy = vi.spyOn(launcherActions, 'createInstance');

      const { container } = render(
        <InstancesCreateTab
          availableVersions={['1.21.1', '1.20.4']}
          onCancel={handleCancel}
          t={mockT}
        />,
      );

      // Escribir nombre
      const nameInput = screen.getByLabelText('Nombre');
      fireEvent.change(nameInput, { target: { value: 'Mi Instancia Moddeada' } });

      fireEvent.click(screen.getByRole('button', { name: 'Resolución de la ventana' }));
      fireEvent.click(screen.getByRole('button', { name: '1080p' }));
      fireEvent.change(screen.getByLabelText('Memoria RAM'), { target: { value: '8' } });

      // Enviar formulario directamente
      const form = container.querySelector('form');
      expect(form).not.toBeNull();
      if (form) {
        fireEvent.submit(form);
      }

      expect(createInstanceSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Mi Instancia Moddeada',
          maxRamGb: 8,
          resolutionWidth: 1920,
          resolutionHeight: 1080,
        }),
      );
      expect(handleCancel).toHaveBeenCalled();
    });

    it('soporta enviar formulario con nombre vacío generando nombre automático', () => {
      const handleCancel = vi.fn();
      const createInstanceSpy = vi.spyOn(launcherActions, 'createInstance');

      const { container } = render(
        <InstancesCreateTab availableVersions={[]} onCancel={handleCancel} t={mockT} />,
      );

      const form = container.querySelector('form');
      if (form) {
        fireEvent.submit(form);
      }

      expect(createInstanceSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          mcVersion: '1.21.1',
          loaderType: 'neoforge',
        }),
      );
      expect(handleCancel).toHaveBeenCalled();
    });

    it('permite alternar inclusión de versiones beta e instalar loader directamente', async () => {
      const handleCancel = vi.fn();

      render(
        <InstancesCreateTab availableVersions={['1.21.1']} onCancel={handleCancel} t={mockT} />,
      );

      // Check that loader version label is present
      expect(screen.getByText('Versión de NeoForge')).toBeDefined();

      // Check beta checkbox
      const betaCheckbox = screen.getByLabelText(/Incluir versiones beta/i);
      expect(betaCheckbox).toBeDefined();
      fireEvent.click(betaCheckbox);

      // Check install button
      const installBtn = await screen.findByRole('button', { name: 'Instalar ahora' });
      await waitFor(() => {
        expect((installBtn as HTMLButtonElement).disabled).toBe(false);
      });
      fireEvent.click(installBtn);

      await waitFor(() => {
        expect(
          screen.getAllByText(/Loader instalado/i).length,
        ).toBeGreaterThan(0);
      });
    });
  });

  describe('ButtonCustomizerModal', () => {
    it('renderiza el modal cuando está abierto y permite cerrarlo', () => {
      const handleClose = vi.fn();
      render(<ButtonCustomizerModal isOpen={true} buttonId="instances" onClose={handleClose} />);

      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);

      const closeBtn = buttons.find(
        (b) =>
          b.getAttribute('title')?.includes('Cerrar') ||
          b.textContent?.includes('Cerrar') ||
          b.getAttribute('aria-label')?.includes('Cerrar'),
      );
      if (closeBtn) {
        fireEvent.click(closeBtn);
        expect(handleClose).toHaveBeenCalled();
      }
    });

    it('permite alternar entre pestañas del personalizador', () => {
      render(<ButtonCustomizerModal isOpen={true} buttonId="instances" onClose={vi.fn()} />);

      for (const name of ['Forma', 'Efectos', 'Icono', 'Fondo']) {
        fireEvent.click(screen.getByRole('tab', { name }));
        expect(screen.getByRole('tab', { name }).getAttribute('aria-selected')).toBe('true');
      }
    });

    it('permite cerrar el modal con tecla Escape', () => {
      const handleClose = vi.fn();
      const { container } = render(
        <ButtonCustomizerModal isOpen={true} buttonId="instances" onClose={handleClose} />,
      );

      const overlay = container.querySelector('.papyrus-modal-overlay');
      expect(overlay).not.toBeNull();
      if (overlay) {
        fireEvent.keyDown(overlay, { key: 'Escape' });
        expect(handleClose).toHaveBeenCalled();
      }
    });

    it('permite copiar SVG original al portapapeles en la pestaña de Icono', () => {
      Object.assign(navigator, {
        clipboard: {
          writeText: vi.fn().mockResolvedValue(undefined),
        },
      });

      render(<ButtonCustomizerModal isOpen={true} buttonId="instances" onClose={vi.fn()} />);

      fireEvent.click(screen.getByRole('tab', { name: 'Icono' }));
      fireEvent.click(screen.getByRole('button', { name: 'SVG propio' }));
      fireEvent.click(screen.getByRole('button', { name: 'Copiar el SVG original' }));
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringMatching(/^<svg[\s\S]*<\/svg>$/),
      );
    });

    it('muestra el botón de subir imagen y campo de URL sin texturas predefinidas en modo Imagen', () => {
      render(<ButtonCustomizerModal isOpen={true} buttonId="instances" onClose={vi.fn()} />);

      const imgTypeBtn = screen.getByRole('button', { name: 'Imagen' });
      fireEvent.click(imgTypeBtn);

      expect(screen.getByRole('button', { name: 'Subir imagen' })).toBeTruthy();
      expect(screen.getByLabelText('O pega el enlace de una imagen')).toBeTruthy();
      expect(screen.queryByText(/Texturas predefinidas/i)).toBeNull();
    });

    it('muestra el botón de subir vídeo y campo de URL sin vídeos predefinidos en modo Vídeo', () => {
      render(<ButtonCustomizerModal isOpen={true} buttonId="instances" onClose={vi.fn()} />);

      const videoTypeBtn = screen.getByRole('button', { name: 'Vídeo' });
      fireEvent.click(videoTypeBtn);

      expect(screen.getByRole('button', { name: 'Subir vídeo' })).toBeTruthy();
      expect(screen.getByLabelText('O pega el enlace de un vídeo')).toBeTruthy();
      expect(screen.getByRole('slider', { name: /Opacidad del vídeo/i })).toBeTruthy();
      expect(screen.queryByText(/Vídeos animados predefinidos/i)).toBeNull();
    });
  });
});
