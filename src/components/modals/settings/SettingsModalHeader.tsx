import React from 'react';
import { useT } from '../../../store/launcherStore';

export interface SettingsModalHeaderProps {
  title: string;
  onSave: () => void;
  onReset: () => void;
  t: ReturnType<typeof useT>;
}

export const SettingsModalHeader: React.FC<SettingsModalHeaderProps> = ({
  title,
  onSave,
  onReset,
  t,
}) => {
  return (
    <div className="settings-header-block">
      <h2 className="settings-main-title">{title}</h2>
      <div className="settings-header-actions">
        <div className="settings-btn-actions">
          <button onClick={onSave} className="settings-action-btn primary">
            {t.settings.saveChanges}
          </button>
          <button onClick={onReset} className="settings-action-btn">
            {t.hudEditor.reset}
          </button>
        </div>
      </div>
    </div>
  );
};
