import React, { useState, useEffect, Suspense } from 'react';
import {
  useLauncherStore,
  launcherActions,
  LauncherState,
  useT,
} from '../../store/launcherStore';
import { SettingsPluginSdkSection } from './settings/SettingsPluginSdkSection';
import { invoke } from '@tauri-apps/api/core';
const LogViewerModal = React.lazy(() =>
  import('./LogViewerModal').then((m) => ({ default: m.LogViewerModal })),
);
const ButtonCustomizerModal = React.lazy(() =>
  import('./ButtonCustomizerModal').then((m) => ({ default: m.ButtonCustomizerModal })),
);
const UpdaterModal = React.lazy(() =>
  import('./UpdaterModal').then((m) => ({ default: m.UpdaterModal })),
);
import { checkForAppUpdates, type AppUpdateInfo } from '../../services/updateService';
import {
  SettingsMinecraftSection,
  type SettingsMinecraftSectionProps,
} from './settings/SettingsMinecraftSection';
import {
  SettingsPersonalizationSection,
  type SettingsPersonalizationSectionProps,
} from './settings/SettingsPersonalizationSection';
import {
  SettingsDockSection,
  type SettingsDockSectionProps,
} from './settings/SettingsDockSection';
import {
  SettingsLanguageSection,
  type SettingsLanguageSectionProps,
} from './settings/SettingsLanguageSection';
import {
  SettingsDiagnosticsSection,
  type SettingsDiagnosticsSectionProps,
} from './settings/SettingsDiagnosticsSection';
import {
  SettingsAdvancedSection,
  type SettingsAdvancedSectionProps,
} from './settings/SettingsAdvancedSection';
import {
  SettingsUpdatesSection,
  type SettingsUpdatesSectionProps,
} from './settings/SettingsUpdatesSection';
import {
  SettingsMaintenanceSection,
  type SettingsMaintenanceSectionProps,
} from './settings/SettingsMaintenanceSection';
import {
  SettingsHwRestartModal,
  type SettingsHwRestartModalProps,
} from './settings/SettingsHwRestartModal';
import {
  SettingsModalHeader,
  type SettingsModalHeaderProps,
} from './settings/SettingsModalHeader';
import {
  SettingsInstancesLinkCard,
  type SettingsInstancesLinkCardProps,
} from './settings/SettingsInstancesLinkCard';
import { useSettingsWallpaper } from './settings/useSettingsWallpaper';

export const SettingsModal: React.FC = () => {
  const activeModal = useLauncherStore((s: LauncherState) => s.activeModal);
  const settings = useLauncherStore((s: LauncherState) => s.settings);
  const activeWallpaperId = useLauncherStore((s: LauncherState) => s.activeWallpaperId);
  const customWallpaperUrl = useLauncherStore((s: LauncherState) => s.customWallpaperUrl);
  const isVideoWallpaper = useLauncherStore((s: LauncherState) => s.isVideoWallpaper);
  const wallpaperMuted = useLauncherStore((s: LauncherState) => s.wallpaperMuted);
  const wallpaperVolume = useLauncherStore((s: LauncherState) => s.wallpaperVolume);
  const accentColor = useLauncherStore((s: LauncherState) => s.accentColor);
  const guiTheme = useLauncherStore((s: LauncherState) => s.guiTheme);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const language = useLauncherStore((s: LauncherState) => s.language);
  const t = useT();

  const [javaDistribution, setJavaDistribution] = useState<'adoptium' | 'graalvm'>(
    settings.javaDistribution ?? 'adoptium',
  );
  const [keepLauncher, setKeepLauncher] = useState(!settings.autoCloseLauncher);
  const [disableBgAnim, setDisableBgAnim] = useState(settings.disableBgAnim ?? false);
  const [disableAnimations, setDisableAnimations] = useState(settings.disableAnimations ?? false);
  const [disableHardwareAccel, setDisableHardwareAccel] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ct_disable_hw_accel') === 'true';
  });
  const [showHwRestartModal, setShowHwRestartModal] = useState(false);
  const [pendingHwAccel, setPendingHwAccel] = useState<boolean | null>(null);
  const [launcherDir, setLauncherDir] = useState('C:\\Users\\Default\\.crystaltides');
  const [isLogViewerOpen, setIsLogViewerOpen] = useState(false);

  // Updates state
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateFeedback, setUpdateFeedback] = useState<{
    type: 'success' | 'available' | 'info';
    message: string;
  } | null>(null);
  const [foundUpdate, setFoundUpdate] = useState<AppUpdateInfo | null>(null);
  const [showUpdaterModal, setShowUpdaterModal] = useState(false);

  // Wallpaper management
  const wallpaperState = useSettingsWallpaper();

  useEffect(() => {
    if (activeModal !== 'settings') return;
    invoke<string | null>('get_home_dir')
      .then((home) => {
        if (home) {
          setLauncherDir(`${home}\\.crystaltides`);
        }
      })
      .catch(() => {});
  }, [activeModal]);

  useEffect(() => {
    if (activeModal !== 'settings') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        launcherActions.closeModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeModal]);

  useEffect(() => {
    if (activeModal === 'settings') {
      setKeepLauncher(!settings.autoCloseLauncher);
      setDisableBgAnim(settings.disableBgAnim ?? false);
      setDisableAnimations(settings.disableAnimations ?? false);
      setDisableHardwareAccel(
        typeof window !== 'undefined' &&
          window.localStorage.getItem('ct_disable_hw_accel') === 'true',
      );
    }
  }, [
    activeModal,
    settings.autoCloseLauncher,
    settings.disableBgAnim,
    settings.disableAnimations,
  ]);

  if (activeModal !== 'settings') return null;

  const handleSave = () => {
    if (disableHardwareAccel) {
      localStorage.setItem('ct_disable_hw_accel', 'true');
    } else {
      localStorage.removeItem('ct_disable_hw_accel');
    }
    launcherActions.updateSettings({
      javaDistribution,
      autoCloseLauncher: !keepLauncher,
      disableBgAnim,
      disableAnimations,
    });
    launcherActions.closeModal();
  };

  const handleReset = () => {
    setKeepLauncher(false);
    setDisableBgAnim(false);
    setDisableAnimations(false);
    setDisableHardwareAccel(false);
    launcherActions.resetDockConfig();
  };

  const handleConfirmHwRestart = async (relaunchNow: boolean) => {
    if (pendingHwAccel === null) return;
    const newValue = pendingHwAccel;
    setDisableHardwareAccel(newValue);
    localStorage.setItem('ct_disable_hw_accel', String(newValue));

    try {
      const home = await invoke<string | null>('get_home_dir');
      if (home) {
        const configPath = `${home.replace(/\\/g, '/')}/.crystaltides/hardware_config.json`;
        await invoke('write_text_file', {
          path: configPath,
          content: JSON.stringify({ disable_hardware_acceleration: newValue }, null, 2),
        });
      }
    } catch (err) {
      console.warn('Nota al persistir hardware_config.json:', err);
    }

    setShowHwRestartModal(false);
    setPendingHwAccel(null);

    if (relaunchNow) {
      try {
        await invoke('restart_app');
      } catch (err) {
        console.error('Error al reiniciar el launcher:', err);
        window.location.reload();
      }
    }
  };

  const handleCheckUpdates = async () => {
    setIsCheckingUpdate(true);
    setUpdateFeedback(null);
    try {
      const info = await checkForAppUpdates();
      if (info.available && info.version) {
        setFoundUpdate(info);
        setUpdateFeedback({
          type: 'available',
          message: `${t.settings.updateAvailable} (v${info.version})`,
        });
        setShowUpdaterModal(true);
      } else {
        setUpdateFeedback({
          type: 'success',
          message: `${t.settings.upToDate} (v${info.currentVersion})`,
        });
      }
    } catch {
      setUpdateFeedback({
        type: 'info',
        message: t.settings.offlineUpdates,
      });
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  return (
    <>
      <div className="papyrus-modal-overlay">
        <button
          type="button"
          aria-label={t.settings.close}
          style={{
            position: 'fixed',
            inset: 0,
            width: '100%',
            height: '100%',
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: 'default',
          }}
          onClick={launcherActions.closeModal}
        />
        <dialog
          open
          className="papyrus-settings-card settings-modal-dialog"
          aria-label={t.settings.title}
          style={{ margin: 0, padding: 0 }}
        >
          {/* Header */}
          <SettingsModalHeader
            onSave={handleSave}
            onReset={handleReset}
            onClose={launcherActions.closeModal}
            t={t}
          />

          {/* Modal Body */}
          <div className="settings-modal-body">
            {/* Section: Language */}
            <SettingsLanguageSection language={language} t={t} />

            {/* Direct access to Instance Manager for Game, Loaders & RAM */}
            <SettingsInstancesLinkCard t={t} />

            {/* Section: Personalization */}
            <SettingsPersonalizationSection
              accentColor={accentColor}
              guiTheme={guiTheme}
              customUrlInput={wallpaperState.customUrlInput}
              setCustomUrlInput={wallpaperState.setCustomUrlInput}
              wallpaperFeedback={wallpaperState.wallpaperFeedback}
              fileInputRef={wallpaperState.fileInputRef}
              activeWallpaperId={activeWallpaperId}
              customWallpaperUrl={customWallpaperUrl}
              isVideoWallpaper={isVideoWallpaper}
              wallpaperMuted={wallpaperMuted}
              wallpaperVolume={wallpaperVolume}
              handleResetWallpaper={wallpaperState.handleResetWallpaper}
              handleSelectPreset={wallpaperState.handleSelectPreset}
              handleFileChange={wallpaperState.handleFileChange}
              handleApplyUrl={wallpaperState.handleApplyUrl}
              t={t}
            />

            {/* Section: Dock & Main Menu Customization */}
            <SettingsDockSection dockConfig={dockConfig} accentColor={accentColor} t={t} />

            {/* Section: Plugin & Module SDK */}
            <SettingsPluginSdkSection />

            {/* Section: Advanced Options */}
            <SettingsAdvancedSection
              keepLauncher={keepLauncher}
              setKeepLauncher={setKeepLauncher}
              disableBgAnim={disableBgAnim}
              setDisableBgAnim={setDisableBgAnim}
              disableAnimations={disableAnimations}
              setDisableAnimations={setDisableAnimations}
              disableHardwareAccel={disableHardwareAccel}
              onHardwareAccelToggle={(val) => {
                setPendingHwAccel(val);
                setShowHwRestartModal(true);
              }}
              t={t}
            />

            {/* Section: Diagnostics, Java Runtime & Logs */}
            <SettingsDiagnosticsSection
              launcherDir={launcherDir}
              javaDistribution={javaDistribution}
              setJavaDistribution={setJavaDistribution}
              onOpenLogViewer={() => setIsLogViewerOpen(true)}
              t={t}
            />

            {/* Section: System Updates */}
            <SettingsUpdatesSection
              isCheckingUpdate={isCheckingUpdate}
              updateFeedback={updateFeedback}
              foundUpdate={foundUpdate}
              onCheckUpdates={handleCheckUpdates}
              onShowUpdaterModal={() => setShowUpdaterModal(true)}
              t={t}
            />

            {/* Section: Maintenance */}
            <SettingsMaintenanceSection t={t} />
          </div>
        </dialog>
      </div>

      {isLogViewerOpen && (
        <Suspense fallback={null}>
          <LogViewerModal isOpen={isLogViewerOpen} onClose={() => setIsLogViewerOpen(false)} />
        </Suspense>
      )}

      {showUpdaterModal && foundUpdate && (
        <Suspense fallback={null}>
          <UpdaterModal updateInfo={foundUpdate} onClose={() => setShowUpdaterModal(false)} />
        </Suspense>
      )}

      <SettingsHwRestartModal
        isOpen={showHwRestartModal}
        pendingHwAccel={pendingHwAccel}
        onConfirm={handleConfirmHwRestart}
        onCancel={() => {
          setShowHwRestartModal(false);
          setPendingHwAccel(null);
        }}
        t={t}
      />

      <Suspense fallback={null}>
        <ButtonCustomizerModal />
      </Suspense>
    </>
  );
};

export {
  SettingsMinecraftSection,
  SettingsPersonalizationSection,
  SettingsDockSection,
  SettingsLanguageSection,
  SettingsDiagnosticsSection,
  SettingsAdvancedSection,
  SettingsUpdatesSection,
  SettingsMaintenanceSection,
  SettingsHwRestartModal,
  SettingsModalHeader,
  SettingsInstancesLinkCard,
};
export type {
  SettingsMinecraftSectionProps,
  SettingsPersonalizationSectionProps,
  SettingsDockSectionProps,
  SettingsLanguageSectionProps,
  SettingsDiagnosticsSectionProps,
  SettingsAdvancedSectionProps,
  SettingsUpdatesSectionProps,
  SettingsMaintenanceSectionProps,
  SettingsHwRestartModalProps,
  SettingsModalHeaderProps,
  SettingsInstancesLinkCardProps,
};
