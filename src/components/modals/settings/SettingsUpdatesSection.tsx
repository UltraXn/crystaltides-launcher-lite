import React from 'react';
import { RefreshCw } from '../../icons';
import { useT } from '../../../store/launcherStore';
import { APP_VERSION } from '../../../config/version';
import type { AppUpdateInfo } from '../../../services/updateService';
import { SettingsBlock } from './SettingsControls';

export interface SettingsUpdatesSectionProps {
  isCheckingUpdate: boolean;
  updateFeedback: {
    type: 'success' | 'available' | 'info';
    message: string;
  } | null;
  foundUpdate: AppUpdateInfo | null;
  onCheckUpdates: () => void;
  onShowUpdaterModal: () => void;
  t: ReturnType<typeof useT>;
}

export const SettingsUpdatesSection: React.FC<SettingsUpdatesSectionProps> = ({
  isCheckingUpdate,
  updateFeedback,
  foundUpdate,
  onCheckUpdates,
  onShowUpdaterModal,
  t,
}) => (
  <SettingsBlock
    title={t.settings.updatesTitle}
    description={t.settings.updatesDesc.replace('{version}', APP_VERSION)}
  >
    <div className="settings-options">
      <button
        type="button"
        className="ui-btn"
        disabled={isCheckingUpdate}
        onClick={onCheckUpdates}
      >
        <RefreshCw size={18} className={isCheckingUpdate ? 'spin-icon' : undefined} />
        {isCheckingUpdate ? t.settings.checkingUpdates : t.settings.checkUpdatesBtn}
      </button>
      {updateFeedback && (
        <p role="status" className={updateFeedback.type === 'success' ? 'is-success' : undefined}>
          {updateFeedback.message}
        </p>
      )}
      {updateFeedback?.type === 'available' && foundUpdate && (
        <button type="button" className="ui-link" onClick={onShowUpdaterModal}>
          {t.settings.viewDetails}
        </button>
      )}
    </div>
  </SettingsBlock>
);
