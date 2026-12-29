import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { syncPerformanceStackForInstance } from '../modService';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

describe('stack de rendimiento', () => {
  const originalFetch = globalThis.fetch;
  const KEY = 'ct_perf_stack_C:/inst';
  /** mods/ simulado: nombre de archivo -> true si lo gestiona el launcher */
  let disk: Map<string, boolean>;

  const online = (missing: string[] = []) =>
    vi.fn(async (url: string | URL | Request) => {
      const [, slug, mc] = /project\/([^/]+)\/.*game_versions=\["([^"]+)"\]/.exec(String(url))!;
      const files = [
        { primary: true, url: 'https://x/a.jar', filename: `${slug}-${mc}.jar`, hashes: { sha1: 'AB' } },
      ];
      const versions = missing.includes(slug) ? [] : [{ version_type: 'release', files }];
      return { ok: true, status: 200, json: async () => versions } as unknown as Response;
    });
  const offline = () => vi.fn().mockRejectedValue(new Error('sin red'));
  const sync = (mc = '1.21.1') => syncPerformanceStackForInstance('C:\\inst', mc, 'fabric');
  const jars = () => [...disk.keys()].sort();

  beforeEach(() => {
    localStorage.clear();
    disk = new Map();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(invoke).mockImplementation(async (cmd, args) => {
      if (cmd === 'get_home_dir') return 'C:/Users/test';
      if (cmd === 'list_instance_mods') return jars().map((filename) => ({ filename, official: disk.get(filename) }));
      if (cmd === 'sync_mods') {
        // Igual que mod_sync.rs: enlaza lo pedido y borra lo gestionado que ya no se pide
        const { modListJson } = args as { modListJson: string };
        const names = (JSON.parse(modListJson) as { filename: string }[]).map((e) => e.filename);
        for (const [name, managed] of disk) if (managed && !names.includes(name)) disk.delete(name);
        for (const name of names) disk.set(name, true);
      }
      return undefined;
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('reintenta los mods que no se pudieron consultar por falta de red', async () => {
    globalThis.fetch = offline();
    await sync();
    expect(jars()).toEqual([]);

    globalThis.fetch = online();
    await sync();
    expect(jars()).toHaveLength(6);
    expect(jars()).toContain('sodium-1.21.1.jar');
  });

  it('sustituye los mods al cambiar de versión de Minecraft y respeta los del usuario', async () => {
    disk.set('lithium-fabric-propio.jar', false);
    globalThis.fetch = online();
    await sync('1.21.1');
    await sync('1.21.4');
    expect(jars()).toContain('sodium-1.21.4.jar');
    expect(jars()).toContain('lithium-fabric-propio.jar');
    expect(jars().filter((n) => n.includes('1.21.1'))).toEqual([]);
    expect(jars().filter((n) => n.startsWith('lithium'))).toHaveLength(1);
  });

  it('conserva los ya instalados al completar uno que faltaba', async () => {
    const all = online();
    globalThis.fetch = vi.fn((url: string | URL | Request) =>
      String(url).includes('/lithium/') ? Promise.reject(new Error('sin red')) : all(url),
    );
    await sync();
    expect(jars()).toHaveLength(5);

    globalThis.fetch = online();
    await sync();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    expect(jars()).toHaveLength(6);
  });

  it('no vuelve a consultar lo instalado, lo que no existe ni lo que borró el usuario', async () => {
    globalThis.fetch = online(['modernfix']);
    await sync();
    disk.delete('sodium-1.21.1.jar');
    globalThis.fetch = online();
    await sync();
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(jars()).toHaveLength(4);
  });

  it('repara el registro antiguo, que daba por instalado lo que falló', async () => {
    localStorage.setItem(KEY, JSON.stringify(['sodium', 'lithium']));
    disk.set('sodium-fabric-0.5.jar', true);

    globalThis.fetch = offline();
    await sync();
    expect(jars()).toEqual(['sodium-fabric-0.5.jar']);

    globalThis.fetch = online();
    await sync();
    expect(jars()).toHaveLength(6);
    expect(jars()).toContain('sodium-1.21.1.jar');
  });
});
