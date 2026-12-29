import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ProfileRecord } from '../../services/dbService';

const { launchGame, refreshMicrosoftSession, listeners, db } = vi.hoisted(() => ({
  launchGame: vi.fn().mockResolvedValue(1234),
  refreshMicrosoftSession: vi.fn(),
  listeners: new Map<string, (event: { payload: unknown }) => void>(),
  db: { profiles: [] as unknown[] },
}));

vi.mock('../../services/launcherService', () => ({ launchGame, killGame: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => (cmd === 'get_home_dir' ? 'C:/Users/test' : null)),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    listeners.set(name, handler);
    return () => listeners.delete(name);
  }),
}));
vi.mock('../../services/microsoftAuthService', () => ({ refreshMicrosoftSession }));
vi.mock('../../services/dbService', () => ({
  getDatabaseAccounts: vi.fn().mockResolvedValue([]),
  saveDatabaseAccount: vi.fn().mockResolvedValue(undefined),
  setActiveDatabaseAccount: vi.fn().mockResolvedValue(undefined),
  getDatabaseProfiles: vi.fn(async () => structuredClone(db.profiles)),
  // Como SQLite: guarda una copia y sustituye la fila con el mismo id
  saveDatabaseProfile: vi.fn(async (profile: ProfileRecord) => {
    const others = (db.profiles as ProfileRecord[]).filter((p) => p.id !== profile.id);
    db.profiles = [...others, structuredClone(profile)];
  }),
  deleteDatabaseProfile: vi.fn().mockResolvedValue(undefined),
}));

const OFFICIAL_ID = 'crystaltides-smp';
const guest = { id: 'g', username: 'Test', uuid: 'u', type: 'guest' as const, lastUsed: 1 };

/** Vuelve a cargar los módulos conservando localStorage y la BD, como al reabrir el launcher. */
const restartLauncher = async () => {
  vi.resetModules();
  const instanceService = await import('../../services/instanceService');
  const instances = await instanceService.syncInstancesWithDatabase();
  const store = await import('../launcherStore');
  store.useLauncherStore.setState({ instances });
  const launchOptionsOf = (id: string) =>
    store.buildLaunchOptions(guest, instances.find((i) => i.id === id)!, 'C:/game');
  return { ...store, instances, launchOptionsOf };
};

describe('regresiones del store', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    db.profiles = [];
    launchGame.mockClear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('una instancia vanilla sigue siendo vanilla tras reiniciar y guardar un ajuste', async () => {
    const first = await restartLauncher();
    first.launcherActions.selectInstance('vanilla-clean');

    const second = await restartLauncher();
    expect(second.getLauncherState().settings.loaderType).toBe('vanilla');
    second.launcherActions.updateSettings({ discordRpc: false });

    const vanilla = second.getLauncherState().instances.find((i) => i.id === 'vanilla-clean')!;
    expect(vanilla.loaderType).toBe('vanilla');
    expect(vanilla.loaderVersion).toBeUndefined();
  });

  describe('RAM y pantalla completa heredadas', () => {
    it('la instancia oficial conserva los valores globales en el segundo arranque', async () => {
      await restartLauncher();
      const { useLauncherStore, launchOptionsOf } = await restartLauncher();
      useLauncherStore.setState((prev) => ({ settings: { ...prev.settings, fullscreen: true } }));

      expect(launchOptionsOf(OFFICIAL_ID)).toMatchObject({
        minRam: 4096,
        maxRam: 8192,
        fullscreen: true,
      });
    });

    it('repara una sola vez el 1/4 GB que guardaban las versiones anteriores', async () => {
      await restartLauncher();
      db.profiles = (db.profiles as ProfileRecord[]).map((p) => ({
        ...p,
        min_ram: 1024,
        max_ram: 4096,
        fullscreen: false,
      }));
      localStorage.setItem(
        'crystaltides_lite_settings_v1',
        JSON.stringify({ minRamGb: 4, maxRamGb: 6, fullscreen: true }),
      );
      localStorage.removeItem('crystaltides_lite_ram_inherit_v1');

      const repaired = await restartLauncher();
      expect(repaired.launchOptionsOf(OFFICIAL_ID)).toMatchObject({
        minRam: 4096,
        maxRam: 6144,
        fullscreen: true,
      });

      repaired.launcherActions.updateInstanceData(OFFICIAL_ID, { minRamGb: 1, maxRamGb: 4 });
      const chosen = await restartLauncher();
      expect(chosen.launchOptionsOf(OFFICIAL_ID)).toMatchObject({ minRam: 1024, maxRam: 4096 });
    });

    it('la RAM propia de una instancia no se contagia a las demás', async () => {
      await restartLauncher();
      const { launcherActions, launchOptionsOf } = await restartLauncher();
      launcherActions.updateInstanceData('vanilla-clean', { maxRamGb: 2 });
      launcherActions.selectInstance('vanilla-clean');
      launcherActions.selectInstance(OFFICIAL_ID);
      expect(launchOptionsOf(OFFICIAL_ID).maxRam).toBe(8192);
    });
  });

  it('cancelar durante la verificación de mods deja el launcher listo para jugar', async () => {
    let releaseFetch = () => {};
    const gate = new Promise<void>((resolve) => (releaseFetch = resolve));
    globalThis.fetch = vi.fn(async () => {
      await gate;
      return { ok: true, json: async () => [] } as unknown as Response;
    });
    const { launcherActions, getLauncherState } = await restartLauncher();

    const cancelled = launcherActions.startLaunchFlow();
    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    launcherActions.cancelLaunchFlow();
    releaseFetch();
    await cancelled;

    expect(getLauncherState().launch.status).toBe('IDLE');
    expect(launchGame).not.toHaveBeenCalled();

    await launcherActions.startLaunchFlow();
    expect(launchGame).toHaveBeenCalledTimes(1);
  });

  it('un fallo de mods que llega después de cancelar no abre el aviso', async () => {
    let failFetch = () => {};
    globalThis.fetch = vi.fn(
      () => new Promise<Response>((_, reject) => (failFetch = () => reject(new Error('sin red')))),
    );
    const { launcherActions, getLauncherState } = await restartLauncher();

    const cancelled = launcherActions.startLaunchFlow();
    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    launcherActions.cancelLaunchFlow();
    failFetch();
    await cancelled;

    expect(getLauncherState().modSyncPrompt).toBeNull();
    expect(getLauncherState().launch.status).toBe('IDLE');
  });

  it('cancelar mientras se renueva la sesión de Microsoft guarda el token y no lanza', async () => {
    let finishRefresh = () => {};
    refreshMicrosoftSession.mockReturnValue(
      new Promise((resolve) => {
        finishRefresh = () => resolve({ accessToken: 'a2', refreshToken: 'r2' });
      }),
    );
    const { useLauncherStore, launcherActions, getLauncherState } = await restartLauncher();
    useLauncherStore.setState({
      accounts: [{ ...guest, type: 'microsoft', refreshToken: 'r1' }],
      activeAccountId: guest.id,
    });

    const cancelled = launcherActions.startLaunchFlow();
    await vi.waitFor(() => expect(refreshMicrosoftSession).toHaveBeenCalled());
    launcherActions.cancelLaunchFlow();
    finishRefresh();
    await cancelled;

    expect(getLauncherState().launch.status).toBe('IDLE');
    expect(launchGame).not.toHaveBeenCalled();
    expect(getLauncherState().accounts[0].refreshToken).toBe('r2');
  });

  it('instalar Java sin lanzar el juego no bloquea el botón de jugar', async () => {
    const { launcherActions, getLauncherState } = await restartLauncher();
    const dispose = await launcherActions.setupTauriListeners();
    listeners.get('java-install-progress')!({ payload: { progress: 0.5 } });
    dispose();

    expect(getLauncherState().launch.status).toBe('IDLE');
  });

  describe('aviso de que falló la verificación de mods', () => {
    const launchWithFailedCheck = async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('sin red'));
      const store = await restartLauncher();
      await store.launcherActions.startLaunchFlow();
      expect(store.getLauncherState().modSyncPrompt).toEqual({ error: 'sin red' });
      return store;
    };

    it('«Reintentar» vuelve a verificar los mods y lanza el juego', async () => {
      const { launcherActions, getLauncherState } = await launchWithFailedCheck();
      globalThis.fetch = vi.fn(
        async () => ({ ok: true, json: async () => [] }) as unknown as Response,
      );

      launcherActions.retryModSyncAndLaunch();

      await vi.waitFor(() => expect(launchGame).toHaveBeenCalledTimes(1));
      expect(globalThis.fetch).toHaveBeenCalled();
      expect(getLauncherState().modSyncPrompt).toBeNull();
    });

    it('«Lanzar de todos modos» lanza el juego sin verificar los mods', async () => {
      const { launcherActions, getLauncherState } = await launchWithFailedCheck();
      vi.mocked(globalThis.fetch).mockClear();

      launcherActions.proceedLaunchWithoutModSync();

      await vi.waitFor(() => expect(launchGame).toHaveBeenCalledTimes(1));
      expect(globalThis.fetch).not.toHaveBeenCalled();
      expect(getLauncherState().modSyncPrompt).toBeNull();
    });
  });
});
