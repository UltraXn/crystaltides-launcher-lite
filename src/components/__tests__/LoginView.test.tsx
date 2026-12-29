import { describe, it, expect, beforeEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { LoginView } from '../LoginView';
import { launcherActions, useLauncherStore } from '../../store/launcherStore';

describe('LoginView Component', () => {
  beforeEach(() => {
    useLauncherStore.setState({
      language: 'es',
    });
  });

  it('ofrece entrar con apodo o con Microsoft y anuncia la cuenta de CrystalTides', () => {
    render(<LoginView />);

    expect(screen.getByRole('heading', { name: 'Entra a CrystalTides' })).toBeDefined();
    expect(screen.getByLabelText('Apodo')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Iniciar sesión con Microsoft' })).toBeDefined();

    const crystalTides = screen.getByRole('button', { name: /CrystalTides.*Próximamente/ });
    expect(crystalTides.hasAttribute('disabled')).toBe(true);
  });

  it('se traduce al cambiar el idioma del launcher', () => {
    render(<LoginView />);
    act(() => launcherActions.setLanguage('en'));
    expect(screen.getByRole('heading', { name: 'Sign in to CrystalTides' })).toBeDefined();
    expect(screen.getByLabelText('Nickname')).toBeDefined();
    expect(screen.getByText('Coming soon')).toBeDefined();

    act(() => launcherActions.setLanguage('es'));
    expect(screen.getByRole('heading', { name: 'Entra a CrystalTides' })).toBeDefined();
  });

  it('solo se puede cerrar si ya hay alguna cuenta a la que volver', () => {
    useLauncherStore.setState({ accounts: [], currentView: 'login' });
    render(<LoginView />);
    expect(screen.queryByRole('button', { name: 'Volver al Launcher' })).toBeNull();

    act(() =>
      useLauncherStore.setState({
        accounts: [{ id: 'a', username: 'Steve', type: 'guest', uuid: 'a', lastUsed: 1 }],
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Volver al Launcher' }));
    expect(useLauncherStore.getState().currentView).toBe('home');
  });

  it('muestra el estado de carga solo en el botón de Microsoft', () => {
    render(<LoginView />);
    const microsoft = screen.getByRole('button', { name: 'Iniciar sesión con Microsoft' });
    const enter = screen.getByRole('button', { name: 'Entrar' });
    expect(enter.hasAttribute('disabled')).toBe(false);

    fireEvent.click(microsoft);

    expect(microsoft.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Conectando con Microsoft…')).toBeDefined();
    expect(enter.textContent).toBe('Entrar');
    expect(enter.hasAttribute('disabled')).toBe(true);
  });
});
