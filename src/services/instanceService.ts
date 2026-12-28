import { invoke } from '@tauri-apps/api/core';
import {
  getDatabaseProfiles,
  saveDatabaseProfile,
  deleteDatabaseProfile,
  type ProfileRecord,
} from './dbService';
import { uiText } from '../i18n/uiText';
import { DEV2_INSTANCE_ID } from '../config/serverPacks';

export interface GameInstance {
  id: string;
  name: string;
  mcVersion: string;
  loaderType: 'vanilla' | 'neoforge' | 'forge' | 'fabric' | 'quilt';
  loaderVersion?: string;
  icon: 'crystal' | 'cube' | 'sword' | 'feather' | 'flame' | 'shield';
  isOfficial?: boolean;
  disableOptimization?: boolean;
  gameDir?: string;
  importedSourceId?: string;
  minRamGb?: number;
  maxRamGb?: number;
  resolutionWidth?: number;
  resolutionHeight?: number;
  fullscreen?: boolean;
  preLaunchCommand?: string;
  wrapperCommand?: string;
  postExitCommand?: string;
  environmentVariables?: string;
  jvmArgs?: string;
  createdAt: number;
  lastPlayed?: number;
}

const INSTANCES_STORAGE_KEY = 'crystaltides_lite_instances_v1';
const ACTIVE_INSTANCE_ID_KEY = 'crystaltides_lite_active_instance_v1';
const DEV2_SEEDED_KEY = 'crystaltides_lite_dev2_seeded_v1';
const RAM_INHERIT_KEY = 'crystaltides_lite_ram_inherit_v1';

export const DEFAULT_OFFICIAL_INSTANCE: GameInstance = {
  id: 'crystaltides-smp',
  name: 'CrystalTides SMP (Oficial)',
  mcVersion: '1.21.1',
  loaderType: 'neoforge',
  loaderVersion: '21.1.268',
  icon: 'crystal',
  isOfficial: true,
  createdAt: 1700000000000,
};

export const DEFAULT_VANILLA_INSTANCE: GameInstance = {
  id: 'vanilla-clean',
  name: 'Minecraft Vanilla (Limpio)',
  mcVersion: '1.21.1',
  loaderType: 'vanilla',
  icon: 'cube',
  isOfficial: false,
  createdAt: 1700000000001,
};

export const DEFAULT_DEV2_INSTANCE: GameInstance = {
  id: DEV2_INSTANCE_ID,
  name: 'CrystalTides Dev 2',
  mcVersion: '1.21.1',
  loaderType: 'neoforge',
  loaderVersion: '21.1.268',
  icon: 'flame',
  isOfficial: false,
  createdAt: 1700000000002,
};

const INITIAL_INSTANCES = [
  DEFAULT_OFFICIAL_INSTANCE,
  DEFAULT_DEV2_INSTANCE,
  DEFAULT_VANILLA_INSTANCE,
];

/** SQLite no admite null en la RAM: 0 significa que la instancia hereda el ajuste global. */
const ramToDatabase = (ramGb?: number): number => (ramGb ?? 0) * 1024;

const toDatabaseProfile = (inst: GameInstance) => ({
  id: inst.id,
  name: inst.name,
  mc_version: inst.mcVersion,
  loader_type: inst.loaderType,
  loader_version: inst.loaderVersion,
  min_ram: ramToDatabase(inst.minRamGb),
  max_ram: ramToDatabase(inst.maxRamGb),
  game_dir: inst.gameDir,
  resolution_width: inst.resolutionWidth,
  resolution_height: inst.resolutionHeight,
  fullscreen: inst.fullscreen,
  pre_launch_command: inst.preLaunchCommand,
  wrapper_command: inst.wrapperCommand,
  post_exit_command: inst.postExitCommand,
  environment_variables: inst.environmentVariables,
  jvm_args: inst.jvmArgs,
  created_at: inst.createdAt,
  updated_at: inst.lastPlayed ?? inst.createdAt,
});

/**
 * Añade dev2 a quien ya tenía instancias. Solo una vez: si la borra, no vuelve a aparecer.
 */
const seedDev2Instance = async (instances: GameInstance[]): Promise<void> => {
  if (localStorage.getItem(DEV2_SEEDED_KEY)) return;
  if (!instances.some((i) => i.id === DEV2_INSTANCE_ID)) {
    await saveDatabaseProfile(toDatabaseProfile(DEFAULT_DEV2_INSTANCE));
    instances.push(DEFAULT_DEV2_INSTANCE);
  }
  localStorage.setItem(DEV2_SEEDED_KEY, '1');
};

/**
 * Las versiones anteriores guardaban 1/4 GB y fullscreen=false en las instancias de serie aunque
 * nadie los hubiera elegido. Se limpian una sola vez para que vuelvan a heredar el ajuste global.
 */
const clearFabricatedDefaults = async (profiles: ProfileRecord[]): Promise<void> => {
  if (localStorage.getItem(RAM_INHERIT_KEY)) return;
  const seeded = profiles.filter((p) => INITIAL_INSTANCES.some((i) => i.id === p.id));
  for (const p of seeded) {
    if (p.min_ram === 1024 && p.max_ram === 4096) {
      p.min_ram = 0;
      p.max_ram = 0;
    }
    if (p.fullscreen === false) p.fullscreen = undefined;
  }
  await Promise.all(seeded.map((p) => saveDatabaseProfile(p)));
  localStorage.setItem(RAM_INHERIT_KEY, '1');
};

/**
 * Reconcilia y sincroniza las instancias con la base de datos SQLite (crystaltides.db).
 */
export const syncInstancesWithDatabase = async (): Promise<GameInstance[]> => {
  try {
    const dbProfiles = await getDatabaseProfiles();
    if (dbProfiles && dbProfiles.length > 0) {
      await clearFabricatedDefaults(dbProfiles);
      const existingLocal = getSavedInstances();
      const mapped: GameInstance[] = dbProfiles.map((p) => {
        const prev = existingLocal.find((e) => e.id === p.id);
        const isOfficial = p.id === DEFAULT_OFFICIAL_INSTANCE.id;
        const needsOfficialLoaderUpgrade =
          isOfficial &&
          p.loader_type === 'neoforge' &&
          p.mc_version === '1.21.1' &&
          (!p.loader_version || p.loader_version === '21.1.65' || p.loader_version === '21.1.252');
        const resolvedLoaderVersion = needsOfficialLoaderUpgrade
          ? DEFAULT_OFFICIAL_INSTANCE.loaderVersion
          : p.loader_version;
        if (needsOfficialLoaderUpgrade && resolvedLoaderVersion) {
          void saveDatabaseProfile({
            ...p,
            loader_version: resolvedLoaderVersion,
            updated_at: Date.now(),
          });
        }
        return {
          id: p.id,
          name: p.name,
          mcVersion: p.mc_version,
          loaderType: (p.loader_type as GameInstance['loaderType']) || 'vanilla',
          loaderVersion: resolvedLoaderVersion,
          icon: prev?.icon ?? (isOfficial ? 'crystal' : 'cube'),
          isOfficial,
          gameDir: p.game_dir,
          importedSourceId: prev?.importedSourceId,
          minRamGb: p.min_ram ? Math.round(p.min_ram / 1024) : undefined,
          maxRamGb: p.max_ram ? Math.round(p.max_ram / 1024) : undefined,
          resolutionWidth: p.resolution_width ? Number(p.resolution_width) : undefined,
          resolutionHeight: p.resolution_height ? Number(p.resolution_height) : undefined,
          fullscreen: p.fullscreen ?? undefined,
          preLaunchCommand: p.pre_launch_command,
          wrapperCommand: p.wrapper_command,
          postExitCommand: p.post_exit_command,
          environmentVariables: p.environment_variables,
          jvmArgs: p.jvm_args,
          createdAt: p.created_at,
          lastPlayed: p.updated_at,
        };
      });
      await seedDev2Instance(mapped);
      localStorage.setItem(INSTANCES_STORAGE_KEY, JSON.stringify(mapped));
      return mapped;
    }

    // Si SQLite está vacío, sembramos las instancias iniciales
    const initial = [...INITIAL_INSTANCES];
    await Promise.all(initial.map((inst) => saveDatabaseProfile(toDatabaseProfile(inst))));
    localStorage.setItem(DEV2_SEEDED_KEY, '1');
    localStorage.setItem(RAM_INHERIT_KEY, '1');
    return initial;
  } catch (err) {
    console.warn('[InstanceService] Error sincronizando con SQLite, usando fallback:', err);
    return getSavedInstances();
  }
};

export const getSavedInstances = (): GameInstance[] => {
  try {
    const raw = localStorage.getItem(INSTANCES_STORAGE_KEY);
    if (!raw) {
      const initial = [...INITIAL_INSTANCES];
      localStorage.setItem(INSTANCES_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch (err) {
    console.warn('Error reading instances from localStorage:', err);
  }
  return [...INITIAL_INSTANCES];
};

export const saveInstances = (instances: GameInstance[]): void => {
  localStorage.setItem(INSTANCES_STORAGE_KEY, JSON.stringify(instances));
};

export const getActiveInstanceId = (): string => {
  return localStorage.getItem(ACTIVE_INSTANCE_ID_KEY) ?? DEFAULT_OFFICIAL_INSTANCE.id;
};

export const setActiveInstanceId = (id: string): void => {
  localStorage.setItem(ACTIVE_INSTANCE_ID_KEY, id);
};

export const resolveInstanceGameDir = async (instance: GameInstance): Promise<string> => {
  if (instance.gameDir && instance.gameDir.trim().length > 0) {
    return instance.gameDir;
  }
  const home: string = (await invoke('get_home_dir')) ?? '';
  const isWindows = typeof navigator !== 'undefined' && /win/i.test(navigator.userAgent);

  if (isWindows || home.includes('\\') || /^[a-zA-Z]:/.test(home)) {
    const cleanHome = home.replace(/\//g, '\\');
    if (instance.isOfficial) {
      return `${cleanHome}\\.crystaltides`;
    }
    return `${cleanHome}\\.crystaltides\\instances\\${instance.id}`;
  }

  const normalizedHome = home.replace(/\\/g, '/');
  if (instance.isOfficial) {
    return `${normalizedHome}/.crystaltides`;
  }
  return `${normalizedHome}/.crystaltides/instances/${instance.id}`;
};

export const createNewInstance = (data: {
  name: string;
  mcVersion: string;
  loaderType: 'vanilla' | 'neoforge' | 'forge' | 'fabric' | 'quilt';
  loaderVersion?: string;
  icon?: 'crystal' | 'cube' | 'sword' | 'feather' | 'flame' | 'shield';
  minRamGb?: number;
  maxRamGb?: number;
  resolutionWidth?: number;
  resolutionHeight?: number;
  fullscreen?: boolean;
  preLaunchCommand?: string;
  wrapperCommand?: string;
  postExitCommand?: string;
  environmentVariables?: string;
  jvmArgs?: string;
}): GameInstance => {
  const instances = getSavedInstances();
  const id = `inst-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const newInst: GameInstance = {
    id,
    name: data.name.trim() || uiText().instanceNamed.replace('{0}', String(data.mcVersion)),
    mcVersion: data.mcVersion,
    loaderType: data.loaderType,
    loaderVersion: data.loaderVersion,
    icon: data.icon ?? 'cube',
    isOfficial: false,
    minRamGb: data.minRamGb,
    maxRamGb: data.maxRamGb,
    resolutionWidth: data.resolutionWidth,
    resolutionHeight: data.resolutionHeight,
    fullscreen: data.fullscreen,
    preLaunchCommand: data.preLaunchCommand,
    wrapperCommand: data.wrapperCommand,
    postExitCommand: data.postExitCommand,
    environmentVariables: data.environmentVariables,
    jvmArgs: data.jvmArgs,
    createdAt: Date.now(),
  };

  instances.push(newInst);
  saveInstances(instances);
  setActiveInstanceId(id);

  saveDatabaseProfile({
    id,
    name: newInst.name,
    mc_version: newInst.mcVersion,
    loader_type: newInst.loaderType,
    loader_version: newInst.loaderVersion,
    min_ram: ramToDatabase(newInst.minRamGb),
    max_ram: ramToDatabase(newInst.maxRamGb),
    resolution_width: newInst.resolutionWidth,
    resolution_height: newInst.resolutionHeight,
    fullscreen: newInst.fullscreen,
    pre_launch_command: newInst.preLaunchCommand,
    wrapper_command: newInst.wrapperCommand,
    post_exit_command: newInst.postExitCommand,
    environment_variables: newInst.environmentVariables,
    jvm_args: newInst.jvmArgs,
    created_at: newInst.createdAt,
    updated_at: newInst.createdAt,
  }).catch((err) => console.warn('[InstanceService] Error async saving to SQLite:', err));

  return newInst;
};

export const updateInstance = (instance: GameInstance): void => {
  const instances = getSavedInstances();
  const idx = instances.findIndex((i) => i.id === instance.id);
  if (idx !== -1) {
    instances[idx] = instance;
  } else {
    instances.push(instance);
  }
  saveInstances(instances);

  saveDatabaseProfile({
    id: instance.id,
    name: instance.name,
    mc_version: instance.mcVersion,
    loader_type: instance.loaderType,
    loader_version: instance.loaderVersion,
    min_ram: ramToDatabase(instance.minRamGb),
    max_ram: ramToDatabase(instance.maxRamGb),
    game_dir: instance.gameDir,
    resolution_width: instance.resolutionWidth,
    resolution_height: instance.resolutionHeight,
    fullscreen: instance.fullscreen,
    pre_launch_command: instance.preLaunchCommand,
    wrapper_command: instance.wrapperCommand,
    post_exit_command: instance.postExitCommand,
    environment_variables: instance.environmentVariables,
    jvm_args: instance.jvmArgs,
    created_at: instance.createdAt,
    updated_at: Date.now(),
  }).catch((err) =>
    console.warn('[InstanceService] Error async saving instance update to SQLite:', err),
  );
};

export const removeInstance = (id: string): void => {
  if (id === DEFAULT_OFFICIAL_INSTANCE.id) {
    throw new Error(uiText().officialUndeletable);
  }
  const allInstances = getSavedInstances();
  const target = allInstances.find((i) => i.id === id);
  const instances = allInstances.filter((i) => i.id !== id);
  saveInstances(instances);
  deleteDatabaseProfile(id).catch((err) =>
    console.warn('[InstanceService] Error async deleting from SQLite:', err),
  );
  if (getActiveInstanceId() === id) {
    setActiveInstanceId(DEFAULT_OFFICIAL_INSTANCE.id);
  }

  const isInternal =
    !target?.gameDir ||
    target.gameDir.replace(/\\/g, '/').toLowerCase().includes('.crystaltides/instances/');

  if (isInternal) {
    invoke('delete_instance_dir', { instanceId: id }).catch((err) =>
      console.warn('[InstanceService] Error async deleting instance directory:', err),
    );
  }
};

export const duplicateInstance = (id: string): GameInstance => {
  const instances = getSavedInstances();
  const original = instances.find((i) => i.id === id);
  if (!original) {
    throw new Error(uiText().instanceNotFound);
  }
  return createNewInstance({
    name: `${original.name} (Copia)`,
    mcVersion: original.mcVersion,
    loaderType: original.loaderType,
    loaderVersion: original.loaderVersion,
    icon: original.icon,
    resolutionWidth: original.resolutionWidth,
    resolutionHeight: original.resolutionHeight,
    fullscreen: original.fullscreen,
    preLaunchCommand: original.preLaunchCommand,
    wrapperCommand: original.wrapperCommand,
    postExitCommand: original.postExitCommand,
    environmentVariables: original.environmentVariables,
    jvmArgs: original.jvmArgs,
  });
};
