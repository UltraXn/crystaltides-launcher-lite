import React, { useState, useEffect, Suspense } from 'react';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../../store/launcherStore';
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
import { SettingsDockSection, type SettingsDockSectionProps } from './settings/SettingsDockSection';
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
import { SettingsModalHeader, type SettingsModalHeaderProps } from './settings/SettingsModalHeader';
import {
  SettingsInstancesLinkCard,
  type SettingsInstancesLinkCardProps,
} from './settings/SettingsInstancesLinkCard';
import { SettingsModalBody, type SettingsModalBodyProps } from './settings/SettingsModalBody';
import { useSettingsWallpaper } from './settings/useSettingsWallpaper';
import {
  SettingsSidebar,
  getCategoryLabel,
  type SettingsCategory,
} from './settings/SettingsSidebar';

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
  const [category, setCategory] = useState<SettingsCategory>('appearance');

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
  }, [activeModal, settings.autoCloseLauncher, settings.disableBgAnim, settings.disableAnimations]);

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
    setJavaDistribution('adoptium');
    setKeepLauncher(false);
    setDisableBgAnim(false);
    setDisableAnimations(false);
    setDisableHardwareAccel(false);
  };

  // Solo Sistema espera a «Guardar cambios»; se mantiene a la vista si se cambia de sección.
  const hasUnsavedChanges =
    javaDistribution !== (settings.javaDistribution ?? 'adoptium') ||
    keepLauncher === settings.autoCloseLauncher ||
    disableBgAnim !== (settings.disableBgAnim ?? false) ||
    disableAnimations !== (settings.disableAnimations ?? false);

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
      <div className="papyrus-modal-overlay settings-overlay">
        <dialog
          open
          className="papyrus-settings-card settings-modal-dialog settings-screen"
          aria-label={t.settings.title}
          style={{ margin: 0, padding: 0 }}
        >
          <SettingsSidebar category={category} onSelect={setCategory} t={t} />
          <div className="settings-main">
            <SettingsModalHeader
              title={getCategoryLabel(category, t)}
              onSave={category === 'system' || hasUnsavedChanges ? handleSave : undefined}
              onReset={category === 'system' ? handleReset : undefined}
              t={t}
            />
            <SettingsModalBody
              category={category}
              language={language}
              accentColor={accentColor}
              guiTheme={guiTheme}
              dockConfig={dockConfig}
              wallpaperState={wallpaperState}
              activeWallpaperId={activeWallpaperId}
              customWallpaperUrl={customWallpaperUrl}
              isVideoWallpaper={isVideoWallpaper}
              wallpaperMuted={wallpaperMuted}
              wallpaperVolume={wallpaperVolume}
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
              launcherDir={launcherDir}
              javaDistribution={javaDistribution}
              setJavaDistribution={setJavaDistribution}
              onOpenLogViewer={() => setIsLogViewerOpen(true)}
              isCheckingUpdate={isCheckingUpdate}
              updateFeedback={updateFeedback}
              foundUpdate={foundUpdate}
              onCheckUpdates={handleCheckUpdates}
              onShowUpdaterModal={() => setShowUpdaterModal(true)}
              t={t}
            />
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
  SettingsModalBody,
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
  SettingsModalBodyProps,
};
