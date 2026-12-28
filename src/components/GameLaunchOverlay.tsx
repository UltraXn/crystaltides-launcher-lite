import React from 'react';
import { AlertTriangle } from './icons';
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
        className="ui-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="mod-sync-title"
        aria-describedby="mod-sync-message"
        style={{ maxWidth: '520px', padding: '24px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <AlertTriangle size={24} color="var(--warning)" />
          <h2 id="mod-sync-title" style={{ fontSize: '18px', fontWeight: 600 }}>
            {t.modSync.errorTitle}
          </h2>
        </div>
        <p
          id="mod-sync-message"
          style={{
            margin: '12px 0 24px',
            fontSize: '14px',
            lineHeight: 1.5,
            color: 'var(--text-secondary)',
            overflowWrap: 'anywhere',
          }}
        >
          {t.modSync.errorMessage.replace('{error}', modSyncPrompt.error)}
        </p>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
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
