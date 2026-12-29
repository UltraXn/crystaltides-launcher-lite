import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import { useLauncherStore } from '../../../store/launcherStore';
import { ChoiceGroup } from '../ChoiceGroup';

const Sample = () => {
  const [value, setValue] = useState('a');
  return (
    <ChoiceGroup
      label="Prueba"
      value={value}
      options={[
        { value: 'a', label: 'Uno' },
        { value: 'b', label: 'Dos' },
      ]}
      onChange={setValue}
    />
  );
};

describe('animaciones de los selectores', () => {
  const animate = vi.fn();
  const settings = useLauncherStore.getState().settings;
  const setDisabled = (disableAnimations: boolean) =>
    act(() => useLauncherStore.setState({ settings: { ...settings, disableAnimations } }));

  beforeEach(() => {
    animate.mockClear();
    Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('getComputedStyle', () => ({ translate: 'none', width: '60px' }));
  });

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'animate');
    vi.unstubAllGlobals();
    setDisabled(false);
  });

  it('desliza la marca solo cuando cambia la opción', () => {
    render(<Sample />);
    fireEvent.click(screen.getByText('Uno'));
    expect(animate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Dos'));
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.contexts[0]).toBe(screen.getByText('Dos'));
  });

  it('no la desliza con las animaciones desactivadas', () => {
    setDisabled(true);
    render(<Sample />);
    fireEvent.click(screen.getByText('Dos'));
    expect(animate).not.toHaveBeenCalled();
    expect(screen.getByText('Dos').getAttribute('aria-pressed')).toBe('true');
  });

  it('la opción de Ajustes marca el documento para que el CSS apague el resto', () => {
    vi.unstubAllGlobals();
    render(<App />);
    const isOff = () => document.documentElement.hasAttribute('data-no-animations');
    expect(isOff()).toBe(false);
    setDisabled(true);
    expect(isOff()).toBe(true);
    setDisabled(false);
    expect(isOff()).toBe(false);
  });
});
