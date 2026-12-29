import React from 'react';
import { useLauncherStore, launcherActions, useT, LauncherState } from '../store/launcherStore';

/** El progreso vive en el dock; aquí solo se pregunta qué hacer si fallan los mods. */
export const GameLaunchOverlay: React.FC = () => {
  const t = useT();
  const status = useLauncherStore((s: LauncherState) => s.launch.status);
  const modSyncPrompt = useLauncherStore((s: LauncherState) => s.modSyncPrompt);

  if (!modSyncPrompt || status === 'IDLE' || status === 'RUNNING') return null;

  return (
    <div className="mod-sync-scrim">
      <div
        className="ui-dialog ui-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="mod-sync-title"
        aria-describedby="mod-sync-message"
      >
        <h2 id="mod-sync-title">{t.modSync.errorTitle}</h2>
        <p id="mod-sync-message">
          {t.modSync.errorMessage.replace('{error}', modSyncPrompt.error)}
        </p>
        <div className="ui-confirm-actions">
          <button type="button" className="ui-btn quiet" onClick={launcherActions.cancelLaunchFlow}>
            {t.modSync.cancelBtn}
          </button>
          <button
            type="button"
            className="ui-btn"
            onClick={launcherActions.proceedLaunchWithoutModSync}
          >
            {t.modSync.launchAnywayBtn}
          </button>
          <button
            type="button"
            className="ui-btn primary"
            onClick={launcherActions.retryModSyncAndLaunch}
          >
            {t.modSync.retryBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
