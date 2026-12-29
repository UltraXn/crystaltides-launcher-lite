import React from 'react';
import { useT } from '../../../store/launcherStore';

export interface SettingsHwRestartModalProps {
  isOpen: boolean;
  pendingHwAccel: boolean | null;
  onConfirm: (relaunchNow: boolean) => void;
  onCancel: () => void;
  t: ReturnType<typeof useT>;
}

export const SettingsHwRestartModal: React.FC<SettingsHwRestartModalProps> = ({
  isOpen,
  pendingHwAccel,
  onConfirm,
  onCancel,
  t,
}) => {
  if (!isOpen) return null;

  return (
    <div className="papyrus-modal-overlay">
      <dialog open className="ui-dialog ui-confirm" aria-labelledby="hw-restart-title">
        <h2 id="hw-restart-title">{t.settings.hwRestartRequiredTitle}</h2>
        <p>{pendingHwAccel ? t.settings.hwRestartDisableDesc : t.settings.hwRestartEnableDesc}</p>
        <div className="ui-confirm-actions">
          <button type="button" className="ui-btn quiet" onClick={onCancel}>
            {t.settings.cancel}
          </button>
          <button type="button" className="ui-btn" onClick={() => onConfirm(false)}>
            {t.settings.restartLater}
          </button>
          <button type="button" className="ui-btn primary" onClick={() => onConfirm(true)}>
            {t.settings.restartNow}
          </button>
        </div>
      </dialog>
    </div>
  );
};
