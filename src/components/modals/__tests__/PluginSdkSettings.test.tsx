import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { SettingsModal } from '../SettingsModal';
import { useLauncherStore, launcherActions } from '../../../store/launcherStore';
import { useModuleStore, initializeBuiltinModules } from '../../../modules';

describe('Plugin & Module SDK in SettingsModal', () => {
  beforeEach(() => {
    localStorage.clear();
    useModuleStore.setState({ modules: [] });
    initializeBuiltinModules();
    launcherActions.openModal('settings');
    useModuleStore.setState({
      enabledModuleIds: ['ct.nether-portal-calc', 'ct.community-hub'],
    });
  });

  it('permite alternar (activar/desactivar) módulos reactivamente en la interfaz', async () => {
    render(<SettingsModal />);
    fireEvent.click(screen.getByRole('button', { name: 'Extensiones' }));

    // Buscar botón de la Calculadora de Portales Nether
    const toggleButtons = screen.getAllByRole('button', { name: /Habilitado|Deshabilitado/i });
    expect(toggleButtons.length).toBeGreaterThanOrEqual(2);

    const firstToggle = toggleButtons[0];
    const initialText = firstToggle.textContent;

    // Hacer clic para conmutar
    fireEvent.click(firstToggle);

    await waitFor(() => {
      expect(firstToggle.textContent).not.toBe(initialText);
    });

    // Conmutar nuevamente
    fireEvent.click(firstToggle);

    await waitFor(() => {
      expect(firstToggle.textContent).toBe(initialText);
    });
  });

  it('permite desplegar el panel de agregar extensión e instalar una nueva extensión personalizada', async () => {
    render(<SettingsModal />);
    fireEvent.click(screen.getByRole('button', { name: 'Extensiones' }));

    const addBtn = screen.getByRole('button', { name: /Agregar Extensión/i });
    expect(addBtn).toBeDefined();

    // Abrir panel
    fireEvent.click(addBtn);

    expect(screen.getByText('Instalar Extensión (Plugin SDK)')).toBeDefined();

    // Llenar formulario rápido
    const nameInput = screen.getByPlaceholderText(/ej: Discord Oficial, Tienda, Mapa/i);
    fireEvent.change(nameInput, { target: { value: 'Mi Discord Oficial' } });

    const createBtn = screen.getByRole('button', { name: /Crear e Instalar Extensión/i });
    fireEvent.click(createBtn);

    // Verificar que se haya instalado y aparezca en la lista
    await waitFor(() => {
      expect(screen.getByText('Mi Discord Oficial')).toBeDefined();
      expect(screen.getByText('Personalizada')).toBeDefined();
    });
  });

  it('permite personalizar el botón en dock y desinstalar una extensión personalizada', async () => {
    render(<SettingsModal />);
    fireEvent.click(screen.getByRole('button', { name: 'Extensiones' }));

    const addBtn = screen.getByRole('button', { name: /Agregar Extensión/i });
    fireEvent.click(addBtn);

    const nameInput = screen.getByPlaceholderText(/ej: Discord Oficial, Tienda, Mapa/i);
    fireEvent.change(nameInput, { target: { value: 'Comunidad Pro' } });

    const createBtn = screen.getByRole('button', { name: /Crear e Instalar Extensión/i });
    fireEvent.click(createBtn);

    await waitFor(() => {
      expect(screen.getByText('Comunidad Pro')).toBeDefined();
    });

    // Encontrar botón "Personalizar Botón"
    const customizeBtns = screen.getAllByRole('button', { name: /Personalizar Botón/i });
    expect(customizeBtns.length).toBeGreaterThan(0);
    fireEvent.click(customizeBtns[0]);

    // Verificar que se disparó la acción para abrir el personalizador del dock
    expect(useLauncherStore.getState().customizingButtonId).toMatch(/^mod:/);

    // Desinstalar extensión
    const deleteBtns = screen.getAllByTitle(/Desinstalar y eliminar extensión/i);
    expect(deleteBtns.length).toBeGreaterThan(0);
    fireEvent.click(deleteBtns[0]);

    await waitFor(() => {
      expect(screen.queryByText('Comunidad Pro')).toBeNull();
    });
  }, 15000);
});
