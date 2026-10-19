import React from 'react';
import { RotateCcw } from 'lucide-react';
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
    <div
      className="papyrus-modal-overlay"
      style={{ zIndex: 20100, background: 'rgba(0, 0, 0, 0.75)' }}
    >
      <button
        type="button"
        aria-label={t.settings.cancel}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: 'default',
        }}
        onClick={onCancel}
      />
      <dialog
        open
        className="papyrus-settings-card"
        aria-label={t.settings.confirmRestartAria}
        style={{
          width: '420px',
          padding: '24px 26px',
          border: '1px solid rgba(0, 229, 255, 0.25)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 30px rgba(0, 229, 255, 0.15)',
          margin: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'rgba(22, 160, 133, 0.15)',
              border: '1px solid rgba(22, 160, 133, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent-primary, #16A085)',
            }}
          >
            <RotateCcw style={{ width: '18px', height: '18px' }} />
          </div>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#f8fafc' }}>
            {t.settings.hwRestartRequiredTitle}
          </h3>
        </div>

        <p
          style={{
            fontSize: '13px',
            lineHeight: '1.5',
            color: 'rgba(248, 250, 252, 0.8)',
            margin: '8px 0 16px 0',
          }}
        >
          {pendingHwAccel ? t.settings.hwRestartDisableDesc : t.settings.hwRestartEnableDesc}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button
            type="button"
            onClick={() => onConfirm(true)}
            style={{
              width: '100%',
              padding: '10px 16px',
              background: 'var(--accent-primary, #16A085)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '13px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px var(--accent-glow, rgba(22, 160, 133, 0.35))',
            }}
          >
            <RotateCcw style={{ width: '15px', height: '15px' }} />
            {t.settings.restartNow}
          </button>

          <button
            type="button"
            onClick={() => onConfirm(false)}
            style={{
              width: '100%',
              padding: '9px 16px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#e2e8f0',
              fontWeight: 600,
              fontSize: '13px',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            {t.settings.restartLater}
          </button>

          <button
            type="button"
            onClick={onCancel}
            style={{
              width: '100%',
              padding: '8px 12px',
              background: 'transparent',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: 'rgba(248, 250, 252, 0.6)',
              fontWeight: 500,
              fontSize: '12px',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            {t.settings.cancel}
          </button>
        </div>
      </dialog>
    </div>
  );
};
