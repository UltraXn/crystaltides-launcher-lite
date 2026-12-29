import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLauncherState, launcherActions } from '../../../store/launcherStore';
import { UninstallerView } from '../../uninstaller/UninstallerView';
import { InstallerView } from '../InstallerView';
import type { SetupStep } from '../setup';

const tauri = vi.hoisted(() => ({
  invoke: vi.fn(),
  listen: vi.fn(),
  stopListening: vi.fn(),
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke: tauri.invoke }));
vi.mock('@tauri-apps/api/event', () => ({ listen: tauri.listen }));

const STEP_MS = 450;
let emitStep: (step: SetupStep) => void;

/** El comando de instalar o desinstalar anuncia `steps` y después termina o falla con `error`. */
const setupCommand = (steps: SetupStep[], error?: unknown) => () => {
  steps.forEach((step) => emitStep(step));
  return error === undefined ? Promise.resolve() : Promise.reject(error);
};

const mockCommands = (commands: Record<string, (args: unknown) => unknown>) =>
  tauri.invoke.mockImplementation((command: string, args: unknown) =>
    commands[command] ? commands[command](args) : Promise.resolve(null),
  );

const click = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const argsOf = (command: string) => tauri.invoke.mock.calls.filter(([name]) => name === command);

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { value: {}, configurable: true });
  tauri.listen.mockImplementation(
    async (_event: string, handler: (event: { payload: SetupStep }) => void) => {
      emitStep = (payload) => handler({ payload });
      return tauri.stopListening;
    },
  );
  launcherActions.setLanguage('es');
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('InstallerView', () => {
  const renderInstaller = () =>
    render(<InstallerView defaultInstallDir="C:\Users\ana\.crystaltides" onLaunchMain={vi.fn()} />);

  it('enseña cada paso del backend el tiempo justo para leerlo y después termina', async () => {
    mockCommands({
      perform_self_install: setupCommand(['folder', 'files', 'shortcuts', 'registry']),
    });
    renderInstaller();
    await click('Instalar');

    for (const [action, percent] of [
      ['Preparando la carpeta', '20'],
      ['Copiando los archivos', '45'],
      ['Creando los accesos directos', '70'],
      ['Registrando en Windows', '95'],
    ]) {
      expect(screen.getByRole('status').textContent).toBe(`${action}${percent}\u00a0%`);
      await wait(STEP_MS);
    }

    expect(screen.getByRole('heading').textContent).toBe('CrystalTides está listo');
    expect(screen.getByText('Instalado en C:/Users/ana/.crystaltides')).toBeDefined();
    expect(argsOf('perform_self_install')).toEqual([
      [
        'perform_self_install',
        { targetDir: 'C:/Users/ana/.crystaltides', createDesktopShortcut: true },
      ],
    ]);
    expect(tauri.stopListening).toHaveBeenCalledTimes(1);
  });

  it('deja el fallo a la vista, con su explicación, y permite reintentar', async () => {
    const message = 'Error al copiar: en uso por otro proceso. (os error 32)';
    mockCommands({
      perform_self_install: setupCommand(['folder', 'files'], { step: 'files', message }),
    });
    renderInstaller();
    await click('Instalar');
    await wait(STEP_MS * 2);

    expect(screen.getByRole('heading').textContent).toBe('No se pudo instalar');
    expect(screen.getByText('Se detuvo al copiar los archivos')).toBeDefined();
    expect(screen.getByRole('alert').textContent).toContain('CrystalTides está abierto');
    expect(screen.getByText(message)).toBeDefined();

    mockCommands({ perform_self_install: setupCommand(['folder']) });
    await click('Reintentar');
    await wait(STEP_MS);
    expect(screen.getByRole('heading').textContent).toBe('CrystalTides está listo');
  });

  it('tras un fallo, cambiar de carpeta vuelve al inicio con la carpeta nueva', async () => {
    let picked: string | null = null;
    mockCommands({
      perform_self_install: setupCommand(['folder'], { step: 'folder', message: 'No autorizado' }),
      pick_install_directory: () => Promise.resolve(picked),
    });
    renderInstaller();
    await click('Instalar');
    await wait(STEP_MS);

    await click('Cambiar carpeta'); // cancelado
    expect(screen.getByRole('heading').textContent).toBe('No se pudo instalar');

    picked = 'D:\\Juegos\\CrystalTides';
    await click('Cambiar carpeta');
    expect(screen.getByText('D:/Juegos/CrystalTides')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Instalar' })).toBeDefined();
  });

  it('el idioma elegido aquí es el que usará el launcher', async () => {
    renderInstaller();
    await click('Español');
    await click('English');

    expect(screen.getByText('Install location')).toBeDefined();
    expect(getLauncherState().language).toBe('en');
  });

  it('no instala sin aceptar los términos', () => {
    renderInstaller();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Acepto los Términos de uso' }));
    expect(screen.getByRole('button', { name: 'Instalar' }).hasAttribute('disabled')).toBe(true);
  });

  it('si no puede abrir el programa instalado, sigue en esta ventana', async () => {
    const onLaunchMain = vi.fn();
    mockCommands({
      perform_self_install: setupCommand(['folder']),
      launch_installed_app: () => Promise.reject('bloqueado por el antivirus'),
    });
    render(<InstallerView defaultInstallDir="C:/ct" onLaunchMain={onLaunchMain} />);
    await click('Instalar');
    await wait(STEP_MS);
    await click('Iniciar CrystalTides');
    await vi.waitFor(() => expect(onLaunchMain).toHaveBeenCalledTimes(1));
  });
});

describe('UninstallerView', () => {
  const steps: SetupStep[] = ['shortcuts', 'files', 'registry'];

  it('por defecto conserva los datos y dice dónde quedaron', async () => {
    mockCommands({ perform_self_uninstall: setupCommand(steps) });
    render(<UninstallerView installDir="C:\ct" />);
    await click('Desinstalar');
    await wait(STEP_MS * 3);

    expect(argsOf('perform_self_uninstall')[0][1]).toEqual({
      targetDir: 'C:\\ct',
      removeUserData: false,
    });
    expect(screen.getByText('Tus partidas, capturas y perfiles siguen en C:/ct')).toBeDefined();
  });

  it('sin conservar los datos no promete que los perfiles sigan ahí', async () => {
    mockCommands({ perform_self_uninstall: setupCommand(steps) });
    render(<UninstallerView installDir="C:/ct" />);
    fireEvent.click(screen.getByRole('checkbox'));
    await click('Desinstalar');
    await wait(STEP_MS * 3);

    expect(argsOf('perform_self_uninstall')[0][1]).toEqual({
      targetDir: 'C:/ct',
      removeUserData: true,
    });
    expect(screen.getByText('Tus partidas y capturas siguen en C:/ct')).toBeDefined();
  });

  it('distingue no haber tocado nada de que solo falte borrar el programa', async () => {
    mockCommands({
      perform_self_uninstall: setupCommand([], { step: null, message: 'Ruta no autorizada' }),
    });
    const { unmount } = render(<UninstallerView installDir="C:/ct" />);
    await click('Desinstalar');
    await wait(0);
    expect(screen.getByText('No se quitó nada')).toBeDefined();
    unmount();

    mockCommands({
      perform_self_uninstall: setupCommand(steps, { step: 'registry', message: 'Sin PowerShell' }),
    });
    render(<UninstallerView installDir="C:/ct" />);
    await click('Desinstalar');
    await wait(STEP_MS * 3);
    expect(screen.getByText('Falta borrar el programa')).toBeDefined();
    expect(screen.getByRole('alert').textContent).toContain('C:/ct/bin');
  });
});
