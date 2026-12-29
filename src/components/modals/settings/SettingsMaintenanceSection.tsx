import React, { useState } from 'react';
import { useT } from '../../../store/launcherStore';
import { SettingsBlock } from './SettingsControls';

export interface SettingsMaintenanceSectionProps {
  t: ReturnType<typeof useT>;
}

const resetLocalConfig = () => {
  localStorage.clear();
  window.location.reload();
};

export const SettingsMaintenanceSection: React.FC<SettingsMaintenanceSectionProps> = ({ t }) => {
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <SettingsBlock title={t.settings.maintenanceTitle} description={t.settings.maintenanceDesc}>
      <button type="button" className="ui-btn" onClick={() => setIsConfirming(true)}>
        {t.settings.resetLocalConfigBtn}
      </button>
      {isConfirming && (
        <div className="papyrus-modal-overlay">
          <dialog open className="ui-dialog ui-confirm" aria-labelledby="reset-config-title">
            <h2 id="reset-config-title">{t.settings.resetLocalConfigTitle}</h2>
            <p>{t.settings.resetLocalConfigConfirm}</p>
            <div className="ui-confirm-actions">
              <button type="button" className="ui-btn quiet" onClick={() => setIsConfirming(false)}>
                {t.settings.cancel}
              </button>
              <button type="button" className="ui-btn danger-solid" onClick={resetLocalConfig}>
                {t.settings.resetLocalConfigAccept}
              </button>
            </div>
          </dialog>
        </div>
      )}
    </SettingsBlock>
  );
};
