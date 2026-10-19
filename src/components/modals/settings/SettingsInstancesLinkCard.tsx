import React from 'react';
import { Layers } from 'lucide-react';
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
          'linear-gradient(135deg, rgba(22, 160, 133, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%)',
        border: '1px solid rgba(22, 160, 133, 0.25)',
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
            backgroundColor: 'rgba(22, 160, 133, 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#2DD4BF',
            flexShrink: 0,
          }}
        >
          <Layers style={{ width: '22px', height: '22px' }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span
            style={{
              fontSize: '13px',
              fontWeight: 700,
              color: '#F8FAFC',
              letterSpacing: '0.02em',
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
