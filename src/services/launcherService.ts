import { invoke } from '@tauri-apps/api/core';
import { ensureJava, getJavaVersionForMinecraft } from './javaService';
import { fetchHardwareProfile, fetchGpuProfile } from './hardwareService';
import { getAgentJvmArgs } from './agentIpcService';
import { extractCleanMinecraftVersion, getDefaultNeoForgeVersion } from '../utils/settingsUtils';
import { logFrontend } from './logger';
import { redact } from '../utils/redact';
import { uiText } from '../i18n/uiText';

export interface LaunchParams {
  username: string;
  uuid: string;
  accessToken: string;
  mcVersion?: string;
  loaderType?: string;
  loaderVersion?: string;
  minRam?: number;
  maxRam: number;
  useOptimization?: boolean;
  gameDir?: string;
  javaArgs?: string;
  javaPath?: string;
  resolution?: string;
  fullscreen?: boolean;
  profileId?: string;
  preLaunchCommand?: string;
  wrapperCommand?: string;
  postExitCommand?: string;
  environmentVariables?: string;
  javaDistribution?: 'adoptium' | 'graalvm';
}

export interface VersionLibraryRule {
  action: string;
  os?: {
    name?: string;
    arch?: string;
    versionRange?: { min?: string; max?: string };
  };
}

export interface VersionLibrary {
  rules?: VersionLibraryRule[];
  downloads?: { artifact?: { path?: string } };
  name?: string;
}

export interface VersionManifest {
  id?: string;
  mainClass?: string;
  libraries?: VersionLibrary[];
  minecraftArguments?: string;
  arguments?: { game?: unknown[]; jvm?: unknown[] };
  assetIndex?: { id?: string };
  assets?: string;
  inheritsFrom?: string;
  javaVersion?: { component?: string; majorVersion?: number };
}

export type OsType = 'windows' | 'osx' | 'linux';

export const getCurrentOs = (): OsType => {
  if (typeof navigator !== 'undefined' && navigator.userAgent) {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('mac') || ua.includes('darwin')) return 'osx';
    if (ua.includes('linux')) return 'linux';
  }
  return 'windows';
};

type ArchType = 'x64' | 'arm64' | 'x86' | 'arm32';

const ARCH_PROCESS_MAP: Record<string, ArchType> = {
  x64: 'x64',
  arm64: 'arm64',
  ia32: 'x86',
  arm: 'arm32',
};

const getArchFromProcess = (): ArchType | null => {
  if (typeof process !== 'undefined' && process.arch) {
    return ARCH_PROCESS_MAP[process.arch] ?? null;
  }
  return null;
};

const getArchFromUserAgent = (ua: string): ArchType => {
  if (ua.includes('arm64') || ua.includes('aarch64')) return 'arm64';
  if (ua.includes('arm')) return 'arm32';
  if (/win64|x64|x86_64|amd64|wow64/.test(ua)) return 'x64';
  if (/i686|i386|x86/.test(ua)) return 'x86';
  return 'x64';
};

const getCurrentArch = (): ArchType => {
  const fromProcess = getArchFromProcess();
  if (fromProcess) return fromProcess;
  if (typeof navigator !== 'undefined' && navigator.userAgent) {
    return getArchFromUserAgent(navigator.userAgent.toLowerCase());
  }
  return 'x64';
};

export const isWin = typeof navigator !== 'undefined' ? /win/i.test(navigator.userAgent) : true;
export const pathSep = isWin ? '\\' : '/';
export const cpSep = isWin ? ';' : ':';

const matchesArchRule = (ruleArch: string, currentArch: string): boolean => {
  const normRule = ruleArch.toLowerCase();
  if (normRule === currentArch) return true;
  if (
    (normRule === 'x86_64' || normRule === 'amd64' || normRule === 'x64') &&
    currentArch === 'x64'
  )
    return true;
  if ((normRule === 'x86' || normRule === 'ia32' || normRule === 'i386') && currentArch === 'x86')
    return true;
  if ((normRule === 'arm64' || normRule === 'aarch64') && currentArch === 'arm64') return true;
  if ((normRule === 'arm' || normRule === 'arm32') && currentArch === 'arm32') return true;
  return false;
};

const doesRuleMatchEnvironment = (
  rule: VersionLibraryRule,
  currentOs: string,
  currentArch: string,
): boolean => {
  if (rule.os?.name && rule.os.name !== currentOs) {
    return false;
  }
  if (rule.os?.arch && !matchesArchRule(rule.os.arch, currentArch)) {
    return false;
  }
  return true;
};

const isRuleAllowed = (rules?: VersionLibraryRule[]): boolean => {
  if (!rules || rules.length === 0) return true;
  const currentOs = getCurrentOs();
  const currentArch = getCurrentArch();
  let allowed = false;
  for (const rule of rules) {
    if (!doesRuleMatchEnvironment(rule, currentOs, currentArch)) {
      continue;
    }
    if (rule.action === 'allow') {
      allowed = true;
    } else if (rule.action === 'disallow') {
      allowed = false;
    }
  }
  return allowed;
};

const isLibraryArchAllowed = (
  lib: VersionLibrary,
  currentArch: 'x64' | 'arm64' | 'x86' | 'arm32' = getCurrentArch(),
): boolean => {
  const rawId = `${lib.name ?? ''} ${lib.downloads?.artifact?.path ?? ''}`.toLowerCase();
  if (!rawId.trim()) return true;

  const isNative =
    rawId.includes('native') ||
    rawId.includes('windows') ||
    rawId.includes('osx') ||
    rawId.includes('macos') ||
    rawId.includes('linux');

  if (!isNative) {
    return true;
  }

  // 1. Explicit ARM64 / AArch64
  if (/(?:natives-[a-z]+|linux|osx|macos|windows)-(?:arm64|aarch64|aarch_64)/.test(rawId)) {
    return currentArch === 'arm64';
  }

  // 2. Explicit 32-bit x86 (e.g. natives-windows-x86, not x86_64)
  if (/(?:natives-[a-z]+|linux|osx|macos|windows)-(?:x86|i386|i686)(?:[^a-z0-9_]|$)/.test(rawId)) {
    return currentArch === 'x86';
  }

  // 3. Explicit 32-bit ARM
  if (/(?:natives-[a-z]+|linux|osx|macos|windows)-(?:arm32|armhf)(?:[^a-z0-9_]|$)/.test(rawId)) {
    return currentArch === 'arm32';
  }

  // 4. Explicit x64 / amd64 / x86_64
  if (/(?:natives-[a-z]+|linux|osx|macos|windows)-(?:x86_64|amd64|x64)/.test(rawId)) {
    return currentArch === 'x64';
  }

  // 5. Generic natives without arch suffix (e.g. natives-windows, natives-macos, natives-linux)
  if (
    /(?:natives-windows|natives-macos|natives-osx|natives-linux)(?:[._@]jar|[._@]zip|$|\s)/.test(
      rawId,
    )
  ) {
    return currentArch === 'x64';
  }

  return true;
};

const isLibraryAllowed = (lib: VersionLibrary): boolean => {
  if (!isRuleAllowed(lib.rules)) {
    return false;
  }
  return isLibraryArchAllowed(lib);
};

const resolveLibraryPath = (lib: VersionLibrary): string | null => {
  if (lib.downloads?.artifact?.path) {
    return lib.downloads.artifact.path;
  }
  if (!lib.name) return null;

  const [coords, ext] = lib.name.split('@');
  const parts = coords.split(':');
  if (parts.length < 3) return null;

  const group = parts[0].replace(/\./g, '/');
  const artifact = parts[1];
  const version = parts[2];
  const classifier = parts.length > 3 ? `-${parts[3]}` : '';
  const extension = ext || 'jar';

  return `${group}/${artifact}/${version}/${artifact}-${version}${classifier}.${extension}`;
};

const buildClasspath = async (
  gameDirectory: string,
  versionId: string,
  mcVersion: string,
  versionData: VersionManifest,
  normalizedHome: string,
): Promise<string> => {
  const libRelPaths: string[] = [];
  const seenPaths = new Set<string>();

  const libraries = versionData.libraries;
  if (Array.isArray(libraries)) {
    for (const lib of libraries) {
      if (!isLibraryAllowed(lib)) continue;
      const relPath = resolveLibraryPath(lib);
      if (relPath && !seenPaths.has(relPath)) {
        seenPaths.add(relPath);
        libRelPaths.push(relPath);
      }
    }
  }

  try {
    const cp = await invoke<string>('resolve_classpath', {
      gameDir: gameDirectory,
      homeDir: normalizedHome,
      versionId,
      mcVersion,
      libRelPaths,
    });
    if (cp && cp.length > 0) {
      return cp;
    }
  } catch (err) {
    console.warn('[Launcher] resolve_classpath invoke failed, using JS fallback:', err);
  }

  const fallbackList: string[] = [];
  const seen = new Set<string>();
  const addJar = (p: string) => {
    const normalized = isWin ? p.replace(/\//g, '\\') : p.replace(/\\/g, '/');
    const lookupKey = normalized.toLowerCase();
    if (!seen.has(lookupKey)) {
      seen.add(lookupKey);
      fallbackList.push(normalized);
    }
  };

  if (versionId !== mcVersion) {
    addJar(`${gameDirectory}/versions/${versionId}/${versionId}.jar`);
  }
  addJar(`${gameDirectory}/versions/${mcVersion}/${mcVersion}.jar`);
  for (const rel of libRelPaths) {
    addJar(`${gameDirectory}/libraries/${rel}`);
  }

  return fallbackList.join(cpSep);
};

const USE_G1_GC = '-XX:+UseG1GC';
const PREFER_IPV4_STACK = '-Djava.net.preferIPv4Stack=true';

const GC_SELECTORS = [
  '-XX:+UseZGC',
  USE_G1_GC,
  '-XX:+UseShenandoahGC',
  '-XX:+UseParallelGC',
  '-XX:+UseSerialGC',
  '-XX:+UseEpsilonGC',
];

const resolveActiveGc = (rawJvmArgs: string[], userExplicitArgs?: string): string => {
  if (userExplicitArgs) {
    const found = GC_SELECTORS.find((gc) => userExplicitArgs.includes(gc));
    if (found) return found;
  }
  return rawJvmArgs.find((arg) => GC_SELECTORS.includes(arg)) ?? USE_G1_GC;
};

const isConflictingGcArg = (arg: string, activeGc: string): boolean => {
  if (GC_SELECTORS.includes(arg)) {
    return arg !== activeGc;
  }
  if (
    activeGc !== USE_G1_GC &&
    (arg.startsWith('-XX:G1') ||
      arg === '-XX:+ParallelRefProcEnabled' ||
      arg === '-XX:-ParallelRefProcEnabled' ||
      arg.startsWith('-XX:InitiatingHeapOccupancyPercent='))
  ) {
    return true;
  }
  if (
    activeGc !== '-XX:+UseZGC' &&
    (arg === '-XX:+ZGenerational' ||
      arg === '-XX:-ZGenerational' ||
      arg.startsWith('-XX:ZAllocationSpikeTolerance='))
  ) {
    return true;
  }
  if (activeGc !== '-XX:+UseShenandoahGC' && arg.startsWith('-XX:Shenandoah')) {
    return true;
  }
  return false;
};

const shouldKeepJvmArg = (arg: string, activeGc: string, seenExactFlags: Set<string>): boolean => {
  if (isConflictingGcArg(arg, activeGc)) return false;
  if (arg.startsWith('-XX:') || arg.startsWith('-D')) {
    const key = arg.includes('=') ? arg.split('=')[0] : arg;
    if (seenExactFlags.has(key)) return false;
    seenExactFlags.add(key);
  }
  return true;
};

const ensureActiveGcPresent = (sanitized: string[], activeGc: string): void => {
  if (sanitized.includes(activeGc)) return;
  const firstOptionIdx = sanitized.findIndex((a) => !a.startsWith('-Xm'));
  if (firstOptionIdx !== -1) {
    sanitized.splice(firstOptionIdx, 0, activeGc);
  } else {
    sanitized.push(activeGc);
  }
};

const jvmFlagKey = (arg: string): string | null =>
  /^-(?:XX:|D)[^=]+=/.test(arg) ? arg.slice(0, arg.indexOf('=')) : null;

/** Un -XX:clave=valor o -Dclave=valor que el usuario ha definido con otro valor. */
const isOverriddenByUser = (arg: string, userFlags: Map<string | null, string>): boolean => {
  const key = jvmFlagKey(arg);
  return key !== null && userFlags.has(key) && userFlags.get(key) !== arg;
};

export const sanitizeJvmArgs = (rawJvmArgs: string[], userExplicitArgs?: string): string[] => {
  const activeGc = resolveActiveGc(rawJvmArgs, userExplicitArgs);
  const sanitized: string[] = [];
  const seenExactFlags = new Set<string>();
  const userFlags = new Map(parseUserJavaArgs(userExplicitArgs).map((arg) => [jvmFlagKey(arg), arg]));

  let i = 0;
  while (i < rawJvmArgs.length) {
    const arg = rawJvmArgs[i];

    if (arg === '-cp') {
      sanitized.push(arg);
      if (i + 1 < rawJvmArgs.length) {
        i++;
        sanitized.push(rawJvmArgs[i]);
      }
      i++;
      continue;
    }

    if (
      !isOverriddenByUser(arg, userFlags) &&
      shouldKeepJvmArg(arg, activeGc, seenExactFlags)
    ) {
      sanitized.push(arg);
    }
    i++;
  }

  ensureActiveGcPresent(sanitized, activeGc);
  return sanitized;
};

const tokenizeJavaArgs = (input: string): string[] => {
  const tokens: string[] = [];
  let current = '';
  let inQuote: '"' | "'" | null = null;

  for (const char of input) {
    if (inQuote) {
      current += char;
      if (char === inQuote) {
        inQuote = null;
      }
    } else if (char === '"' || char === "'") {
      inQuote = char;
      current += char;
    } else if (/\s/.test(char)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
    } else {
      current += char;
    }
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
};

const cleanUserJavaArg = (tok: string): string => {
  const clean = tok.trim();
  if (
    (clean.startsWith('"') && clean.endsWith('"')) ||
    (clean.startsWith("'") && clean.endsWith("'"))
  ) {
    return clean.slice(1, -1);
  }
  if (clean.includes('=')) {
    const eqIdx = clean.indexOf('=');
    const prefix = clean.substring(0, eqIdx + 1);
    const val = clean.substring(eqIdx + 1);
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      return `${prefix}${val.slice(1, -1)}`;
    }
  }
  return clean;
};

const parseUserJavaArgs = (javaArgs?: string): string[] => {
  if (!javaArgs?.trim()) return [];
  const rawTokens = tokenizeJavaArgs(javaArgs);
  return rawTokens
    .map(cleanUserJavaArg)
    .filter(
      (arg) =>
        arg.length > 0 && !arg.includes('\0') && !arg.includes('\r') && !arg.includes('\n'),
    );
};

const getFallbackGcFlags = (
  maxRamMb: number,
  requiredJavaVersion?: number,
): string[] => {
  const isJava21Plus = typeof requiredJavaVersion === 'number' && requiredJavaVersion >= 21;
  if (isJava21Plus && maxRamMb >= 4096) {
    const zgcFlags = ['-XX:+UseZGC'];
    if (requiredJavaVersion <= 22) {
      zgcFlags.push('-XX:+ZGenerational');
    }
    zgcFlags.push('-XX:ZAllocationSpikeTolerance=5', PREFER_IPV4_STACK);
    return zgcFlags;
  }
  return [
    '-XX:+UnlockExperimentalVMOptions',
    USE_G1_GC,
    '-XX:G1NewSizePercent=20',
    '-XX:G1ReservePercent=20',
    '-XX:MaxGCPauseMillis=50',
    PREFER_IPV4_STACK,
  ];
};

const getDefaultOptimizationFlags = (
  params: LaunchParams,
  hwRecommendedFlags?: string[],
  requiredJavaVersion?: number,
): string[] => {
  if (params.useOptimization === false) {
    return [USE_G1_GC];
  }

  const result: string[] = [];
  if (hwRecommendedFlags && hwRecommendedFlags.length > 0) {
    result.push(...hwRecommendedFlags);
    if (!result.includes(PREFER_IPV4_STACK)) {
      result.push(PREFER_IPV4_STACK);
    }
  } else {
    result.push(...getFallbackGcFlags(params.maxRam ?? 4096, requiredJavaVersion));
  }

  if (!result.includes('-XX:+UseSuperWord')) {
    result.push('-XX:+UseSuperWord');
  }
  return result;
};

const resolveOptimizationJvmFlags = (
  params: LaunchParams,
  hwRecommendedFlags?: string[],
  requiredJavaVersion?: number,
): string[] => {
  const result = getDefaultOptimizationFlags(params, hwRecommendedFlags, requiredJavaVersion);
  const userTokens = parseUserJavaArgs(params.javaArgs);
  result.push(...userTokens);
  return result;
};

interface ManifestJvmObject {
  rules?: VersionLibraryRule[];
  value: string | string[];
}

const patchIgnoreListArg = (
  val: string,
  targetVersionId?: string,
  targetMcVersion?: string,
): string => {
  if (
    targetMcVersion &&
    targetVersionId &&
    targetVersionId !== targetMcVersion &&
    !val.includes(`${targetMcVersion}.jar`)
  ) {
    return `${val},${targetMcVersion}.jar`;
  }
  return val;
};

const resolveProcessedJvmArg = (
  rawVal: string,
  placeholders: Record<string, string>,
  targetVersionId?: string,
  targetMcVersion?: string,
): string => {
  let val = rawVal;
  for (const [k, v] of Object.entries(placeholders)) {
    val = val.split('${' + k + '}').join(v);
  }
  if (val.startsWith('-DignoreList=')) {
    val = patchIgnoreListArg(val, targetVersionId, targetMcVersion);
  }
  return val;
};

const extractManifestJvmRawStrings = (item: unknown): string[] => {
  if (typeof item === 'string') return [item];
  if (!item || typeof item !== 'object') return [];
  const obj = item as ManifestJvmObject;
  if (!isRuleAllowed(obj.rules)) return [];
  if (typeof obj.value === 'string') return [obj.value];
  if (Array.isArray(obj.value)) {
    return obj.value.filter((v): v is string => typeof v === 'string');
  }
  return [];
};

export const processManifestJvmArgs = (
  manifestJvm: unknown[],
  placeholders: Record<string, string>,
  cpString: string,
  mcVersion?: string,
  versionId?: string,
): { args: string[]; cpAlreadyAdded: boolean } => {
  const args: string[] = [];
  let cpAlreadyAdded = false;
  const targetVersionId = versionId ?? placeholders.version_name;
  const targetMcVersion = mcVersion ?? placeholders.mc_version;

  for (const item of manifestJvm) {
    const rawStrings = extractManifestJvmRawStrings(item);
    for (const rawVal of rawStrings) {
      const val = resolveProcessedJvmArg(rawVal, placeholders, targetVersionId, targetMcVersion);
      if (val === '-cp' || val === cpString) {
        cpAlreadyAdded = true;
      }
      args.push(val);
    }
  }

  return { args, cpAlreadyAdded };
};

export interface BuildJvmArgsOptions {
  versionData: VersionManifest;
  params: LaunchParams;
  gameDirectory: string;
  versionId: string;
  cpString: string;
  hwRecommendedFlags?: string[];
  agentArgs?: string[];
  requiredJavaVersion?: number;
  mcVersion?: string;
}

export function buildJvmArgs(options: BuildJvmArgsOptions): string[];
export function buildJvmArgs(
  versionData: VersionManifest,
  params: LaunchParams,
  gameDirectory: string,
  versionId: string,
  cpString: string,
  hwRecommendedFlags?: string[],
  agentArgs?: string[],
): string[];
export function buildJvmArgs(
  optionsOrVersionData: BuildJvmArgsOptions | VersionManifest,
  params?: LaunchParams,
  gameDirectory?: string,
  versionId?: string,
  cpString?: string,
  hwRecommendedFlags?: string[],
  agentArgs?: string[],
): string[] {
  let opts: BuildJvmArgsOptions;
  if ('versionData' in optionsOrVersionData && 'gameDirectory' in optionsOrVersionData) {
    opts = optionsOrVersionData;
  } else {
    opts = {
      versionData: optionsOrVersionData,
      params: params!,
      gameDirectory: gameDirectory!,
      versionId: versionId!,
      cpString: cpString!,
      hwRecommendedFlags,
      agentArgs,
    };
  }

  const {
    versionData,
    params: launchParams,
    gameDirectory: gameDir,
    versionId: verId,
    cpString: cpStr,
    hwRecommendedFlags: hwFlags,
    agentArgs: agArgs,
    requiredJavaVersion,
    mcVersion,
  } = opts;

  const maxRam = Math.max(1024, launchParams.maxRam ?? 4096);
  const minRam = Math.min(maxRam, Math.max(512, launchParams.minRam ?? 1024));
  const args: string[] = [`-Xmx${maxRam}M`, `-Xms${minRam}M`];

  if (agArgs && agArgs.length > 0) {
    const filteredAgentArgs = agArgs.filter((arg) => !arg.startsWith('-Djava.library.path='));
    args.push(...filteredAgentArgs);
  }

  args.push(...resolveOptimizationJvmFlags(launchParams, hwFlags, requiredJavaVersion));

  const normalizePath = (p: string) => (isWin ? p.replace(/\//g, '\\') : p.replace(/\\/g, '/'));
  const libDir = normalizePath(`${gameDir}/libraries`);
  const nativesPath = normalizePath(`${gameDir}/versions/${verId}/natives`);
  const agentNatives = normalizePath(`${gameDir}/natives`);
  const javaNatives = normalizePath(`${agentNatives}/java`);
  const combinedNatives = `${nativesPath}${cpSep}${agentNatives}${cpSep}${javaNatives}`;

  const effectiveMcVer = mcVersion ?? launchParams.mcVersion ?? '1.21.1';
  const jvmPlaceholders: Record<string, string> = {
    library_directory: libDir,
    classpath_separator: cpSep,
    version_name: verId,
    natives_directory: agentNatives,
    launcher_name: 'CrystalTides',
    launcher_version: '1.0.0',
    classpath: cpStr,
    mc_version: effectiveMcVer,
  };

  let cpAlreadyAdded = false;
  if (versionData.arguments?.jvm && Array.isArray(versionData.arguments.jvm)) {
    const processed = processManifestJvmArgs(
      versionData.arguments.jvm,
      jvmPlaceholders,
      cpStr,
      effectiveMcVer,
      verId,
    );
    const filteredProcessed = processed.args.filter(
      (arg) => !arg.startsWith('-Djava.library.path='),
    );
    args.push(...filteredProcessed);
    cpAlreadyAdded = processed.cpAlreadyAdded;
  }

  args.push(`-Djava.library.path=${combinedNatives}`);
  if (!cpAlreadyAdded) {
    args.push('-cp', cpStr);
  }

  return args;
}

const substitutePlaceholders = (
  tokens: string[],
  placeholders: Record<string, string>,
): string[] => {
  return tokens.map((token) => {
    let val = token;
    for (const [k, v] of Object.entries(placeholders)) {
      val = val.split('${' + k + '}').join(v);
    }
    return val;
  });
};

const extractCustomGameArgs = (
  versionData: VersionManifest,
  placeholders: Record<string, string>,
): string[] => {
  if (
    versionData.arguments?.game &&
    Array.isArray(versionData.arguments.game) &&
    versionData.arguments.game.length > 0
  ) {
    const rawStrings = versionData.arguments.game.filter(
      (item): item is string => typeof item === 'string',
    );
    return substitutePlaceholders(rawStrings, placeholders);
  }
  if (versionData.minecraftArguments) {
    const rawTokens = versionData.minecraftArguments.split(' ');
    return substitutePlaceholders(rawTokens, placeholders);
  }
  return [];
};

const buildResolutionArgs = (params: LaunchParams): string[] => {
  const parsedArgs: string[] = [];
  const res =
    params.resolution && params.resolution.includes('x') && params.resolution !== 'Desktop'
      ? params.resolution
      : '1280x720';
  const [w, h] = res.split('x');
  if (w && h) {
    parsedArgs.push('--width', w.trim(), '--height', h.trim());
  }
  if (params.fullscreen) {
    parsedArgs.push('--fullscreen');
  }
  return parsedArgs;
};

const buildGameArgs = (
  versionData: VersionManifest,
  params: LaunchParams,
  versionId: string,
  mcVer: string,
  gameDirectory: string,
  _normalizedHome: string,
): string[] => {
  const assetsRoot = `${gameDirectory}/assets`;
  const assetIndexId =
    versionData.assetIndex?.id ?? versionData.assets ?? (mcVer.startsWith('1.21') ? '17' : mcVer);

  const placeholders: Record<string, string> = {
    auth_player_name: params.username,
    version_name: versionId,
    game_directory: gameDirectory,
    assets_root: assetsRoot,
    assets_index_name: assetIndexId,
    auth_uuid: params.uuid,
    auth_access_token: params.accessToken ?? '00000000-0000-0000-0000-000000000000',
    user_type: 'mojang',
    version_type: 'release',
    clientid: params.uuid,
    auth_xuid: params.uuid,
  };

  const parsedArgs: string[] = extractCustomGameArgs(versionData, placeholders);

  if (!parsedArgs.includes('--username')) {
    parsedArgs.push(
      '--username',
      params.username,
      '--version',
      versionId,
      '--gameDir',
      gameDirectory,
      '--assetsDir',
      assetsRoot,
      '--assetIndex',
      assetIndexId,
      '--uuid',
      params.uuid,
      '--accessToken',
      params.accessToken ?? '00000000-0000-0000-0000-000000000000',
      '--userType',
      'mojang',
      '--versionType',
      'release',
    );
  }

  parsedArgs.push(...buildResolutionArgs(params));
  return parsedArgs;
};

const resolveVersionId = (params: LaunchParams): string => {
  const rawMc = params.mcVersion ?? '1.21.1';
  // Si la versión seleccionada ya es un ID completo de loader instalado localmente
  if (
    rawMc.startsWith('quilt-loader-') ||
    rawMc.startsWith('fabric-loader-') ||
    rawMc.startsWith('neoforge-') ||
    rawMc.includes('-forge-')
  ) {
    return rawMc;
  }
  const mcVer = extractCleanMinecraftVersion(rawMc);
  if (!params.loaderType || params.loaderType === 'vanilla') {
    return mcVer;
  }
  switch (params.loaderType) {
    case 'neoforge': {
      const ver =
        params.loaderVersion &&
        params.loaderVersion !== '21.1.65' &&
        params.loaderVersion !== '21.1.252'
          ? params.loaderVersion
          : getDefaultNeoForgeVersion(mcVer);
      return `neoforge-${ver}`;
    }
    case 'forge': {
      const ver = params.loaderVersion ?? (mcVer === '1.20.1' ? '47.3.0' : '52.1.0');
      return `${mcVer}-forge-${ver}`;
    }
    case 'fabric': {
      const ver = params.loaderVersion ?? '0.16.10';
      return `fabric-loader-${ver}-${mcVer}`;
    }
    case 'quilt': {
      const ver = params.loaderVersion ?? '0.30.2';
      return `quilt-loader-${ver}-${mcVer}`;
    }
    default:
      return mcVer;
  }
};

const mergeParentManifest = (
  parentParsed: VersionManifest,
  parsed: VersionManifest,
  versionId: string,
): { versionData: VersionManifest; effectiveVersionId: string; baseMcVersion: string } => {
  const libMap = new Map<string, VersionLibrary>();
  for (const lib of parentParsed.libraries ?? []) {
    const key = lib.name ?? resolveLibraryPath(lib);
    if (key) libMap.set(key, lib);
  }
  for (const lib of parsed.libraries ?? []) {
    const key = lib.name ?? resolveLibraryPath(lib);
    if (key) libMap.set(key, lib);
  }

  const mergedJvm = [
    ...(Array.isArray(parentParsed.arguments?.jvm) ? parentParsed.arguments.jvm : []),
    ...(Array.isArray(parsed.arguments?.jvm) ? parsed.arguments.jvm : []),
  ];
  const mergedGame = [
    ...(Array.isArray(parentParsed.arguments?.game) ? parentParsed.arguments.game : []),
    ...(Array.isArray(parsed.arguments?.game) ? parsed.arguments.game : []),
  ];

  return {
    versionData: {
      ...parentParsed,
      ...parsed,
      libraries: Array.from(libMap.values()),
      arguments:
        mergedJvm.length > 0 || mergedGame.length > 0
          ? { jvm: mergedJvm, game: mergedGame }
          : (parsed.arguments ?? parentParsed.arguments),
      assetIndex: parsed.assetIndex ?? parentParsed.assetIndex,
      assets: parsed.assets ?? parentParsed.assets,
    },
    effectiveVersionId: versionId,
    baseMcVersion: parsed.inheritsFrom ?? '',
  };
};

const readJsonFileWithFallbacks = async (
  relativeSubpath: string,
  gameDirectory: string,
  normalizedHome?: string,
): Promise<string> => {
  const currentOs = getCurrentOs();
  const mcRelativeDir =
    currentOs === 'osx' ? 'Library/Application Support/minecraft' : '.minecraft';

  const candidates = [
    `${gameDirectory}/${relativeSubpath}`,
    ...(normalizedHome
      ? [
          `${normalizedHome}/.crystaltides/${relativeSubpath}`,
          `${normalizedHome}/${mcRelativeDir}/${relativeSubpath}`,
          ...(currentOs === 'windows'
            ? [`${normalizedHome}/AppData/Roaming/.minecraft/${relativeSubpath}`]
            : []),
        ]
      : []),
  ];

  const uniqueCandidates = Array.from(new Set(candidates));

  for (const p of uniqueCandidates) {
    try {
      return await invoke<string>('read_text_file', { path: p });
    } catch {
      // try next candidate
    }
  }
  throw new Error(`File not found: ${relativeSubpath}`);
};

const readVersionManifest = async (
  gameDirectory: string,
  versionId: string,
  mcVersion: string,
  normalizedHome?: string,
): Promise<{ versionData: VersionManifest; effectiveVersionId: string; baseMcVersion: string }> => {
  try {
    const versionJsonContent = await readJsonFileWithFallbacks(
      `versions/${versionId}/${versionId}.json`,
      gameDirectory,
      normalizedHome,
    );
    const parsed = JSON.parse(versionJsonContent) as VersionManifest;
    if (parsed.inheritsFrom) {
      try {
        const parentContent = await readJsonFileWithFallbacks(
          `versions/${parsed.inheritsFrom}/${parsed.inheritsFrom}.json`,
          gameDirectory,
          normalizedHome,
        );
        return mergeParentManifest(JSON.parse(parentContent) as VersionManifest, parsed, versionId);
      } catch (parentErr) {
        logFrontend(
          'WARN',
          `No se pudo leer el manifest padre ${parsed.inheritsFrom}: ${parentErr}`,
        );
      }
    }
    return {
      versionData: parsed,
      effectiveVersionId: versionId,
      baseMcVersion: parsed.inheritsFrom ?? mcVersion,
    };
  } catch (err) {
    logFrontend('WARN', `No se pudo leer el manifest de la versión ${versionId}: ${err}`);
    if (versionId !== mcVersion) {
      try {
        const vanillaContent = await readJsonFileWithFallbacks(
          `versions/${mcVersion}/${mcVersion}.json`,
          gameDirectory,
          normalizedHome,
        );
        return {
          versionData: JSON.parse(vanillaContent) as VersionManifest,
          effectiveVersionId: mcVersion,
          baseMcVersion: mcVersion,
        };
      } catch (vanillaErr) {
        logFrontend('WARN', `Tampoco se pudo leer el manifest base de ${mcVersion}: ${vanillaErr}`);
      }
    }
    logFrontend('ERROR', `Usando manifest mínimo de emergencia para ${mcVersion} (sin librerías).`);
    return {
      versionData: {
        mainClass: 'net.minecraft.client.main.Main',
        libraries: [],
        assetIndex: { id: '17' },
        assets: '17',
      },
      effectiveVersionId: mcVersion,
      baseMcVersion: mcVersion,
    };
  }
};

const resolveJavaRuntime = async (
  mcVer: string,
  params: LaunchParams,
  normalizedHome: string,
  log: (msg: string, level?: string) => void,
): Promise<string> => {
  const requiredJavaVersion = getJavaVersionForMinecraft(mcVer, params.loaderType);
  const runtimesDir = `${normalizedHome}/.crystaltides/runtimes`;

  let javaPath = params.javaPath;
  if (!javaPath || javaPath.startsWith('Auto')) {
    try {
      javaPath = await ensureJava(requiredJavaVersion, runtimesDir, params.javaDistribution);
      log(
        `Java runtime resuelto automáticamente (${params.javaDistribution ?? 'OpenJDK'} Java ${requiredJavaVersion}): ${javaPath}`,
      );
    } catch (e) {
      log(`No se pudo resolver Java automáticamente, usando javaw por defecto: ${e}`, 'WARN');
      javaPath = 'javaw.exe';
    }
  } else {
    log(`Java runtime manual configurado: ${javaPath}`);
  }
  return javaPath;
};

const ensureLoaderInstalled = async (
  params: LaunchParams,
  mcVer: string,
  gameDirectory: string,
  javaPath: string,
  versionId: string,
  onProgress: ((status: string, progress: number) => void) | undefined,
  log: (msg: string, level?: string) => void,
): Promise<string> => {
  if (
    !params.loaderType ||
    params.loaderType === 'vanilla' ||
    !params.loaderVersion ||
    mcVer.startsWith('quilt-loader-') ||
    mcVer.startsWith('fabric-loader-') ||
    mcVer.startsWith('neoforge-') ||
    mcVer.includes('-forge-')
  ) {
    return versionId;
  }

  const loaderJsonPath = `${gameDirectory}/versions/${versionId}/${versionId}.json`;
  let loaderInstalled = false;
  try {
    await invoke<string>('read_text_file', { path: loaderJsonPath });
    loaderInstalled = true;
  } catch {
    loaderInstalled = false;
  }

  if (loaderInstalled) {
    return versionId;
  }

  onProgress?.(uiText().installingLoader.replace('{0}', String(params.loaderType)).replace('{1}', String(params.loaderVersion)), 50);
  log(`Instalador de ${params.loaderType} no detectado localmente. Iniciando auto-instalación...`);
  try {
    await invoke('install_mod_loader', {
      loaderType: params.loaderType,
      loaderVersion: params.loaderVersion,
      mcVersion: mcVer,
      gameDir: gameDirectory,
      javaPath: javaPath || 'javaw.exe',
    });
    log(`Cargador ${params.loaderType} instalado exitosamente.`);
    return versionId;
  } catch (loaderErr) {
    log(
      `No se pudo instalar cargador ${params.loaderType}: ${loaderErr}. Continuando con versión base vanilla ${mcVer}.`,
      'WARN',
    );
    return mcVer;
  }
};

const applyHardwareAndGpuOptimizations = async (
  params: LaunchParams,
  _gameDirectory: string,
  log: (msg: string, level?: string) => void,
  javaVersion?: number,
): Promise<string[]> => {
  if (params.useOptimization === false) {
    return [];
  }
  let hwRecommendedFlags: string[] = [];
  try {
    const [hwProfile, gpuProfile] = await Promise.all([
      fetchHardwareProfile(javaVersion),
      fetchGpuProfile(),
    ]);

    if (hwProfile?.jvm_recommended_flags) {
      hwRecommendedFlags = hwProfile.jvm_recommended_flags;
      log(
        `Optimización CPU (${hwProfile.brand}): P/E Cores: ${hwProfile.is_hybrid}, X3D: ${hwProfile.is_ryzen_x3d_dual_ccd}, Mask: 0x${hwProfile.recommended_affinity_mask.toString(16)}`,
      );
    }

    if (gpuProfile) {
      const vramStr = gpuProfile.vram_mb != null ? `${gpuProfile.vram_mb}MB` : 'N/A';
      log(
        `Optimización GPU detectada: ${gpuProfile.model} (${gpuProfile.vendor}) - Tier: ${gpuProfile.tier}, VRAM: ${vramStr}`,
      );
    }
  } catch (optErr) {
    log(`Nota al aplicar optimizaciones de hardware: ${optErr}`, 'WARN');
  }
  return hwRecommendedFlags;
};

const syncOptionsFile = async (
  gameDirectory: string,
  fullscreen: boolean | undefined,
  log: (msg: string, level?: string) => void,
): Promise<void> => {
  try {
    const optionsPath = `${gameDirectory}/options.txt`;
    let optionsContent = '';
    try {
      optionsContent = await invoke<string>('read_text_file', { path: optionsPath });
    } catch {
      // options.txt might not exist yet
    }

    if (optionsContent) {
      let updated = optionsContent;
      if (!fullscreen) {
        updated = updated
          .replace(/^fullscreen:true$/gm, 'fullscreen:false')
          .replace(/^exclusiveFullscreen:true$/gm, 'exclusiveFullscreen:false');
      } else {
        updated = updated.replace(/^fullscreen:false$/gm, 'fullscreen:true');
      }
      if (updated !== optionsContent) {
        await invoke('write_text_file', { path: optionsPath, content: updated });
      }
    }
  } catch (optErr) {
    log(`Nota al sincronizar options.txt: ${optErr}`, 'WARN');
  }
};

const dispatchMinecraftProcess = async (
  javaPath: string,
  fullArgs: string[],
  gameDirectory: string,
  params: LaunchParams,
  log: (msg: string, level?: string) => void,
): Promise<number> => {
  try {
    const pid = await invoke<number>('launch_minecraft', {
      javaPath,
      args: fullArgs,
      gameDir: gameDirectory,
      profileId: params.profileId ?? null,
      preLaunchCommand: params.preLaunchCommand ?? null,
      wrapperCommand: params.wrapperCommand ?? null,
      postExitCommand: params.postExitCommand ?? null,
      environmentVariables: params.environmentVariables ?? null,
    });
    log(`Proceso de Minecraft despachado exitosamente con PID: ${pid}`);
    return pid;
  } catch (invokeErr) {
    log(`Error invocando launch_minecraft: ${invokeErr}`, 'ERROR');
    throw invokeErr;
  }
};

const resolveHomeDirectory = async (): Promise<string> => {
  let homeDir: string | null = null;
  try {
    homeDir = await invoke<string | null>('get_home_dir');
  } catch {
    // Browser preview mode fallback
  }
  return (homeDir ?? 'C:/Users/Default').replace(/\\/g, '/');
};

const prepareBaseMinecraftVersion = async (
  mcVer: string,
  gameDirectory: string,
  normalizedHome: string,
  log: (msg: string, level?: string) => void,
): Promise<void> => {
  try {
    await invoke('prepare_minecraft_version', {
      versionId: mcVer,
      gameDir: gameDirectory,
    });
  } catch (prepErr) {
    log(`Nota al preparar versión base ${mcVer}: ${prepErr}`, 'WARN');
    try {
      await readVersionManifest(gameDirectory, mcVer, mcVer, normalizedHome);
    } catch {
      throw new Error(
        uiText().versionUnavailable.replace('{0}', String(mcVer)).replace('{1}', String(prepErr)),
      );
    }
  }
};

const resolveAgentArgs = async (
  params: LaunchParams,
  gameDirectory: string,
  requiredJavaVersion: number,
  log: (msg: string, level?: string) => void,
): Promise<string[]> => {
  if (params.useOptimization === false || requiredJavaVersion < 17) {
    return [];
  }
  try {
    await invoke('prepare_crystal_agent', { gameDir: gameDirectory });
    const agentArgs = await getAgentJvmArgs(gameDirectory);
    if (agentArgs.length > 0) {
      log(`Crystal Agent JVM inyectado: ${agentArgs.map((arg) => redact(arg)).join(' ')}`);
    }
    return agentArgs;
  } catch (agentErr) {
    log(`Nota al obtener Crystal Agent JVM: ${agentErr}`, 'WARN');
    return [];
  }
};

export const launchGame = async (
  params: LaunchParams,
  onProgress?: (status: string, progress: number) => void,
  isCancelled?: () => boolean,
): Promise<number> => {
  const log = (msg: string, level = 'INFO') => {
    logFrontend(level, msg);
  };

  try {
    if (isCancelled?.()) {
      throw new Error('Lanzamiento cancelado por el usuario.');
    }

    const rawMcVer = params.mcVersion ?? '1.21.1';
    const mcVer = extractCleanMinecraftVersion(rawMcVer);
    log(
      `Iniciando secuencia de lanzamiento para versión: ${mcVer} (${params.loaderType ?? 'vanilla'})`,
    );
    onProgress?.('Resolviendo directorios del juego...', 10);

    const normalizedHome = await resolveHomeDirectory();
    const gameDirectory = params.gameDir ?? `${normalizedHome}/.crystaltides`;

    onProgress?.(uiText().loadingMcProfile, 20);
    let versionId = resolveVersionId(params);
    log(`Perfil de versión resuelto: ${versionId}`);

    onProgress?.(uiText().verifyingFiles, 35);
    await prepareBaseMinecraftVersion(mcVer, gameDirectory, normalizedHome, log);

    onProgress?.(uiText().checkingJavaEnv, 40);
    const javaPath = await resolveJavaRuntime(mcVer, params, normalizedHome, log);
    onProgress?.(uiText().verifyingLoader, 50);

    if (isCancelled?.()) {
      log('Lanzamiento cancelado por el usuario antes de instalar loader.', 'WARN');
      throw new Error('Lanzamiento cancelado por el usuario.');
    }

    versionId = await ensureLoaderInstalled(
      params,
      mcVer,
      gameDirectory,
      javaPath,
      versionId,
      onProgress,
      log,
    );

    const { versionData, effectiveVersionId, baseMcVersion } = await readVersionManifest(
      gameDirectory,
      versionId,
      mcVer,
      normalizedHome,
    );
    versionId = effectiveVersionId;
    const effectiveMc = baseMcVersion ?? mcVer;
    const mainClass = versionData.mainClass ?? 'net.minecraft.client.main.Main';

    onProgress?.(uiText().buildingArgs, 80);
    const cpString = await buildClasspath(
      gameDirectory,
      versionId,
      effectiveMc,
      versionData,
      normalizedHome,
    );

    const requiredJavaVersion = getJavaVersionForMinecraft(mcVer, params.loaderType);

    const hwRecommendedFlags = await applyHardwareAndGpuOptimizations(
      params,
      gameDirectory,
      log,
      requiredJavaVersion,
    );

    const agentArgs = await resolveAgentArgs(params, gameDirectory, requiredJavaVersion, log);

    const rawJvmArgs = buildJvmArgs({
      versionData,
      params,
      gameDirectory,
      versionId,
      cpString,
      hwRecommendedFlags,
      agentArgs,
      requiredJavaVersion,
      mcVersion: effectiveMc,
    });

    const jvmArgs = sanitizeJvmArgs(rawJvmArgs, params.javaArgs);

    const gameArgs = buildGameArgs(
      versionData,
      params,
      versionId,
      effectiveMc,
      gameDirectory,
      normalizedHome,
    );
    const fullArgs = [...jvmArgs, mainClass, ...gameArgs];

    log(
      `Main class: ${mainClass}, argumentos JVM/Juego: ${fullArgs.length} tokens, RAM: ${params.maxRam || 4096}MB`,
    );

    await syncOptionsFile(gameDirectory, params.fullscreen, log);

    onProgress?.(uiText().startingProcess, 92);
    console.log(
      `[Launcher] Executing Java at ${javaPath} with args:`,
      fullArgs.map((a) => redact(a)),
    );

    if (isCancelled?.()) {
      log('Lanzamiento cancelado por el usuario antes de despachar el proceso.', 'WARN');
      throw new Error('Lanzamiento cancelado por el usuario.');
    }

    const pid = await dispatchMinecraftProcess(javaPath, fullArgs, gameDirectory, params, log);

    onProgress?.(uiText().mcRunningBang, 100);
    return pid;
  } catch (err) {
    log(
      `Fallo crítico al iniciar el juego: ${err instanceof Error ? err.message : String(err)}`,
      'ERROR',
    );
    console.error('[Launcher] Failed to launch game:', err);
    throw err;
  }
};

export const killGame = async (): Promise<boolean> => {
  try {
    return await invoke<boolean>('kill_minecraft');
  } catch (err) {
    console.error('[Launcher] Failed to kill game process:', err);
    return false;
  }
};

export const checkGameRunning = async (): Promise<boolean> => {
  try {
    return await invoke<boolean>('is_game_running');
  } catch {
    return false;
  }
};

export {
  isLibraryAllowed,
  isLibraryArchAllowed,
  isRuleAllowed,
  getCurrentArch,
  resolveLibraryPath,
  resolveActiveGc,
  isConflictingGcArg,
  shouldKeepJvmArg,
  ensureActiveGcPresent,
  resolveOptimizationJvmFlags,
  extractCustomGameArgs,
  buildResolutionArgs,
  buildGameArgs,
  resolveVersionId,
  mergeParentManifest,
};
