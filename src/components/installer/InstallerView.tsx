import React, { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  launcherActions,
  useLauncherStore,
  useT,
  type LauncherState,
} from '../../store/launcherStore';
import { CustomSelect } from '../common/CustomSelect';
import { Download, Folder, Play } from '../icons';
import { SetupFailed, SetupRunning } from './SetupPanels';
import { SetupWindow } from './SetupWindow';
import {
  closeSetup,
  getInstallProblem,
  getStepProgress,
  withSlashes,
} from './setup';
import { useSetupRun } from './useSetupRun';

interface InstallerViewProps {
  defaultInstallDir: string;
  onLaunchMain: () => void;
}

const STEPS = ['folder', 'files', 'shortcuts', 'registry'] as const;

/** Devuelve a esta ventana el tamaño del launcher (el mismo de `tauri.conf.json`). */
const restoreLauncherWindow = async () => {
  try {
    const { getCurrentWindow, LogicalSize } = await import('@tauri-apps/api/window');
    const appWindow = getCurrentWindow();
    await appWindow.setResizable(true);
    await appWindow.setMinSize(new LogicalSize(1024, 640));
    await appWindow.setSize(new LogicalSize(1280, 720));
    await appWindow.center();
  } catch {
    // Vista previa en el navegador
  }
};

const LanguageSelect: React.FC = () => {
  const t = useT();
  const language = useLauncherStore((s: LauncherState) => s.language);
  return (
    <CustomSelect
      value={language}
      onChange={(value) => launcherActions.setLanguage(value as LauncherState['language'])}
      options={[
        { value: 'es', label: t.login.langSpanish },
        { value: 'en', label: t.login.langEnglish },
      ]}
      height={36}
      quiet
    />
  );
};

export const InstallerView: React.FC<InstallerViewProps> = ({
  defaultInstallDir,
  onLaunchMain,
}) => {
  const t = useT();
  const { run, start, reset } = useSetupRun(STEPS);
  const [path, setPath] = useState(() => withSlashes(defaultInstallDir));
  const [desktopShortcut, setDesktopShortcut] = useState(true);
  const [termsAccepted, setTermsAccepted] = useState(true);

  const pickFolder = async () => {
    try {
      const picked = await invoke<string | null>('pick_install_directory', {
        title: t.setup.pickFolder,
        currentDir: path,
      });
      if (!picked) return;
      setPath(withSlashes(picked));
      reset();
    } catch (error) {
      console.warn('No se pudo abrir el selector de carpetas:', error);
    }
  };

  const install = () =>
    start(() =>
      invoke('perform_self_install', {
        targetDir: path,
        createDesktopShortcut: desktopShortcut,
      }),
    );

  const startLauncher = async () => {
    try {
      await invoke('launch_installed_app', { targetDir: path });
      await invoke('close_app');
    } catch {
      // Si no se pudo abrir el programa instalado, el launcher sigue en esta ventana
      await restoreLauncherWindow();
      onLaunchMain();
    }
  };

  if (run.status === 'running') {
    return (
      <SetupWindow
        name={t.setup.installerName}
        title={t.setup.installing}
        subtitle={path}
        scene={304}
        progress={getStepProgress(STEPS, run.step)}
      >
        <SetupRunning steps={STEPS} current={run.step} action={t.setup.installingStep[run.step]} />
      </SetupWindow>
    );
  }

  if (run.status === 'failed') {
    const step = run.error.step ?? 'folder';
    return (
      <SetupWindow
        name={t.setup.installerName}
        title={t.setup.installFailed}
        subtitle={t.setup.stoppedAt[step]}
        scene={232}
        progress={getStepProgress(STEPS, step)}
        failed
      >
        <SetupFailed
          message={t.setup.installProblem[getInstallProblem(run.error)]}
          detail={run.error.message}
        >
          <button type="button" className="ui-btn" onClick={pickFolder}>
            {t.setup.changeFolder}
          </button>
          <button type="button" className="ui-btn primary" onClick={install}>
            {t.ui.retry}
          </button>
        </SetupFailed>
      </SetupWindow>
    );
  }

  if (run.status === 'done') {
    return (
      <SetupWindow
        name={t.setup.installerName}
        title={t.setup.ready}
        subtitle={t.setup.installedIn.replace('{path}', path)}
        scene={356}
        progress={1}
      >
        <div className="setup-actions">
          <button type="button" className="ui-btn quiet" onClick={closeSetup}>
            {t.window.close}
          </button>
          <button type="button" className="ui-btn primary" onClick={startLauncher}>
            <Play size={18} />
            {t.setup.startLauncher}
          </button>
        </div>
      </SetupWindow>
    );
  }

  return (
    <SetupWindow
      name={t.setup.installerName}
      title="CrystalTides"
      subtitle={t.setup.tagline}
      scene={232}
      headerExtra={<LanguageSelect />}
    >
      <div className="setup-field">
        <span>{t.setup.installsIn}</span>
        <div className="setup-path">
          <Folder size={18} />
          <span title={path}>{path}</span>
          <button type="button" className="ui-link" onClick={pickFolder}>
            {t.setup.change}
          </button>
        </div>
      </div>
      <div className="setup-actions">
        <div className="setup-options">
          <label className="ui-check">
            <input
              type="checkbox"
              className="papyrus-checkbox"
              checked={desktopShortcut}
              onChange={(e) => setDesktopShortcut(e.target.checked)}
            />
            {t.setup.desktopShortcut}
          </label>
          <label className="ui-check">
            <input
              type="checkbox"
              className="papyrus-checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
            />
            {t.setup.acceptTerms}
          </label>
        </div>
        <button
          type="button"
          className="ui-btn primary"
          disabled={!termsAccepted}
          onClick={install}
        >
          <Download size={18} />
          {t.setup.install}
        </button>
      </div>
    </SetupWindow>
  );
};
