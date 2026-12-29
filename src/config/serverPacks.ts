import type { ServerEntry } from '../services/nbtService';

/** Pack de mods propio de una instancia del servidor, distinto del oficial de Supabase. */
export interface ServerPack {
  /** JSON con la misma forma que `official_mods`. Los `.zip` van a resourcepacks/. */
  manifestUrl: string;
  server: ServerEntry;
}

export const DEV2_INSTANCE_ID = 'crystaltides-dev2';

const SERVER_PACKS: Partial<Record<string, ServerPack>> = {
  [DEV2_INSTANCE_ID]: {
    manifestUrl: 'https://mods-dev2.crystaltidessmp.net/manifest.json',
    server: { name: 'CrystalTides Dev 2', ip: 'dev2.crystaltidessmp.net' },
  },
};

export const getServerPack = (instanceId: string): ServerPack | undefined =>
  SERVER_PACKS[instanceId];
