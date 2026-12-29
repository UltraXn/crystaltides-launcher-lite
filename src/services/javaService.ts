import { invoke } from "@tauri-apps/api/core";
import { extractCleanMinecraftVersion } from '../utils/settingsUtils';

const normalizeMinecraftVersion = (mcVersion: string): string => {
  const clean = mcVersion ?? '';
  if (clean.startsWith('quilt-loader-') || clean.startsWith('fabric-loader-')) {
    const parts = clean.split('-');
    return parts[parts.length - 1] ?? clean;
  }
  if (clean.includes('-forge-')) {
    return clean.split('-forge-')[0] ?? clean;
  }
  return clean;
};

const resolveLoaderJavaVersion = (
  cleanMc: string,
  loaderType?: string,
  originalMc?: string,
): number | null => {
  const lType = loaderType?.toLowerCase();
  if (lType === 'quilt' || originalMc?.toLowerCase().includes('quilt')) {
    if (
      cleanMc.startsWith('1.18') ||
      cleanMc.startsWith('1.19') ||
      (cleanMc.startsWith('1.20') && !cleanMc.startsWith('1.20.5') && !cleanMc.startsWith('1.20.6'))
    ) {
      return 17;
    }
    if (/^2\d/.test(cleanMc)) return 25;
    return 21;
  }

  return null;
};

export const getJavaVersionForMinecraft = (
  mcVersion: string,
  loaderType?: string,
): number => {
  // NeoForge no cambia el Java: lo decide la versión de Minecraft (neoforge-26.3.0.94 -> 26.3)
  const isNeoForge =
    loaderType?.toLowerCase() === 'neoforge' || mcVersion?.startsWith('neoforge-');
  const cleanMc = isNeoForge
    ? extractCleanMinecraftVersion(mcVersion)
    : normalizeMinecraftVersion(mcVersion);
  const loaderJava = resolveLoaderJavaVersion(cleanMc, loaderType, mcVersion);
  if (loaderJava !== null) return loaderJava;

  // Modern snapshot or version (e.g. 26.x, 26w..., 25w...)
  if (/^2\d/.test(cleanMc)) return 25;

  if (cleanMc.startsWith('1.21') || cleanMc.startsWith('1.20.6') || cleanMc.startsWith('1.20.5')) {
    return 21;
  }
  if (cleanMc.startsWith('1.20') || cleanMc.startsWith('1.19') || cleanMc.startsWith('1.18')) {
    return 17;
  }
  if (cleanMc.startsWith('1.17')) {
    return 16;
  }

  if (
    loaderType?.toLowerCase() === 'fabric' &&
    !cleanMc.startsWith('1.16') &&
    !cleanMc.startsWith('1.15') &&
    !cleanMc.startsWith('1.14')
  ) {
    return 17;
  }

  // Legacy Minecraft (1.16.5 and below) uses Java 8
  return 8;
};

export const ensureJava = async (
  majorVersion: number,
  installDir: string,
  distribution?: 'adoptium' | 'graalvm'
): Promise<string> => {
  const dist = distribution ?? 'adoptium';
  const folderPrefix = dist === 'graalvm' ? 'graalvm' : 'java';
  const expectedDir = `${installDir}/${folderPrefix}-${majorVersion}`;
  
  // Check if java is already installed in launcher runtimes
  try {
    const existingPath: string | null = await invoke("check_java_status", {
      installDir: expectedDir,
    });
    
    if (existingPath) {
      console.log(`Found existing ${dist} ${majorVersion} at: ${existingPath}`);
      return existingPath;
    }
  } catch (err) {
    console.warn("Could not check Java status via Tauri invoke:", err);
  }

  // System fallback checks for matching Java major version (e.g. Java 25 / 21)
  if (majorVersion === 25) {
    try {
      const sysJava25 =
        (await invoke<string | null>("find_system_java", { majorVersion }).catch(() => null)) ??
        (await invoke<string | null>("check_java_status", {
          installDir: "C:/Program Files/Java/jdk-25",
        }).catch(() => null));
      if (sysJava25) {
        return sysJava25;
      }
    } catch {
      // Fallback
    }
  }

  console.log(`Installing ${dist} ${majorVersion}...`);
  try {
    const installedPath: string = await invoke("install_java_runtime", {
      version: majorVersion,
      installDir,
      distribution: dist,
    });
    return installedPath;
  } catch (installErr) {
    // If Adoptium/GraalVM API is unreachable (e.g. 403/offline), prefer an exact-major local JDK
    // over falling back to an arbitrary `javaw.exe` on PATH (which may be a different major version).
    const systemMatch = await invoke<string | null>("find_system_java", {
      majorVersion,
    }).catch(() => null);
    if (systemMatch) {
      console.warn(
        `Runtime download failed for Java ${majorVersion}; using matching system Java at: ${systemMatch}`,
      );
      return systemMatch;
    }
    throw installErr;
  }
};
