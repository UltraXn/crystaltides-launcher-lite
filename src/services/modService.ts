import { invoke } from '@tauri-apps/api/core';
import { applyBinaryPatch } from './deltaPatchService';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config/supabase';
import { uiText } from '../i18n/uiText';

export interface ModItem {
  name: string;
  download_url: string;
  sha1: string;
  patch_url?: string;
  base_sha1?: string;
}

export interface LocalModInfo {
  filename: string;
  size_bytes: number;
  enabled: boolean;
  official: boolean;
}

export interface SyncModEntry {
  source: string;
  filename: string;
}

export type OfficialModsResult = { ok: true; mods: ModItem[] } | { ok: false; error: string };

export type SyncOfficialModsResult =
  | { ok: true; entries: SyncModEntry[] }
  | { ok: false; error: string };

const fetchModList = async (
  url: string,
  headers?: Record<string, string>,
): Promise<OfficialModsResult> => {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const errMsg = uiText().modHttpError.replace('{0}', String(res.status)).replace('{1}', String(res.statusText || uiText().modServerError));
      console.warn(`[ModSync] Mod list returned ${errMsg}`);
      return { ok: false, error: errMsg };
    }

    const data: unknown = await res.json();
    if (!Array.isArray(data)) {
      return { ok: false, error: uiText().badModResponse };
    }
    return { ok: true, mods: data as ModItem[] };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.warn('[ModSync] Error fetching official mods:', errMsg);
    return { ok: false, error: errMsg };
  }
};

/**
 * Consulta la lista de mods oficiales del servidor desde Supabase REST API
 */
export const fetchOfficialServerMods = (): Promise<OfficialModsResult> =>
  fetchModList(
    `${SUPABASE_URL}/rest/v1/official_mods?select=name,download_url,sha1,patch_url,base_sha1`,
    {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
  );

const isResourcePack = (m: ModItem): boolean => /^[^\\/:]+\.zip$/i.test(m.name ?? '');

const downloadResourcePacks = async (gameDir: string, packs: ModItem[]): Promise<void> => {
  const packsDir = `${gameDir.replace(/\\/g, '/')}/resourcepacks`;
  await Promise.all(
    packs.map(async (p) => {
      const outputPath = `${packsDir}/${p.name}`;
      if (await invoke<boolean>('file_exists', { path: outputPath })) return;
      await invoke('download_single_file', {
        url: p.download_url,
        outputPath,
        expectedSha1: p.sha1,
      });
    }),
  );
};

/**
 * Sincroniza mods oficiales en una instancia:
 * 1. Descarga a ~/.crystaltides/virtual_library/{sha1}.jar
 * 2. Crea hardlinks en {gameDir}/mods/{name}
 * 3. Limpia mods antiguos del manifiesto
 */
export const syncOfficialModsForInstance = async (
  gameDir: string,
  onProgress?: (msg: string, pct: number) => void,
  manifestUrl?: string,
): Promise<SyncOfficialModsResult> => {
  onProgress?.(uiText().verifyingMods, 10);
  const remoteResult = manifestUrl
    ? await fetchModList(manifestUrl)
    : await fetchOfficialServerMods();

  if (!remoteResult.ok) {
    return { ok: false, error: remoteResult.error };
  }

  const remoteMods = remoteResult.mods.filter((m) => !isResourcePack(m));
  const resourcePacks = remoteResult.mods.filter(isResourcePack);
  if (remoteMods.length === 0) {
    onProgress?.('Mods verificados (sin actualizaciones pendientes).', 100);
    return { ok: true, entries: [] };
  }

  try {
    const homeDir: string = (await invoke('get_home_dir')) || '';
    const normalizedHome = homeDir.replace(/\\/g, '/');
    const virtualLib = `${normalizedHome}/.crystaltides/virtual_library`;
    const targetModsDir = `${gameDir.replace(/\\/g, '/')}/mods`;

    onProgress?.(uiText().scanningModCache, 25);

    const downloadItems: Array<{ name: string; url: string; sha1: string }> = [];
    const syncEntries: Array<{ source: string; filename: string }> = [];

    const processedResults = await Promise.all(
      remoteMods.map(async (m) => {
        if (!m.name || !m.download_url || !m.sha1) return null;
        const sha1Lower = m.sha1.toLowerCase().trim();
        const virtualFileName = `${sha1Lower}.jar`;
        const sourceVirtualPath = `${virtualLib}/${virtualFileName}`;

        // Smart Delta Patching: si el servidor provee delta patch y tenemos el JAR base, intentamos parchear
        if (m.patch_url && m.base_sha1) {
          const baseVirtualPath = `${virtualLib}/${m.base_sha1.toLowerCase().trim()}.jar`;
          const patchTempPath = `${virtualLib}/temp_${sha1Lower}.patch`;
          try {
            const baseExists = await invoke<boolean>('file_exists', {
              path: baseVirtualPath,
            }).catch(() => false);
            if (baseExists) {
              onProgress?.(uiText().downloadingDelta.replace('{0}', String(m.name)), 35);
              await invoke('download_single_file', {
                url: m.patch_url,
                outputPath: patchTempPath,
              });
              onProgress?.(uiText().applyingDelta.replace('{0}', String(m.name)), 38);
              await applyBinaryPatch(baseVirtualPath, patchTempPath, sourceVirtualPath, sha1Lower);
              return {
                downloadItem: null,
                syncEntry: { source: sourceVirtualPath, filename: m.name },
              };
            }
          } catch (patchErr) {
            console.warn(
              `[DeltaPatch] Fallo al aplicar delta patch a ${m.name}, usando descarga completa:`,
              patchErr,
            );
          } finally {
            await invoke('delete_file', { path: patchTempPath }).catch(() => {});
          }
        }

        return {
          downloadItem: {
            name: virtualFileName,
            url: m.download_url,
            sha1: sha1Lower,
          },
          syncEntry: {
            source: sourceVirtualPath,
            filename: m.name,
          },
        };
      }),
    );

    for (const item of processedResults) {
      if (!item) continue;
      if (item.downloadItem) {
        downloadItems.push(item.downloadItem);
      }
      syncEntries.push(item.syncEntry);
    }

    if (downloadItems.length > 0) {
      onProgress?.(uiText().downloadingMods.replace('{0}', String(downloadItems.length)), 40);
      await invoke('download_mods_parallel', {
        mods: downloadItems,
        outputDir: virtualLib,
        maxConcurrent: 4,
      });
    }

    onProgress?.('Enlazando mods en la instancia...', 85);
    await invoke('sync_mods', {
      targetDir: targetModsDir,
      modListJson: JSON.stringify(syncEntries),
    });

    await downloadResourcePacks(gameDir, resourcePacks);

    onProgress?.('Mods sincronizados exitosamente.', 100);
    return { ok: true, entries: syncEntries };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn('[ModSync] Error en sincronización de mods oficiales:', errorMsg);
    return { ok: false, error: errorMsg };
  }
};

export const listMods = async (gameDir: string): Promise<LocalModInfo[]> => {
  const modsDir = `${gameDir.replace(/\\/g, '/')}/mods`;
  try {
    return await invoke<LocalModInfo[]>('list_instance_mods', { targetDir: modsDir });
  } catch (err) {
    console.warn('[ModSync] Error listing mods:', err);
    return [];
  }
};

/** Iconos que cada mod trae en su jar, por nombre de archivo sin `.disabled`. */
export const readModIcons = async (gameDir: string): Promise<Record<string, string>> => {
  const modsDir = `${gameDir.replace(/\\/g, '/')}/mods`;
  try {
    return (await invoke<Record<string, string>>('read_mod_icons', { targetDir: modsDir })) ?? {};
  } catch (err) {
    console.warn('[ModSync] Error leyendo los iconos de los mods:', err);
    return {};
  }
};

export const toggleMod = async (
  gameDir: string,
  filename: string,
  enable: boolean,
): Promise<void> => {
  const modsDir = `${gameDir.replace(/\\/g, '/')}/mods`;
  await invoke('toggle_instance_mod', {
    targetDir: modsDir,
    filename,
    enable,
  });
};

export const deleteMod = async (gameDir: string, filename: string): Promise<void> => {
  const modsDir = `${gameDir.replace(/\\/g, '/')}/mods`;
  await invoke('delete_instance_mod', {
    targetDir: modsDir,
    filename,
  });
};

export const openInstanceDirectory = async (gameDir: string): Promise<void> => {
  await invoke('open_folder', { path: gameDir });
};

export interface PerformanceModProject {
  slug: string;
  name: string;
  requiredLoaders: string[];
}

export const PERFORMANCE_STACK_PROJECTS: PerformanceModProject[] = [
  { slug: 'sodium', name: 'Sodium', requiredLoaders: ['fabric', 'quilt'] },
  { slug: 'embeddium', name: 'Embeddium', requiredLoaders: ['forge', 'neoforge'] },
  { slug: 'lithium', name: 'Lithium', requiredLoaders: ['fabric', 'quilt'] },
  {
    slug: 'ferrite-core',
    name: 'FerriteCore',
    requiredLoaders: ['fabric', 'quilt', 'forge', 'neoforge'],
  },
  {
    slug: 'entityculling',
    name: 'Entity Culling',
    requiredLoaders: ['fabric', 'quilt', 'forge', 'neoforge'],
  },
  {
    slug: 'immediatelyfast',
    name: 'ImmediatelyFast',
    requiredLoaders: ['fabric', 'quilt', 'forge', 'neoforge'],
  },
  {
    slug: 'modernfix',
    name: 'ModernFix',
    requiredLoaders: ['fabric', 'quilt', 'forge', 'neoforge'],
  },
];

/**
 * Consulta y sincroniza el stack esencial de optimización de rendimiento (Sodium/Embeddium, Lithium, etc.)
 * utilizando la API pública de Modrinth hacia la biblioteca virtual (~/.crystaltides/virtual_library)
 */
interface PerformanceStackModItem {
  downloadItem: { name: string; url: string; sha1: string };
  syncEntry: { source: string; filename: string };
}

/** 'unavailable': Modrinth no tiene build para esa versión. 'failed': no se pudo consultar. */
type PerformanceStackLookup = PerformanceStackModItem | 'unavailable' | 'failed';

const resolveModDownloadInfo = async (
  slug: string,
  loader: string,
  mcVersion: string,
  virtualLib: string,
): Promise<PerformanceStackLookup> => {
  try {
    const apiUrl = `https://api.modrinth.com/v2/project/${slug}/version?loaders=["${loader}"]&game_versions=["${mcVersion}"]`;
    const res = await fetch(apiUrl, {
      headers: { 'User-Agent': 'CrystalTides-Launcher-Lite/2.0 (performance-stack)' },
      signal: AbortSignal.timeout(8000),
    });

    if (res.status === 404) return 'unavailable';
    if (!res.ok) return 'failed';
    const versions = (await res.json()) as Array<{
      version_type?: string;
      files?: Array<{
        primary?: boolean;
        url?: string;
        filename?: string;
        hashes?: { sha1?: string };
      }>;
    }>;
    if (!Array.isArray(versions)) return 'failed';

    // Filtrar versiones estables (release) preferentemente sobre betas o alphas
    const releaseVersions = versions.filter((v) => v.version_type === 'release');
    const targetVersion = releaseVersions[0] ?? versions[0];
    if (!targetVersion) return 'unavailable';

    const primaryFile = targetVersion.files?.find((f) => f.primary) ?? targetVersion.files?.[0];
    if (!primaryFile?.url || !primaryFile?.hashes?.sha1) return 'unavailable';

    const sha1Lower = primaryFile.hashes.sha1.toLowerCase();
    const virtualFileName = `${sha1Lower}.jar`;

    return {
      downloadItem: {
        name: virtualFileName,
        url: primaryFile.url,
        sha1: sha1Lower,
      },
      syncEntry: {
        source: `${virtualLib}/${virtualFileName}`,
        filename: primaryFile.filename ?? `${slug}.jar`,
      },
    };
  } catch (e) {
    console.warn(`[PerformanceStack] Error querying ${slug}:`, e);
    return 'failed';
  }
};

/** Lo que el launcher instaló en una carpeta; null = no hay build para esa versión. */
interface PerformanceStackRecord {
  mcVersion: string;
  loader: string;
  entries: Record<string, SyncModEntry | null>;
}

/** El formato antiguo (lista de slugs) daba por instalado lo que falló: se ignora. */
const readPerformanceRecord = (
  storageKey: string,
  mcVersion: string,
  loader: string,
): PerformanceStackRecord | null => {
  try {
    const record = JSON.parse(
      localStorage.getItem(storageKey) ?? 'null',
    ) as PerformanceStackRecord | null;
    const isCurrent =
      record?.entries && record.mcVersion === mcVersion && record.loader === loader;
    return isCurrent ? record : null;
  } catch {
    return null;
  }
};

const isInstalledByUser = (slug: string, installedMods: LocalModInfo[]): boolean => {
  const exactPattern = new RegExp(
    `^${slug}(?:[-_](?:v?\\d|mc|fabric|forge|neoforge|quilt)|\\.jar)`,
    'i',
  );
  return installedMods.some((m) => !m.official && exactPattern.test(m.filename));
};

/** Entradas ya instaladas que siguen en disco; sync_mods borra las que no se le pasan. */
const entriesStillOnDisk = (
  entries: Record<string, SyncModEntry | null>,
  installedMods: LocalModInfo[],
): SyncModEntry[] => {
  const onDisk = new Set(installedMods.map((m) => m.filename.replace(/\.disabled$/, '')));
  return Object.values(entries).filter(
    (entry): entry is SyncModEntry => entry !== null && onDisk.has(entry.filename),
  );
};

const mergeModEntries = (
  existing?: SyncModEntry[],
  incoming?: SyncModEntry[],
): SyncModEntry[] => {
  const mergedMap = new Map<string, SyncModEntry>();
  for (const entry of existing ?? []) {
    mergedMap.set(entry.filename.toLowerCase(), entry);
  }
  for (const entry of incoming ?? []) {
    mergedMap.set(entry.filename.toLowerCase(), entry);
  }
  return Array.from(mergedMap.values());
};

const writePerformanceRecord = (storageKey: string, record: PerformanceStackRecord): void => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
};

export const syncPerformanceStackForInstance = async (
  gameDir: string,
  mcVersion: string,
  loaderType: string,
  onProgress?: (msg: string, pct: number) => void,
  existingSyncEntries?: SyncModEntry[],
  disabled?: boolean,
): Promise<SyncModEntry[]> => {
  if (disabled) {
    return existingSyncEntries ?? [];
  }

  const normalizedLoader = loaderType.toLowerCase().trim();
  const applicableMods = PERFORMANCE_STACK_PROJECTS.filter((p) =>
    p.requiredLoaders.includes(normalizedLoader),
  );

  if (applicableMods.length === 0) return existingSyncEntries ?? [];

  const installedMods = (await listMods(gameDir)) || [];
  const storageKey = `ct_perf_stack_${gameDir.replace(/\\/g, '/')}`;
  const record = readPerformanceRecord(storageKey, mcVersion, normalizedLoader);
  const knownEntries = record?.entries ?? {};
  // Sin registro de esta versión, los jars que instaló el launcher son de otra y hay que cambiarlos
  const hasOutdatedJars = !record && installedMods.some((m) => m.official);

  const modsToResolve = applicableMods.filter(
    (mod) => !(mod.slug in knownEntries) && !isInstalledByUser(mod.slug, installedMods),
  );

  if (modsToResolve.length === 0 && !hasOutdatedJars) return existingSyncEntries ?? [];

  onProgress?.(uiText().verifyingPerfStack, 10);

  const homeDir: string = (await invoke('get_home_dir')) || '';
  const normalizedHome = homeDir.replace(/\\/g, '/');
  const virtualLib = `${normalizedHome}/.crystaltides/virtual_library`;
  const targetModsDir = `${gameDir.replace(/\\/g, '/')}/mods`;

  const lookups = await Promise.all(
    modsToResolve.map((mod) =>
      resolveModDownloadInfo(mod.slug, normalizedLoader, mcVersion, virtualLib),
    ),
  );
  // Sin red no se tocan los jars que ya había: se reintenta en el próximo inicio
  if (hasOutdatedJars && lookups.includes('failed')) return existingSyncEntries ?? [];

  const downloadItems: PerformanceStackModItem['downloadItem'][] = [];
  const newEntries: SyncModEntry[] = [];
  const entries = { ...knownEntries };
  lookups.forEach((lookup, i) => {
    if (lookup === 'failed') return;
    if (lookup === 'unavailable') {
      entries[modsToResolve[i].slug] = null;
      return;
    }
    downloadItems.push(lookup.downloadItem);
    newEntries.push(lookup.syncEntry);
    entries[modsToResolve[i].slug] = lookup.syncEntry;
  });

  if (downloadItems.length > 0) {
    onProgress?.(uiText().downloadingPerfStack.replace('{0}', String(downloadItems.length)), 40);
    await invoke('download_mods_parallel', {
      mods: downloadItems,
      outputDir: virtualLib,
      maxConcurrent: 4,
    });
  }

  const mergedEntries = mergeModEntries(existingSyncEntries, [
    ...entriesStillOnDisk(knownEntries, installedMods),
    ...newEntries,
  ]);

  if (newEntries.length > 0 || hasOutdatedJars) {
    onProgress?.('Enlazando mods de rendimiento en la instancia...', 80);
    await invoke('sync_mods', {
      targetDir: targetModsDir,
      modListJson: JSON.stringify(mergedEntries),
    });
  }

  writePerformanceRecord(storageKey, { mcVersion, loader: normalizedLoader, entries });

  onProgress?.('Stack de rendimiento listo.', 100);
  return mergedEntries;
};
