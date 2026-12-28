import React, { useEffect, useState } from 'react';
import { Minus, Square, Copy, X, Move, Check, Globe } from './icons';
import { CustomSelect } from './common/CustomSelect';
import logoImg from '../assets/logo.webp';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../store/launcherStore';
import { TelemetryCapsule } from './TelemetryCapsule';

const handleMinimize = async () => {
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().minimize();
  } catch (err) {
    console.log('[Window] Minimize (Web mode)', err);
  }
};

const handleClose = async () => {
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().close();
  } catch {
    console.log('[Window] Close (Web mode)');
  }
};

export const WindowHeader: React.FC = () => {
  const isEditingHud = useLauncherStore((s: LauncherState) => s.isEditingHud);
  const currentView = useLauncherStore((s: LauncherState) => s.currentView);
  const launchStatus = useLauncherStore((s: LauncherState) => s.launch.status);
  const telemetryCapsuleEnabled = useLauncherStore(
    (s: LauncherState) => s.settings.telemetryCapsuleEnabled,
  );
  const language = useLauncherStore((s: LauncherState) => s.language);
  const t = useT();
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let isMounted = true;

    const syncWindowState = async () => {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const appWindow = getCurrentWindow();
        const max = await appWindow.isMaximized();
        if (isMounted) {
          setIsMaximized(max);
        }

        unlisten = await appWindow.onResized(async () => {
          if (isMounted) {
            setIsMaximized(await appWindow.isMaximized());
          }
        });
      } catch {
        // Running in browser/web mode
      }
    };

    void syncWindowState();

    return () => {
      isMounted = false;
      if (unlisten) {
        void Promise.resolve(unlisten()).catch(() => {});
      }
    };
  }, []);

  const handleMaximize = async () => {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const appWindow = getCurrentWindow();
      await appWindow.toggleMaximize();
      const max = await appWindow.isMaximized();
      setIsMaximized(max);
    } catch {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const appWindow = getCurrentWindow();
        const max = await appWindow.isMaximized();
        if (max) {
          await appWindow.unmaximize();
          setIsMaximized(false);
        } else {
          await appWindow.maximize();
          setIsMaximized(true);
        }
      } catch {
        console.log('[Window] Maximize (Web mode)');
      }
    }
  };

  return (
    <header data-tauri-drag-region className="papyrus-window-header">
      {/* Marca */}
      <div className="papyrus-header-branding" data-tauri-drag-region>
        <img src={logoImg} alt="CrystalTides Logo" className="papyrus-header-logo" />
        <div className="papyrus-header-title">
          <span>CrystalTides</span>
          <span className="papyrus-header-title-launcher">Launcher Lite</span>
        </div>
      </div>

      <div style={{ flex: 1 }} data-tauri-drag-region />

      {/* In-Game Live Telemetry Capsule */}
      {launchStatus === 'RUNNING' && telemetryCapsuleEnabled && (
        <div style={{ marginRight: '10px' }}>
          <TelemetryCapsule />
        </div>
      )}

      {currentView === 'login' && (
        <CustomSelect
          value={language}
          onChange={(value) => launcherActions.setLanguage(value as LauncherState['language'])}
          options={[
            { value: 'es', label: t.login.langSpanish, icon: <Globe size={18} /> },
            { value: 'en', label: t.login.langEnglish, icon: <Globe size={18} /> },
          ]}
          height={36}
          style={{ width: '140px' }}
        />
      )}

      {/* Quick GUI Edit Button (Always accessible anywhere in the launcher) */}
      {currentView !== 'login' && (
        <button
          type="button"
          onClick={() => launcherActions.setEditingHud(!isEditingHud)}
          title={
            isEditingHud
              ? t.ui.saveExitEdit
              : t.ui.moveCustomizeGui
          }
          className={`ui-btn ${isEditingHud ? 'primary' : 'quiet'}`}
        >
          {isEditingHud ? <Check size={18} /> : <Move size={18} />}
          <span>{isEditingHud ? t.ui.doneExit : t.ui.editGui}</span>
          {!isEditingHud && <kbd className="ui-keycap">F8</kbd>}
        </button>
      )}

      {/* Top-Right Window Controls */}
      <div className="papyrus-window-controls">
        <button
          type="button"
          onClick={handleMinimize}
          className="papyrus-win-btn"
          title={t.window.minimize}
          aria-label={t.window.minimize}
        >
          <Minus size={16} />
        </button>

        <button
          type="button"
          onClick={handleMaximize}
          className="papyrus-win-btn"
          title={isMaximized ? t.window.restore : t.window.maximize}
          aria-label={isMaximized ? t.window.restore : t.window.maximize}
        >
          {isMaximized ? (
            <Copy size={14} />
          ) : (
            <Square size={14} />
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          className="papyrus-win-btn close"
          title={t.window.close}
          aria-label={t.window.close}
        >
          <X size={16} />
        </button>
      </div>
    </header>
  );
};
