import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeDock } from '../HomeDock';
import { launcherActions, useLauncherStore } from '../../store/launcherStore';

describe('DockLayoutTransition', () => {
  const animate = vi.fn(() => ({}) as Animation);
  const settings = useLauncherStore.getState().settings;

  beforeEach(() => {
    animate.mockClear();
    Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 100, 120, 100),
    );
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    launcherActions.setLayoutMode('dock');
  });

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'animate');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    useLauncherStore.setState({ settings });
    launcherActions.setLayoutMode('dock');
  });

  it('no anima al abrir, solo al cambiar entre barra unida y botones libres', () => {
    const { container } = render(<HomeDock />);
    expect(animate).not.toHaveBeenCalled();

    act(() => launcherActions.setLayoutMode('free_buttons'));
    expect(animate).toHaveBeenCalledWith(
      expect.objectContaining({ translate: ['0px 0px', '0px 0px'], scale: ['1 1', '1 1'] }),
      expect.objectContaining({ fill: 'backwards' }),
    );
    expect(container.querySelector('.dock-bar-ghost')).not.toBeNull();

    animate.mockClear();
    act(() => launcherActions.setLayoutMode('dock'));
    expect(animate).toHaveBeenCalled();
    expect(screen.getByRole('toolbar', { name: /Barra de botones del dock/i })).toBeDefined();
  });

  it('respeta la opción de desactivar las animaciones', () => {
    useLauncherStore.setState({ settings: { ...settings, disableAnimations: true } });
    render(<HomeDock />);
    act(() => launcherActions.setLayoutMode('free_buttons'));
    expect(animate).not.toHaveBeenCalled();
  });
});
