import React from 'react';
import { Box, Sword, Feather, Flame, Shield, Sparkles } from 'lucide-react';
import { SelectOption } from '../common/CustomSelect';
import { LoaderIconBadge } from '../common/LoaderIcons';
import { LoaderType, resolveEffectiveLoaderVersion } from '../../store/launcherStore';
import { GameInstance } from '../../services/instanceService';

export type InstanceIcon = 'cube' | 'sword' | 'feather' | 'flame' | 'shield' | 'crystal';

export const AVAILABLE_ICONS: readonly InstanceIcon[] = [
  'cube',
  'sword',
  'feather',
  'flame',
  'shield',
  'crystal',
];

export const DEFAULT_VERSIONS: readonly string[] = [
  '1.21.1',
  '1.21',
  '1.20.4',
  '1.20.1',
  '1.19.4',
  '1.18.2',
  '1.16.5',
  '1.12.2',
  '1.8.9',
];

export const INSTANCE_LOADER_OPTIONS: SelectOption[] = [
  {
    label: 'NeoForge',
    value: 'neoforge',
    icon: React.createElement(LoaderIconBadge, { type: 'neoforge', size: 20 }),
  },
  {
    label: 'Fabric',
    value: 'fabric',
    icon: React.createElement(LoaderIconBadge, { type: 'fabric', size: 20 }),
  },
  {
    label: 'Forge',
    value: 'forge',
    icon: React.createElement(LoaderIconBadge, { type: 'forge', size: 20 }),
  },
  {
    label: 'Quilt',
    value: 'quilt',
    icon: React.createElement(LoaderIconBadge, { type: 'quilt', size: 20 }),
  },
  {
    label: 'Vanilla',
    value: 'vanilla',
    icon: React.createElement(LoaderIconBadge, { type: 'vanilla', size: 20 }),
  },
];

export const RESOLUTION_PRESETS = [
  { label: '1080p', w: '1920', h: '1080' },
  { label: '900p', w: '1600', h: '900' },
  { label: '4:3 PvP', w: '1440', h: '1080' },
  { label: '720p', w: '1280', h: '720' },
] as const;

export const BORDER_WHITE_10 = '1px solid rgba(255, 255, 255, 0.1)';
export const BG_BLACK_30 = 'rgba(0, 0, 0, 0.3)';
export const EMPTY_SELECT_OPTIONS: SelectOption[] = [];
export const JUSTIFY_SPACE_BETWEEN = 'space-between' as const;

export const getIconComponent = (icon: InstanceIcon): React.ReactElement => {
  switch (icon) {
    case 'crystal':
      return React.createElement(Sparkles, { style: { width: '22px', height: '22px', color: '#16A085' } });
    case 'sword':
      return React.createElement(Sword, { style: { width: '22px', height: '22px', color: '#38bdf8' } });
    case 'feather':
      return React.createElement(Feather, { style: { width: '22px', height: '22px', color: '#ec4899' } });
    case 'flame':
      return React.createElement(Flame, { style: { width: '22px', height: '22px', color: '#ef4444' } });
    case 'shield':
      return React.createElement(Shield, { style: { width: '22px', height: '22px', color: '#8b5cf6' } });
    case 'cube':
    default:
      return React.createElement(Box, { style: { width: '22px', height: '22px', color: '#22c55e' } });
  }
};

export const detectLoaderFromVersion = (version: string, currentLoader: LoaderType): LoaderType => {
  const lower = version.toLowerCase();
  if (lower.includes('quilt')) return 'quilt';
  if (lower.includes('fabric')) return 'fabric';
  if (lower.includes('neoforge')) return 'neoforge';
  if (lower.includes('forge')) return 'forge';
  return currentLoader;
};

const isCompositeVersion = (version: string): boolean => {
  const lower = version.toLowerCase();
  return (
    lower.includes('quilt') ||
    lower.includes('fabric') ||
    lower.includes('neoforge') ||
    lower.includes('forge')
  );
};

export const buildVersionOptions = (availableVersions: string[]): SelectOption[] => {
  const versions = availableVersions.length > 0 ? availableVersions : DEFAULT_VERSIONS;
  return versions.map((v) => ({
    label: isCompositeVersion(v) ? v : `Minecraft ${v}`,
    value: v,
  }));
};

export const hasAdvancedRes = (instance?: GameInstance | null): boolean => {
  return Boolean(instance?.resolutionWidth ?? instance?.fullscreen);
};

export const hasAdvancedHooks = (instance?: GameInstance | null): boolean => {
  return Boolean(
    instance?.preLaunchCommand ??
    instance?.wrapperCommand ??
    instance?.postExitCommand ??
    instance?.environmentVariables ??
    instance?.maxRamGb,
  );
};

export interface FormInitialValues {
  name: string;
  mcVersion: string;
  loaderType: LoaderType;
  loaderVersion: string;
  icon: InstanceIcon;
  maxRamGb: string;
  resolutionWidth: string;
  resolutionHeight: string;
  fullscreen: boolean;
  preLaunchCommand: string;
  wrapperCommand: string;
  postExitCommand: string;
  environmentVariables: string;
  showAdvancedRes: boolean;
  showAdvancedHooks: boolean;
}

export const getFormInitialValues = (instance?: GameInstance | null): FormInitialValues => {
  return {
    name: instance?.name ?? '',
    mcVersion: instance?.mcVersion ?? '1.21.1',
    loaderType: instance?.loaderType ?? 'neoforge',
    loaderVersion:
      instance?.loaderVersion ??
      (instance?.loaderType === 'vanilla'
        ? ''
        : (resolveEffectiveLoaderVersion(
            instance?.loaderType ?? 'neoforge',
            undefined,
            instance?.mcVersion ?? '1.21.1',
          ) ?? '')),
    icon: instance?.icon ?? 'cube',
    maxRamGb: instance?.maxRamGb ? String(instance.maxRamGb) : '',
    resolutionWidth: instance?.resolutionWidth ? String(instance.resolutionWidth) : '',
    resolutionHeight: instance?.resolutionHeight ? String(instance.resolutionHeight) : '',
    fullscreen: Boolean(instance?.fullscreen),
    preLaunchCommand: instance?.preLaunchCommand ?? '',
    wrapperCommand: instance?.wrapperCommand ?? '',
    postExitCommand: instance?.postExitCommand ?? '',
    environmentVariables: instance?.environmentVariables ?? '',
    showAdvancedRes: hasAdvancedRes(instance),
    showAdvancedHooks: hasAdvancedHooks(instance),
  };
};

const parseOptionalPositiveInt = (value: string): number | undefined => {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const sanitizeOptionalText = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed || undefined;
};

export interface InstancePayloadInput {
  formName: string;
  formMcVersion: string;
  formLoader: LoaderType;
  formLoaderVersion?: string;
  formIcon: InstanceIcon;
  formMaxRam: string;
  formWidth: string;
  formHeight: string;
  formFullscreen: boolean;
  formPreLaunch: string;
  formWrapper: string;
  formPostExit: string;
  formEnvVars: string;
  initialInstance?: GameInstance | null;
}

export const buildInstancePayload = (
  input: InstancePayloadInput,
): Omit<GameInstance, 'id' | 'createdAt'> => {
  const trimmedName = input.formName.trim();
  const finalName = trimmedName || `Minecraft ${input.formMcVersion} (${input.formLoader})`;
  let existingLoaderVersion = input.formLoaderVersion;
  if (
    existingLoaderVersion === undefined &&
    input.initialInstance?.loaderType === input.formLoader
  ) {
    existingLoaderVersion = input.initialInstance?.loaderVersion;
  }

  const finalLoaderVersion =
    input.formLoader === 'vanilla'
      ? undefined
      : (existingLoaderVersion ??
        resolveEffectiveLoaderVersion(input.formLoader, undefined, input.formMcVersion));

  return {
    name: finalName,
    mcVersion: input.formMcVersion,
    loaderType: input.formLoader,
    loaderVersion: finalLoaderVersion,
    icon: input.formIcon,
    maxRamGb: parseOptionalPositiveInt(input.formMaxRam),
    resolutionWidth: parseOptionalPositiveInt(input.formWidth),
    resolutionHeight: parseOptionalPositiveInt(input.formHeight),
    fullscreen: input.formFullscreen,
    preLaunchCommand: sanitizeOptionalText(input.formPreLaunch),
    wrapperCommand: sanitizeOptionalText(input.formWrapper),
    postExitCommand: sanitizeOptionalText(input.formPostExit),
    environmentVariables: sanitizeOptionalText(input.formEnvVars),
  };
};
