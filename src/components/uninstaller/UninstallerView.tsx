import React, { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useT } from '../../store/launcherStore';
import { Trash2 } from '../icons';
import { SetupFailed, SetupRunning } from '../installer/SetupPanels';
import { SetupWindow } from '../installer/SetupWindow';
import { closeSetup, getStepProgress, withSlashes } from '../installer/setup';
import { useSetupRun } from '../installer/useSetupRun';

interface UninstallerViewProps {
  installDir: string;
}

const STEPS = ['shortcuts', 'files', 'registry'] as const;

export const UninstallerView: React.FC<UninstallerViewProps> = ({ installDir }) => {
  const t = useT();
  const { run, start } = useSetupRun(STEPS);
  const [keepData, setKeepData] = useState(true);
  const path = withSlashes(installDir);

  const uninstall = () =>
    start(() =>
      invoke('perform_self_uninstall', { targetDir: installDir, removeUserData: !keepData }),
    );

  if (run.status === 'running') {
    return (
      <SetupWindow
        name={t.setup.uninstallerName}
        title={t.setup.uninstalling}
        subtitle={path}
        scene={304}
        fade="half"
        progress={getStepProgress(STEPS, run.step)}
      >
        <SetupRunning
          steps={STEPS}
          current={run.step}
          action={t.setup.uninstallingStep[run.step]}
        />
      </SetupWindow>
    );
  }

  if (run.status === 'failed') {
    // Sin paso, la carpeta se rechazó antes de tocar nada; con paso, solo quedó el programa
    const programLeft = run.error.step !== null;
    return (
      <SetupWindow
        name={t.setup.uninstallerName}
        title={t.setup.uninstallFailed}
        subtitle={programLeft ? t.setup.programLeft : t.setup.nothingRemoved}
        scene={232}
        progress={programLeft ? getStepProgress(STEPS, 'registry') : 0}
        failed
      >
        <SetupFailed
          message={
            programLeft
              ? t.setup.deleteByHand.replace('{path}', `${path}/bin`)
              : t.setup.notAnInstall
          }
          detail={run.error.message}
        >
          <button type="button" className="ui-btn" onClick={closeSetup}>
            {t.window.close}
          </button>
        </SetupFailed>
      </SetupWindow>
    );
  }

  if (run.status === 'done') {
    return (
      <SetupWindow
        name={t.setup.uninstallerName}
        title={t.setup.uninstalled}
        subtitle={(keepData ? t.setup.dataKept : t.setup.savesKept).replace('{path}', path)}
        scene={356}
        fade="full"
      >
        <div className="setup-actions">
          <button type="button" className="ui-btn" onClick={closeSetup}>
            {t.window.close}
          </button>
        </div>
      </SetupWindow>
    );
  }

  return (
    <SetupWindow
      name={t.setup.uninstallerName}
      title={t.setup.uninstallTitle}
      subtitle={t.setup.uninstallSubtitle}
      scene={256}
    >
      <div className="setup-uninstall">
        <p>
          {t.setup.location}
          <span title={path}>{path}</span>
        </p>
        <label className="ui-check">
          <input
            type="checkbox"
            className="papyrus-checkbox"
            checked={keepData}
            onChange={(e) => setKeepData(e.target.checked)}
          />
          {t.setup.keepData}
        </label>
      </div>
      <div className="setup-actions">
        <button type="button" className="ui-btn" onClick={closeSetup}>
          {t.ui.cancel}
        </button>
        <button type="button" className="ui-btn danger" onClick={uninstall}>
          <Trash2 size={18} />
          {t.setup.uninstall}
        </button>
      </div>
    </SetupWindow>
  );
};
