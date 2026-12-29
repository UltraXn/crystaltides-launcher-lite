import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { AboutModal } from '../AboutModal';
import { APP_VERSION } from '../../../config/version';
import { useLauncherStore } from '../../../store/launcherStore';

describe('AboutModal Component', () => {
  beforeEach(() => {
    useLauncherStore.setState({
      activeModal: 'about',
      language: 'es',
    });
  });

  it('no renderiza nada cuando activeModal no es about', () => {
    useLauncherStore.setState({ activeModal: 'none' });
    const { container } = render(<AboutModal />);
    expect(container.firstChild).toBeNull();
  });

  it('muestra la versión, las especificaciones y los enlaces', () => {
    render(<AboutModal />);

    expect(screen.getByRole('heading', { name: 'Acerca de' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Reportar un error' }).getAttribute('href')).toBe(
      'https://crystaltidessmp.net/support',
    );
    expect(screen.getByText(`Versión ${APP_VERSION}`)).toBeDefined();
    expect(screen.getByText(/No es un producto oficial de Minecraft/i)).toBeDefined();
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Sistema',
      'Motor',
      'Webview',
      'Interfaz',
    ]);
    expect(screen.getByRole('link', { name: 'Discord oficial' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Sitio web' })).toBeDefined();
  });

  it('renderiza en inglés cuando el idioma activo es inglés', () => {
    useLauncherStore.setState({ language: 'en' });
    render(<AboutModal />);

    expect(screen.getByRole('heading', { name: 'About' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Report a bug' })).toBeDefined();
    expect(screen.getByText(/Not an official Minecraft product/i)).toBeDefined();
    expect(screen.getByRole('link', { name: 'Official Discord' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Website' })).toBeDefined();
  });

  it('cierra el modal al hacer clic en el botón de cerrar', () => {
    render(<AboutModal />);

    const closeButtons = screen.getAllByRole('button', { name: /Cerrar/i });
    // El segundo botón es el de la cabecera del card (.settings-card-close)
    fireEvent.click(closeButtons[1]);

    expect(useLauncherStore.getState().activeModal).toBe('none');
  });

  it('cierra el modal al pulsar en el overlay de fondo', () => {
    render(<AboutModal />);

    const closeButtons = screen.getAllByRole('button', { name: /Cerrar/i });
    // El primer botón es el backdrop del overlay
    fireEvent.click(closeButtons[0]);

    expect(useLauncherStore.getState().activeModal).toBe('none');
  });
});
