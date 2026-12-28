import { isVideoSource } from './wallpaperStorage';
import { uiText } from '../i18n/uiText';
import { DEFAULT_ACCENT, PLAY_GREEN } from '../config/accent';

export const isNearOpacity = (current: number, target: number): boolean =>
  Math.abs(current - target) < 0.01;

export const getLoaderStatusColor = (status: { success?: boolean; loading?: boolean }): string => {
  if (status.success) return PLAY_GREEN;
  if (status.loading) return 'var(--accent-text)';
  return '#f43f5e';
};

export const getCustomWallpaperLabel = (url: string, isVideo: boolean): string => {
  if (isVideo || isVideoSource(url)) return uiText().videoInUse;
  if (url.toLowerCase().includes('.gif') || url.startsWith('data:image/gif')) {
    return 'GIF animado en uso';
  }
  return uiText().customBgInUse;
};

export const resolveActiveBtnColor = (
  btnId: string,
  customColors?: Record<string, string> | Partial<Record<string, string>>,
  startBtnColorMode?: string,
  customStartBtnColor?: string,
  fallbackAccent?: string,
): string => {
  if (customColors?.[btnId]) return customColors[btnId];
  if (btnId === 'launch') {
    if (startBtnColorMode === 'custom' && customStartBtnColor) {
      return customStartBtnColor;
    }
    if (startBtnColorMode === 'accent' && fallbackAccent) return fallbackAccent;
    return PLAY_GREEN;
  }
  return fallbackAccent ?? DEFAULT_ACCENT;
};

export const extractCleanMinecraftVersion = (raw: string): string => {
  if (!raw) return '1.21.1';
  let clean = raw.trim();
  // Strip trailing parenthesized tags (e.g. "(quilt)", "(Vanilla)", "(official)")
  clean = clean.replace(/\s*\([^()]*\)\s*$/, '').trim();

  if (clean.startsWith('quilt-loader-') || clean.startsWith('fabric-loader-')) {
    const parts = clean.split('-');
    return parts[parts.length - 1];
  }
  if (clean.includes('-forge-')) {
    return clean.split('-forge-')[0];
  }
  if (clean.startsWith('neoforge-')) {
    const mcVersion = minecraftVersionOfNeoForge(clean.replace('neoforge-', ''));
    if (mcVersion) return mcVersion;
  }
  return clean;
};

// Hasta 1.21.x NeoForge numera <menor>.<parche>.<build> de Minecraft 1.x: 21.1.252 -> 1.21.1 y
// 20.4.80 -> 1.20.4 (47.x es el Forge de 1.20.1). Desde 26.1 sigue la versión de Minecraft,
// <año>.<drop>.<hotfix>.<build>: 26.1.2.122 -> 26.1.2 y 26.2.0.93 -> 26.2
const minecraftVersionOfNeoForge = (neoforgeVersion: string): string | undefined => {
  const [major, minor, hotfix] = neoforgeVersion.split('.');
  if (minor === undefined) return undefined;
  if (Number(major) >= 26) {
    return hotfix && hotfix !== '0' ? `${major}.${minor}.${hotfix}` : `${major}.${minor}`;
  }
  if (major === '20' || major === '21') {
    return minor !== '0' ? `1.${major}.${minor}` : `1.${major}`;
  }
  if (major === '47') return '1.20.1';
  return `1.${major}`;
};

export const getDefaultNeoForgeVersion = (rawMc: string): string => {
  const clean = extractCleanMinecraftVersion(rawMc);
  if (clean === '1.20.1' || clean === '47.1') return '47.1.106';
  if (clean === '1.20.4') return '20.4.253';
  if (clean === '1.20.6') return '20.6.144';
  if (clean === '1.21.0' || clean === '1.21') return '21.0.167';
  if (clean === '1.21.1') return '21.1.268';
  if (clean === '1.21.3') return '21.3.100';
  if (clean === '1.21.4') return '21.4.161';
  if (clean === '26.1' || clean.startsWith('26.1.')) return '26.1.2.122';
  if (clean === '26.2' || clean.startsWith('26.2.')) return '26.2.0.93';
  if (clean === '26.3' || clean.startsWith('26.3.')) return '26.3.0.94';

  const parts = clean.split('.');
  if (parts.length >= 2 && parts[0] === '1') {
    const minor = parts[1];
    const patch = parts[2] ?? '0';
    if (minor === '20' || minor === '21') {
      return `${minor}.${patch}.0`;
    }
  }
  return '21.1.268';
};

export const extractLoaderVersionFromCompound = (
  raw: string,
  _loaderType?: string,
): string | undefined => {
  if (!raw) return undefined;
  const clean = raw.trim().replace(/\s*\([^()]*\)\s*$/, '').trim();

  // Pattern: quilt-loader-<loaderVersion>-<mcVersion> or fabric-loader-<loaderVersion>-<mcVersion>
  const loaderMatch = /^(?:quilt|fabric)-loader-(.+)-[^-]+$/i.exec(clean);
  if (loaderMatch) {
    return loaderMatch[1];
  }

  // Pattern: <mcVersion>-forge-<loaderVersion>
  const forgeMatch = /^[^-]+-forge-(.+)$/i.exec(clean);
  if (forgeMatch) {
    return forgeMatch[1];
  }

  // Pattern: neoforge-<loaderVersion>
  const neoforgeMatch = /^neoforge-(.+)$/i.exec(clean);
  if (neoforgeMatch) {
    return neoforgeMatch[1];
  }

  return undefined;
};

