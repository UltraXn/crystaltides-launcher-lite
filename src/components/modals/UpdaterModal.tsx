import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from '../icons';
import { AppUpdateInfo, applyAppUpdate, fetchRemoteReleaseNotes } from '../../services/updateService';
import { useT } from '../../store/launcherStore';

interface UpdaterModalProps {
  updateInfo: AppUpdateInfo;
  onClose: () => void;
}

const ReleaseNotes: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split('\n').map((rawLine, index) => {
      const line = rawLine.trim().replace(/\*\*|`/g, '');
      const key = `${index}-${line.slice(0, 12)}`;
      if (!line) return null;
      if (line.startsWith('#')) return <h3 key={key}>{line.replace(/^#+\s*/, '')}</h3>;
      if (/^[•\-*]/.test(line)) {
        return (
          <p key={key} className="is-bullet">
            {line.replace(/^[•\-*]\s*/, '')}
          </p>
        );
      }
      return <p key={key}>{line}</p>;
    })}
  </>
);

export const UpdaterModal: React.FC<UpdaterModalProps> = ({ updateInfo, onClose }) => {
  const t = useT();
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [releaseNotes, setReleaseNotes] = useState<string | null>(updateInfo.body ?? null);
  const [loadingNotes, setLoadingNotes] = useState(false);

  useEffect(() => {
    // Si ya contamos con notas detalladas en latest.json que no sean el mensaje por defecto
    const isGenericDefault = !updateInfo.body || updateInfo.body.trim().toLowerCase().startsWith(t.ui.launcherUpdate);
    if (!isGenericDefault && updateInfo.body) {
      setReleaseNotes(updateInfo.body);
      return;
    }

    const versionTag = updateInfo.version ? `v${updateInfo.version.replace(/^v/, '')}` : null;
    if (!versionTag) return;

    let isMounted = true;
    setLoadingNotes(true);

    void fetchRemoteReleaseNotes(versionTag)
      .then((notes) => {
        if (isMounted && notes && notes.length > 0) {
          setReleaseNotes(notes);
        }
      })
      .finally(() => {
        if (isMounted) setLoadingNotes(false);
      });

    return () => {
      isMounted = false;
    };
  }, [updateInfo.body, updateInfo.version]);

  const handleUpdate = async () => {
    setIsUpdating(true);
    setError(null);
    try {
      await applyAppUpdate();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      setIsUpdating(false);
    }
  };

  return (
    <div className="papyrus-modal-overlay">
      <dialog open className="ui-dialog ui-confirm updater-dialog" aria-labelledby="updater-title">
        <div className="dialog-header">
          <h2 id="updater-title">{t.ui.updateAvailableTitle}</h2>
          {!isUpdating && (
            <button
              type="button"
              className="ui-icon-btn"
              onClick={onClose}
              title={t.ui.close}
              aria-label={t.ui.close}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <p>
          {t.ui.updateFromTo
            .replace('{from}', updateInfo.currentVersion)
            .replace('{to}', updateInfo.version ?? t.ui.newBadge)}
        </p>

        <div className="updater-notes">
          {loadingNotes ? (
            <p>{t.ui.loadingNotes}</p>
          ) : (
            <ReleaseNotes text={releaseNotes ?? t.ui.noReleaseNotes} />
          )}
        </div>

        {error && (
          <p className="is-error" role="alert">
            {t.ui.updateDownloadError}
            <br />
            {error}
          </p>
        )}
        {isUpdating && <p role="status">{t.ui.downloadingPackage}</p>}

        <div className="ui-confirm-actions">
          {!isUpdating && (
            <button type="button" className="ui-btn quiet" onClick={onClose}>
              {t.ui.later}
            </button>
          )}
          <button
            type="button"
            className="ui-btn primary"
            disabled={isUpdating}
            onClick={handleUpdate}
          >
            {isUpdating ? <RefreshCw size={18} className="spin-icon" /> : <Download size={18} />}
            {isUpdating ? t.ui.installing : t.ui.updateNow}
          </button>
        </div>
      </dialog>
    </div>
  );
};
