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
      <span className="settings-label-title" style={{ color: '#FDA4AF' }}>
        {t.settings.maintenanceTitle}
      </span>
      <p
        style={{
          fontSize: '11px',
          color: 'rgba(248, 250, 252, 0.5)',
          margin: '4px 0 10px 0',
        }}
      >
        {t.settings.maintenanceDesc}
      </p>
      <button
        type="button"
        onClick={handleResetLocalConfig}
        style={{
          background: 'rgba(244, 63, 94, 0.12)',
          border: '1px solid rgba(244, 63, 94, 0.3)',
          borderRadius: '8px',
          color: '#FDA4AF',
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
