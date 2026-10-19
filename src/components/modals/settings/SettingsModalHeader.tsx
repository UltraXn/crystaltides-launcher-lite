import React from 'react';
import { X } from 'lucide-react';
import { useT } from '../../../store/launcherStore';

export interface SettingsModalHeaderProps {
  onSave: () => void;
  onReset: () => void;
  onClose: () => void;
  t: ReturnType<typeof useT>;
}

export const SettingsModalHeader: React.FC<SettingsModalHeaderProps> = ({
  onSave,
  onReset,
  onClose,
  t,
}) => {
  return (
    <div className="settings-header-block">
      <h2 className="settings-main-title">{t.settings.title}</h2>
      <div className="settings-header-actions">
        <div className="settings-btn-actions">
          <button onClick={onSave} className="settings-action-btn primary">
            {t.settings.saveChanges}
          </button>
          <button onClick={onReset} className="settings-action-btn">
            {t.hudEditor.reset}
          </button>
        </div>
        <button
          onClick={onClose}
          className="settings-card-close"
          title={t.settings.close}
          aria-label={t.settings.close}
        >
          <X style={{ width: '16px', height: '16px' }} />
        </button>
      </div>
    </div>
  );
};
