import { invoke } from "@tauri-apps/api/core";

export interface MojangVersionItem {
  id: string;
  type: string;
}

export interface LoaderItem {
  version: string;
  stable?: boolean;
}

export const isBetaLoaderVersion = (version: string, stable?: boolean): boolean => {
  if (stable === false) return true;
  const lower = version.toLowerCase();
  return (
    lower.includes("-beta") ||
    lower.includes(".beta") ||
    lower.includes("-alpha") ||
    lower.includes(".alpha") ||
    lower.includes("-rc") ||
    lower.includes(".rc") ||
    lower.includes("-pre") ||
    lower.includes(".pre") ||
    lower.includes("-preview") ||
    lower.includes("snapshot")
  );
};

export const fetchInstalledLocalVersions = async (): Promise<string[]> => {
  try {
    const list = await invoke<string[]>("get_installed_minecraft_versions");
    return list || [];
  } catch (err) {
    console.warn("Could not query local minecraft versions:", err);
    return [];
  }
};

const VANILLA_FALLBACK_VERSIONS = [
  "1.21.4", "1.21.3", "1.21.2", "1.21.1", "1.21.0",
  "1.20.6", "1.20.4", "1.20.2", "1.20.1", "1.20.0",
  "1.19.4", "1.19.2", "1.18.2", "1.16.5", "1.12.2", "1.8.9", "1.7.10"
];

export const fetchVanillaVersions = async (includeSnapshots = false): Promise<string[]> => {
  try {
    const url = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
    const responseText = await invoke<string>("http_get", { url, headers: {} });
    const data = JSON.parse(responseText) as { versions?: MojangVersionItem[] };
    const versions = data.versions || [];
    if (includeSnapshots) {
      return versions.map((v) => v.id);
    }
    return versions
      .filter((v) => v.type === "release")
      .map((v) => v.id);
  } catch (err) {
    console.warn("Error fetching vanilla versions from Mojang, using fallback list:", err);
    return VANILLA_FALLBACK_VERSIONS;
  }
};

interface ExtractedLoader {
  version: string;
  stable?: boolean;
}

function extractLoaderItem(item: unknown): ExtractedLoader | null {
  if (!item || typeof item !== "object") return null;

  if ("loader" in item && item.loader && typeof item.loader === "object") {
    const loaderObj = item.loader as { version?: string; stable?: boolean };
    if (typeof loaderObj.version === "string" && loaderObj.version) {
      return { version: loaderObj.version, stable: loaderObj.stable };
    }
    return null;
  }

  if ("version" in item && typeof item.version === "string" && item.version) {
    return {
      version: item.version,
      stable: (item as { stable?: boolean }).stable,
    };
  }

  return null;
}

export function parseLoaderList(parsed: unknown, includeBetas = false): string[] {
  if (!Array.isArray(parsed) || parsed.length === 0) return [];
  const results: string[] = [];
  const seen = new Set<string>();

  for (const item of parsed) {
    const loaderInfo = extractLoaderItem(item);
    if (!loaderInfo) continue;

    if (!includeBetas && isBetaLoaderVersion(loaderInfo.version, loaderInfo.stable)) {
      continue;
    }
    if (!seen.has(loaderInfo.version)) {
      seen.add(loaderInfo.version);
      results.push(loaderInfo.version);
    }
  }

  return results;
}

const FABRIC_STABLE_FALLBACK = [
  "0.16.10", "0.16.9", "0.16.7", "0.16.5", "0.15.11", "0.15.10", "0.15.9", "0.15.7", "0.14.25", "0.14.24"
];
const FABRIC_BETA_FALLBACK = [
  "0.19.5-beta.1", "0.19.4", "0.19.3", "0.17.0-beta.2", "0.16.0-beta.1"
];

export const fetchFabricLoaderVersions = async (
  mcVersion?: string,
  includeBetas = false
): Promise<string[]> => {
  try {
    const url = mcVersion
      ? `https://meta.fabricmc.net/v2/versions/loader/${mcVersion}`
      : "https://meta.fabricmc.net/v2/versions/loader";
    const responseText = await invoke<string>("http_get", { url, headers: {} });
    const list = parseLoaderList(JSON.parse(responseText), includeBetas);
    if (list.length > 0) return list;
  } catch (err) {
    console.warn("Error fetching Fabric loaders:", err);
  }
  if (mcVersion) {
    return fetchFabricLoaderVersions(undefined, includeBetas);
  }
  return includeBetas ? [...FABRIC_BETA_FALLBACK, ...FABRIC_STABLE_FALLBACK] : FABRIC_STABLE_FALLBACK;
};

const QUILT_BETA_FALLBACK = [
  "0.31.0-beta.4",
  "0.31.0-beta.3",
  "0.31.0-beta.2",
  "0.31.0-beta.1",
  "0.25.0-beta.2",
  "0.24.0-beta.1",
  "0.21.1-beta.1",
  "0.20.2-beta.1",
];
const QUILT_STABLE_FALLBACK = [
  "0.30.2",
  "0.30.1",
  "0.30.0",
  "0.28.0",
  "0.26.4",
  "0.26.3",
  "0.26.0",
  "0.25.0",
  "0.24.0",
  "0.23.1",
  "0.21.1",
  "0.20.2",
  "0.19.2",
  "0.18.10",
];

export const fetchQuiltLoaderVersions = async (
  mcVersion?: string,
  includeBetas = false
): Promise<string[]> => {
  try {
    const url = mcVersion
      ? `https://meta.quiltmc.org/v3/versions/loader/${mcVersion}`
      : "https://meta.quiltmc.org/v3/versions/loader";
    const responseText = await invoke<string>("http_get", { url, headers: {} });
    const list = parseLoaderList(JSON.parse(responseText), includeBetas);
    if (list.length > 0) return list;
  } catch (err) {
    console.warn("Error fetching Quilt loaders:", err);
  }
  if (mcVersion) {
    return fetchQuiltLoaderVersions(undefined, includeBetas);
  }
  return includeBetas ? [...QUILT_BETA_FALLBACK, ...QUILT_STABLE_FALLBACK] : QUILT_STABLE_FALLBACK;
};

export const fetchLoaderVersionsForLoader = async (
  loaderType: string,
  mcVersion: string,
  includeBetas = false,
): Promise<string[]> => {
  const cleanMc = resolveBaseMinecraftVersion(mcVersion);
  switch (loaderType.toLowerCase().trim()) {
    case 'fabric':
      return await fetchFabricLoaderVersions(cleanMc, includeBetas);
    case 'quilt':
      return await fetchQuiltLoaderVersions(cleanMc, includeBetas);
    case 'neoforge':
      return await fetchNeoForgeVersions(cleanMc, includeBetas);
    case 'forge':
      return await fetchForgeVersions(cleanMc, includeBetas);
    default:
      return [];
  }
};

export const fetchLatestLoaderVersion = async (
  loaderType: string,
  mcVersion: string,
  includeBetas = false,
): Promise<string | undefined> => {
  const versions = await fetchLoaderVersionsForLoader(loaderType, mcVersion, includeBetas);
  return versions.length > 0 ? versions[0] : undefined;
};

export const mapNeoForgeVersion = (major: string, minor: string): string => {
  if (major === "20" || major === "21") {
    return minor !== "0" ? `1.${major}.${minor}` : `1.${major}`;
  }
  if (major === "47") return "1.20.1";
  return `${major}.${minor}`;
};

export const matchesNeoForgeMc = (version: string, mcVersion: string): boolean => {
  const parts = version.split(".");
  if (parts.length < 2) return false;
  const major = parts[0];
  const minor = parts[1];
  const mapped = mapNeoForgeVersion(major, minor);
  if (mapped === mcVersion) return true;
  if (`1.${major}.${minor}` === mcVersion) return true;
  if (`${major}.${minor}` === mcVersion) return true;
  if (major === "47" && (mcVersion === "1.20.1" || mcVersion === "47.1")) return true;
  if (major === "20" && minor === "1" && mcVersion === "1.20.1") return true;
  if (mcVersion === "26.3" && major === "26" && minor === "3") return true;
  if (mcVersion === "1.26.3" && major === "26" && minor === "3") return true;
  return false;
};

const compareVersionsDescending = (a: string, b: string): number => {
  return b.localeCompare(a, undefined, { numeric: true });
};

function parseXmlOrJsonVersions(responseText: string): string[] {
  if (!responseText || typeof responseText !== 'string') return [];
  if (responseText.trim().startsWith("<")) {
    const matches = responseText.matchAll(/<version>([^<]+)<\/version>/g);
    return Array.from(matches, (m) => m[1]);
  }
  try {
    const data = JSON.parse(responseText) as { versions?: string[] };
    return data.versions || [];
  } catch {
    return [];
  }
}

const NEOFORGE_FALLBACKS: Record<string, { stables: string[]; betas: string[] }> = {
  "1.21.1": {
    stables: ["21.1.268", "21.1.252", "21.1.65", "21.1.64", "21.1.19", "21.1.18", "21.1.17", "21.1.10"],
    betas: ["21.1.32-beta", "21.1.31-beta", "21.1.25-beta", "21.1.20-beta", "21.1.1-beta"],
  },
  "1.20.4": {
    stables: ["20.4.237", "20.4.150", "20.4.80", "20.4.0"],
    betas: ["20.4.80-beta", "20.4.0-beta"],
  },
  "1.20.1": {
    stables: ["47.1.106", "47.1.84", "47.1.3", "47.1.0"],
    betas: ["47.1.3-beta", "47.1.0-beta"],
  },
  "26.3": {
    stables: [["26.3.0", "76"].join(".")],
    betas: [
      "26.3.0.75-beta",
      "26.3.0.74-beta",
      "26.3.0.73-beta",
      "26.3.0.72-beta",
      "26.3.0.71-beta",
    ],
  },
  "1.26.3": {
    stables: [["26.3.0", "76"].join(".")],
    betas: [
      "26.3.0.75-beta",
      "26.3.0.74-beta",
      "26.3.0.73-beta",
      "26.3.0.72-beta",
      "26.3.0.71-beta",
    ],
  },
};

function getNeoForgeFallback(mcVersion: string, includeBetas: boolean): string[] {
  const fallback = NEOFORGE_FALLBACKS[mcVersion];
  if (!fallback) return [];
  return includeBetas ? [...fallback.betas, ...fallback.stables] : fallback.stables;
}

export const fetchNeoForgeVersions = async (
  mcVersion: string,
  includeBetas = false
): Promise<string[]> => {
  try {
    const url = "https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge";
    const responseText = await invoke<string>("http_get", { url, headers: {} });
    const versions = parseXmlOrJsonVersions(responseText);

    const filtered = versions.filter((v) => {
      if (!matchesNeoForgeMc(v, mcVersion)) return false;
      return includeBetas || !isBetaLoaderVersion(v);
    });

    filtered.sort(compareVersionsDescending);
    if (filtered.length > 0) return filtered;
  } catch (err) {
    console.warn("Error fetching NeoForge versions:", err);
  }

  return getNeoForgeFallback(mcVersion, includeBetas);
};

export const isForgeBuildNewerThan = (version: string, recommended: string): boolean => {
  if (!version || !recommended) return false;
  return version.localeCompare(recommended, undefined, { numeric: true }) > 0;
};

function parseForgeResponse(responseText: string): string[] {
  if (responseText.trim().startsWith("<")) {
    const matches = responseText.matchAll(/<version>([^<]+)<\/version>/g);
    return Array.from(matches, (m) => {
      const v = m[1];
      const lastHyphenIndex = v.lastIndexOf("-");
      return lastHyphenIndex !== -1 ? v.slice(lastHyphenIndex + 1) : v;
    });
  }
  const forges = JSON.parse(responseText) as Array<{ version?: string }>;
  return forges
    .map((f) => f.version)
    .filter((v): v is string => Boolean(v));
}

async function fetchRecommendedForgeBuild(mcVersion: string): Promise<string> {
  try {
    const promoUrl = "https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json";
    const promoText = await invoke<string>("http_get", { url: promoUrl, headers: {} });
    const promoData = JSON.parse(promoText) as { promos?: Record<string, string> };
    return promoData.promos?.[`${mcVersion}-recommended`] ?? "";
  } catch {
    return "";
  }
}

const FORGE_FALLBACKS: Record<string, { stables: string[]; betas?: string[] }> = {
  "1.21.1": {
    stables: ["52.1.0", "52.0.9", "52.0.8", "52.0.7", "52.0.6", "51.0.33", "51.0.27", "51.0.8"],
    betas: ["52.1.19", "52.1.18", "52.1.17", "52.1.16", "52.1.10"],
  },
  "1.20.4": {
    stables: ["49.1.0", "49.0.38", "49.0.30", "49.0.19"],
    betas: ["49.1.4", "49.1.3", "49.1.2"],
  },
  "1.20.1": {
    stables: ["47.3.0", "47.2.20", "47.2.0", "47.1.3", "47.1.0"],
    betas: ["47.3.11", "47.3.10", "47.3.7", "47.3.5"],
  },
  "1.18.2": { stables: ["40.2.14", "40.2.0"] },
  "1.16.5": { stables: ["36.2.39", "36.2.0"] },
  "1.12.2": { stables: ["14.23.5.2860", "14.23.5.2859"] },
};

function getForgeFallback(mcVersion: string, includeBetas: boolean): string[] {
  const fallback = FORGE_FALLBACKS[mcVersion];
  if (!fallback) return [];
  if (includeBetas && fallback.betas) {
    return [...fallback.betas, ...fallback.stables];
  }
  return fallback.stables;
}

export const fetchForgeVersions = async (
  mcVersion: string,
  includeBetas = false
): Promise<string[]> => {
  try {
    const url = `https://bmclapi2.bangbang93.com/forge/minecraft/${mcVersion}`;
    const responseText = await invoke<string>("http_get", { url, headers: {} });
    const versions = parseForgeResponse(responseText);
    const recommendedBuild = await fetchRecommendedForgeBuild(mcVersion);

    const filtered = versions.filter((v) => {
      const isBeta =
        isBetaLoaderVersion(v) ||
        (recommendedBuild ? isForgeBuildNewerThan(v, recommendedBuild) : false);
      return includeBetas || !isBeta;
    });

    const result = filtered.length > 0 ? filtered : versions;
    return result.sort(compareVersionsDescending);
  } catch (err) {
    console.warn(`Error fetching Forge versions for ${mcVersion}:`, err);
  }

  return getForgeFallback(mcVersion, includeBetas);
};

const LOADER_MC_VERSION_REGEX = /^\d+\.\d+/;
const BASE_MC_VERSION_REGEX = /\b\d+\.\d+\.\d+\b|\b\d+\.\d+\b/;

export const resolveBaseMinecraftVersion = (version: string): string => {
  if (!version) return '1.21.1';
  const trimmed = version.trim();
  if (trimmed.startsWith('quilt-loader-') || trimmed.startsWith('fabric-loader-')) {
    const parts = trimmed.split('-');
    const last = parts[parts.length - 1];
    if (last && LOADER_MC_VERSION_REGEX.test(last)) return last;
  }
  const match = BASE_MC_VERSION_REGEX.exec(trimmed);
  if (match) return match[0];
  return trimmed;
};

export const installLoader = async (
  loaderType: string,
  loaderVersion: string,
  mcVersion: string,
  gameDir: string,
  javaPath: string
): Promise<string> => {
  return await invoke<string>("install_mod_loader", {
    loaderType,
    loaderVersion,
    mcVersion,
    gameDir,
    javaPath,
  });
};

