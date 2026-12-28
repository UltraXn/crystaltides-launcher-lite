import React from 'react';
import { Sparkles, RefreshCw, CheckCircle2 } from '../../icons';
import { useT } from '../../../store/launcherStore';
import { APP_VERSION } from '../../../config/version';
import type { AppUpdateInfo } from '../../../services/updateService';

const resolveUpdateFeedbackColor = (type: 'success' | 'available' | 'info'): string => {
  if (type === 'success') return '#34D399';
  if (type === 'available') return '#2DD4BF';
  return '#94A3B8';
};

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
}) => {
  return (
    <div
      className="settings-section"
      style={{ borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '14px' }}
    >
      <div className="settings-section-header">
        <span
          className="settings-label-title"
        >
          {t.settings.updatesTitle}
        </span>
        <span
          style={{
            fontSize: '11px',
            color: 'rgba(255, 255, 255, 0.45)',
            fontFamily: 'var(--font-fira)',
          }}
        >
          v{APP_VERSION}
        </span>
      </div>
      <p className="settings-desc">
        {t.settings.updatesDesc}
      </p>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          disabled={isCheckingUpdate}
          onClick={onCheckUpdates}
          className="settings-action-btn"
          style={{
            background: isCheckingUpdate
              ? 'rgba(var(--accent-rgb), 0.1)'
              : 'rgba(var(--accent-rgb), 0.15)',
            border: '1px solid rgba(var(--accent-rgb), 0.35)',
            borderRadius: '8px',
            color: 'var(--accent-text)',
            fontSize: '12px',
            fontWeight: 600,
            padding: '8px 14px',
            cursor: isCheckingUpdate ? 'wait' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
          }}
        >
          <RefreshCw
            size={13}
            style={{
              animation: isCheckingUpdate ? 'spin 1s linear infinite' : 'none',
            }}
          />
          <span>
            {isCheckingUpdate ? t.settings.checkingUpdates : t.settings.checkUpdatesBtn}
          </span>
        </button>

        {updateFeedback && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              color: resolveUpdateFeedbackColor(updateFeedback.type),
            }}
          >
            {updateFeedback.type === 'success' && <CheckCircle2 size={13} />}
            {updateFeedback.type === 'available' && <Sparkles size={13} />}
            <span>{updateFeedback.message}</span>
            {updateFeedback.type === 'available' && foundUpdate && (
              <button
                type="button"
                onClick={onShowUpdaterModal}
                style={{
                  background: 'var(--accent-primary)',
                  border: 'none',
                  color: 'var(--on-accent)',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginLeft: '4px',
                }}
              >
                {t.settings.viewDetails}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
