import React from 'react';
import {
  LauncherState,
  useT,
} from '../../../store/launcherStore';
import {
  SettingsWallpaperSubSection,
  type SettingsWallpaperSubSectionProps,
} from './personalization/SettingsWallpaperSubSection';
import {
  SettingsAccentColorSubSection,
  type SettingsAccentColorSubSectionProps,
} from './personalization/SettingsAccentColorSubSection';
import {
  SettingsGuiThemeSubSection,
  type SettingsGuiThemeSubSectionProps,
} from './personalization/SettingsGuiThemeSubSection';

export interface SettingsPersonalizationSectionProps {
  accentColor: string;
  guiTheme: LauncherState['guiTheme'];
  customUrlInput: string;
  setCustomUrlInput: (v: string) => void;
  wallpaperFeedback: { type: 'success' | 'error'; message: string } | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  activeWallpaperId: string | null;
  customWallpaperUrl: string | null;
  isVideoWallpaper: boolean;
  wallpaperMuted: boolean;
  wallpaperVolume: number;
  handleResetWallpaper: () => void;
  handleSelectPreset: (id: string) => void;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleApplyUrl: (urlToApply?: string) => void;
  t?: ReturnType<typeof useT>;
}

export const SettingsPersonalizationSection: React.FC<SettingsPersonalizationSectionProps> = ({
  accentColor,
  guiTheme,
  customUrlInput,
  setCustomUrlInput,
  wallpaperFeedback,
  fileInputRef,
  activeWallpaperId,
  customWallpaperUrl,
  isVideoWallpaper,
  wallpaperMuted,
  wallpaperVolume,
  handleResetWallpaper,
  handleSelectPreset,
  handleFileChange,
  handleApplyUrl,
  t: propT,
}) => {
  const storeT = useT();
  const t = propT || storeT;

  return (
    <>
      <SettingsWallpaperSubSection
        customWallpaperUrl={customWallpaperUrl}
        activeWallpaperId={activeWallpaperId}
        isVideoWallpaper={isVideoWallpaper}
        wallpaperMuted={wallpaperMuted}
        wallpaperVolume={wallpaperVolume}
        customUrlInput={customUrlInput}
        setCustomUrlInput={setCustomUrlInput}
        wallpaperFeedback={wallpaperFeedback}
        fileInputRef={fileInputRef}
        handleResetWallpaper={handleResetWallpaper}
        handleSelectPreset={handleSelectPreset}
        handleFileChange={handleFileChange}
        handleApplyUrl={handleApplyUrl}
        t={t}
      />
      <SettingsAccentColorSubSection accentColor={accentColor} t={t} />
      <SettingsGuiThemeSubSection guiTheme={guiTheme} accentColor={accentColor} t={t} />
    </>
  );
};

export {
  SettingsWallpaperSubSection,
  SettingsAccentColorSubSection,
  SettingsGuiThemeSubSection,
};
export type {
  SettingsWallpaperSubSectionProps,
  SettingsAccentColorSubSectionProps,
  SettingsGuiThemeSubSectionProps,
};
