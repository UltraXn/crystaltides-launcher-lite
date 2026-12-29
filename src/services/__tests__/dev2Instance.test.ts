import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { getDatabaseProfiles, saveDatabaseProfile } from '../dbService';
import { resolveInstanceGameDir, syncInstancesWithDatabase } from '../instanceService';
import { syncOfficialModsForInstance } from '../modService';
import { ensureServerInList } from '../nbtService';
import { DEV2_INSTANCE_ID, getServerPack } from '../../config/serverPacks';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('../dbService', () => ({
  getDatabaseProfiles: vi.fn(),
  saveDatabaseProfile: vi.fn().mockResolvedValue(undefined),
  deleteDatabaseProfile: vi.fn().mockResolvedValue(undefined),
}));

const officialProfile = {
  id: 'crystaltides-smp',
  name: 'CrystalTides SMP (Oficial)',
  mc_version: '1.21.1',
  loader_type: 'neoforge',
  loader_version: '21.1.268',
  created_at: 1,
  updated_at: 1,
};

describe('instancia dev2', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('se siembra en una instalación nueva', async () => {
    vi.mocked(getDatabaseProfiles).mockResolvedValue([]);
    const ids = (await syncInstancesWithDatabase()).map((i) => i.id);
    expect(ids).toEqual(['crystaltides-smp', DEV2_INSTANCE_ID, 'vanilla-clean']);
  });

  it('se añade una sola vez a quien ya tenía instancias', async () => {
    vi.mocked(getDatabaseProfiles).mockImplementation(async () => [officialProfile] as never);

    const first = await syncInstancesWithDatabase();
    expect(first.map((i) => i.id)).toEqual(['crystaltides-smp', DEV2_INSTANCE_ID]);
    expect(saveDatabaseProfile).toHaveBeenCalledWith(
      expect.objectContaining({ id: DEV2_INSTANCE_ID, loader_version: '21.1.268' }),
    );

    // La base de datos ya no la trae: el usuario la borró
    const second = await syncInstancesWithDatabase();
    expect(second.map((i) => i.id)).toEqual(['crystaltides-smp']);
  });

  it('usa su propia carpeta, separada de la oficial', async () => {
    vi.mocked(getDatabaseProfiles).mockResolvedValue([]);
    vi.mocked(invoke).mockResolvedValue('C:\\Users\\test');
    const dev2 = (await syncInstancesWithDatabase()).find((i) => i.id === DEV2_INSTANCE_ID)!;
    expect(await resolveInstanceGameDir(dev2)).toBe(
      'C:\\Users\\test\\.crystaltides\\instances\\crystaltides-dev2',
    );
  });

  it('descarga su lista: jars a mods/ y zips verificados a resourcepacks/', async () => {
    const sha1 = '1234567890abcdef1234567890abcdef12345678';
    const manifestUrl = getServerPack(DEV2_INSTANCE_ID)!.manifestUrl;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { name: 'sodium.jar', download_url: 'https://mods-dev2.crystaltidessmp.net/s.jar', sha1 },
        { name: 'luces.zip', download_url: 'https://mods-dev2.crystaltidessmp.net/l.zip', sha1 },
      ],
    } as unknown as Response);
    vi.mocked(invoke).mockImplementation(async (cmd) =>
      cmd === 'get_home_dir' ? 'C:/Users/test' : cmd === 'file_exists' ? false : undefined,
    );

    const result = await syncOfficialModsForInstance('C:\\dev2', undefined, manifestUrl);

    expect(result.ok && result.entries.map((e) => e.filename)).toEqual(['sodium.jar']);
    expect(vi.mocked(global.fetch).mock.calls[0][0]).toBe(manifestUrl);
    expect(vi.mocked(global.fetch).mock.calls[0][1]?.headers).toBeUndefined();
    expect(invoke).toHaveBeenCalledWith('download_single_file', {
      url: 'https://mods-dev2.crystaltidessmp.net/l.zip',
      outputPath: 'C:/dev2/resourcepacks/luces.zip',
      expectedSha1: sha1,
    });
  });

  it('añade el servidor sin perder los que ya estaban', async () => {
    const existing = { name: 'Otro', ip: 'otro.net' };
    const { server } = getServerPack(DEV2_INSTANCE_ID)!;
    vi.mocked(invoke).mockResolvedValueOnce([existing]);
    await ensureServerInList('C:/dev2', server);
    expect(invoke).toHaveBeenLastCalledWith('save_servers_dat', {
      gameDir: 'C:/dev2',
      servers: [existing, server],
    });

    vi.mocked(invoke).mockClear().mockResolvedValueOnce([server]);
    await ensureServerInList('C:/dev2', server);
    expect(invoke).toHaveBeenCalledTimes(1);
  });
});
