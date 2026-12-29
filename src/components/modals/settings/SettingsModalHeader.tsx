import React from 'react';
import { useT } from '../../../store/launcherStore';

export interface SettingsModalHeaderProps {
  title: string;
  /** Solo en las secciones que no se aplican al instante. */
  onSave?: () => void;
  onReset?: () => void;
  t: ReturnType<typeof useT>;
}

export const SettingsModalHeader: React.FC<SettingsModalHeaderProps> = ({
  title,
  onSave,
  onReset,
  t,
}) => (
  <header className="screen-header">
    <h2>{title}</h2>
    {onReset && (
      <button type="button" className="ui-btn quiet" onClick={onReset}>
        {t.hudEditor.reset}
      </button>
    )}
    {onSave && (
      <button type="button" className="ui-btn primary" onClick={onSave}>
        {t.settings.saveChanges}
      </button>
    )}
  </header>
);
