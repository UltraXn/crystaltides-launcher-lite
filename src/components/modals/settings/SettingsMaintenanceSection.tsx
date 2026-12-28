import React from 'react';
import { useT } from '../../../store/launcherStore';

export interface SettingsMaintenanceSectionProps {
  t: ReturnType<typeof useT>;
}

export const SettingsMaintenanceSection: React.FC<SettingsMaintenanceSectionProps> = ({ t }) => {
  const handleResetLocalConfig = () => {
    if (window.confirm(t.settings.resetLocalConfigConfirm)) {
      localStorage.clear();
      window.location.reload();
    }
  };

  return (
    <div
      className="settings-section"
      style={{ borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '14px' }}
    >
      <span className="settings-label-title">
        {t.settings.maintenanceTitle}
      </span>
      <p className="settings-desc">
        {t.settings.maintenanceDesc}
      </p>
      <button
        type="button"
        onClick={handleResetLocalConfig}
        style={{
          background: 'rgba(var(--danger-rgb), 0.12)',
          border: '1px solid rgba(var(--danger-rgb), 0.3)',
          borderRadius: '8px',
          color: 'var(--danger)',
          fontSize: '12px',
          fontWeight: 600,
          padding: '8px 14px',
          cursor: 'pointer',
        }}
      >
        {t.settings.resetLocalConfigBtn}
      </button>
    </div>
  );
};
