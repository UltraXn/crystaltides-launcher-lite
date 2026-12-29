import React from 'react';
import {
  LauncherState,
  DockConfig,
  Language,
  useT,
} from '../../../store/launcherStore';
import { AppUpdateInfo } from '../../../services/updateService';
import { useSettingsWallpaper } from './useSettingsWallpaper';
import { SettingsLanguageSection } from './SettingsLanguageSection';
import { SettingsWallpaperSubSection } from './personalization/SettingsWallpaperSubSection';
import { SettingsAccentColorSubSection } from './personalization/SettingsAccentColorSubSection';
import { SettingsGuiThemeSubSection } from './personalization/SettingsGuiThemeSubSection';
import { SettingsLivePreview } from './SettingsLivePreview';
import type { SettingsCategory } from './SettingsSidebar';
import { SettingsDockSection } from './SettingsDockSection';
import { SettingsPluginSdkSection } from './SettingsPluginSdkSection';
import { SettingsAdvancedSection } from './SettingsAdvancedSection';
import { SettingsDiagnosticsSection } from './SettingsDiagnosticsSection';
import { SettingsUpdatesSection } from './SettingsUpdatesSection';
import { SettingsMaintenanceSection } from './SettingsMaintenanceSection';

export interface SettingsModalBodyProps {
  category: SettingsCategory;
  language: Language;
  accentColor: string;
  guiTheme: LauncherState['guiTheme'];
  dockConfig: DockConfig;
  wallpaperState: ReturnType<typeof useSettingsWallpaper>;
  activeWallpaperId: string;
  customWallpaperUrl: string | null;
  isVideoWallpaper: boolean;
  wallpaperMuted: boolean;
  wallpaperVolume: number;
  keepLauncher: boolean;
  setKeepLauncher: (val: boolean) => void;
  disableBgAnim: boolean;
  setDisableBgAnim: (val: boolean) => void;
  disableAnimations: boolean;
  setDisableAnimations: (val: boolean) => void;
  disableHardwareAccel: boolean;
  onHardwareAccelToggle: (val: boolean) => void;
  launcherDir: string;
  javaDistribution: 'adoptium' | 'graalvm';
  setJavaDistribution: (val: 'adoptium' | 'graalvm') => void;
  onOpenLogViewer: () => void;
  isCheckingUpdate: boolean;
  updateFeedback: { type: 'success' | 'available' | 'info'; message: string } | null;
  foundUpdate: AppUpdateInfo | null;
  onCheckUpdates: () => void;
  onShowUpdaterModal: () => void;
  t: ReturnType<typeof useT>;
}

export const SettingsModalBody: React.FC<SettingsModalBodyProps> = ({
  category,
  language,
  accentColor,
  guiTheme,
  dockConfig,
  wallpaperState,
  activeWallpaperId,
  customWallpaperUrl,
  isVideoWallpaper,
  wallpaperMuted,
  wallpaperVolume,
  keepLauncher,
  setKeepLauncher,
  disableBgAnim,
  setDisableBgAnim,
  disableAnimations,
  setDisableAnimations,
  disableHardwareAccel,
  onHardwareAccelToggle,
  launcherDir,
  javaDistribution,
  setJavaDistribution,
  onOpenLogViewer,
  isCheckingUpdate,
  updateFeedback,
  foundUpdate,
  onCheckUpdates,
  onShowUpdaterModal,
  t,
}) => {
  return (
    <div className={`settings-modal-body settings-category-${category}`}>
      {category === 'appearance' && (
        <>
          <div className="settings-column">
            <div>
              <SettingsLivePreview />
              <p className="settings-preview-note">{t.settings.previewNote}</p>
            </div>
            <SettingsWallpaperSubSection
              customWallpaperUrl={customWallpaperUrl}
              activeWallpaperId={activeWallpaperId}
              isVideoWallpaper={isVideoWallpaper}
              wallpaperMuted={wallpaperMuted}
              wallpaperVolume={wallpaperVolume}
              customUrlInput={wallpaperState.customUrlInput}
              setCustomUrlInput={wallpaperState.setCustomUrlInput}
              wallpaperFeedback={wallpaperState.wallpaperFeedback}
              fileInputRef={wallpaperState.fileInputRef}
              handleResetWallpaper={wallpaperState.handleResetWallpaper}
              handleSelectPreset={wallpaperState.handleSelectPreset}
              handleFileChange={wallpaperState.handleFileChange}
              handleApplyUrl={wallpaperState.handleApplyUrl}
              t={t}
            />
          </div>
          <div className="settings-column">
            <SettingsAccentColorSubSection accentColor={accentColor} t={t} />
            <SettingsGuiThemeSubSection guiTheme={guiTheme} accentColor={accentColor} t={t} />
          </div>
        </>
      )}
      {category === 'dock' && (
        <SettingsDockSection dockConfig={dockConfig} accentColor={accentColor} t={t} />
      )}
      {category === 'extensions' && <SettingsPluginSdkSection />}
      {category === 'system' && (
        <div className="settings-columns">
          <SettingsLanguageSection language={language} t={t} />
          <SettingsAdvancedSection
            keepLauncher={keepLauncher}
            setKeepLauncher={setKeepLauncher}
            disableBgAnim={disableBgAnim}
            setDisableBgAnim={setDisableBgAnim}
            disableAnimations={disableAnimations}
            setDisableAnimations={setDisableAnimations}
            disableHardwareAccel={disableHardwareAccel}
            onHardwareAccelToggle={onHardwareAccelToggle}
            t={t}
          />
          <SettingsDiagnosticsSection
            launcherDir={launcherDir}
            javaDistribution={javaDistribution}
            setJavaDistribution={setJavaDistribution}
            onOpenLogViewer={onOpenLogViewer}
            t={t}
          />
          <SettingsUpdatesSection
            isCheckingUpdate={isCheckingUpdate}
            updateFeedback={updateFeedback}
            foundUpdate={foundUpdate}
            onCheckUpdates={onCheckUpdates}
            onShowUpdaterModal={onShowUpdaterModal}
            t={t}
          />
          <SettingsMaintenanceSection t={t} />
        </div>
      )}
    </div>
  );
};
