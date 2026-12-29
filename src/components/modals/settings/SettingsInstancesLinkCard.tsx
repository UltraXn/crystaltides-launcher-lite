import React from 'react';
import { Layers } from '../../icons';
import { launcherActions, useT } from '../../../store/launcherStore';

export interface SettingsInstancesLinkCardProps {
  t: ReturnType<typeof useT>;
}

export const SettingsInstancesLinkCard: React.FC<SettingsInstancesLinkCardProps> = ({ t }) => {
  return (
    <div
      className="settings-section"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px',
        borderRadius: '12px',
        background:
          'rgba(var(--accent-rgb), 0.08)',
        border: '1px solid rgba(var(--accent-rgb), 0.25)',
        gap: '16px',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            backgroundColor: 'rgba(var(--accent-rgb), 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--accent-text)',
            flexShrink: 0,
          }}
        >
          <Layers style={{ width: '22px', height: '22px' }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            {t.instances.title}
          </span>
          <p
            style={{
              fontSize: '12px',
              color: 'rgba(248, 250, 252, 0.75)',
              lineHeight: '1.4',
              margin: 0,
            }}
          >
            {t.settings.loaderManagedInInstancesTip}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => launcherActions.openModal('instances')}
        className="papyrus-btn-primary"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '9px 16px',
          fontSize: '12px',
          fontWeight: 600,
          whiteSpace: 'nowrap',
          flexShrink: 0,
          cursor: 'pointer',
          borderRadius: '8px',
        }}
      >
        <Layers style={{ width: '14px', height: '14px' }} />
        {t.settings.goToInstancesBtn}
      </button>
    </div>
  );
};
