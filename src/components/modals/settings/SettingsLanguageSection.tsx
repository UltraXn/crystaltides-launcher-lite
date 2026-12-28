import React from 'react';
import { Check } from '../../icons';
import { launcherActions, useT } from '../../../store/launcherStore';
import { SpainFlag, UsaFlag } from '../../common/FlagIcons';

export interface SettingsLanguageSectionProps {
  language: string;
  t: ReturnType<typeof useT>;
}

export const SettingsLanguageSection: React.FC<SettingsLanguageSectionProps> = ({
  language,
  t,
}) => {
  return (
    <div className="settings-section">
      <span className="settings-label-title">{t.settings.languageTitle}</span>
      <p className="settings-desc">
        {t.settings.languageDesc}
      </p>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          type="button"
          onClick={() => launcherActions.setLanguage('es')}
          className={`settings-action-btn ${language === 'es' ? 'active' : ''}`}
          style={{
            flex: 1,
            padding: '7px 12px',
            borderRadius: '8px',
            border:
              language === 'es'
                ? '1px solid var(--accent-primary)'
                : '1px solid rgba(255, 255, 255, 0.1)',
            background:
              language === 'es' ? 'rgba(var(--accent-rgb), 0.18)' : 'rgba(255, 255, 255, 0.04)',
            color: language === 'es' ? 'var(--accent-text)' : 'rgba(248, 250, 252, 0.7)',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition:
              'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
          }}
        >
          <SpainFlag />
          <span>{t.settings.spanish}</span>
          {language === 'es' && <Check size={13} color="var(--accent-text)" />}
        </button>
        <button
          type="button"
          onClick={() => launcherActions.setLanguage('en')}
          className={`settings-action-btn ${language === 'en' ? 'active' : ''}`}
          style={{
            flex: 1,
            padding: '7px 12px',
            borderRadius: '8px',
            border:
              language === 'en'
                ? '1px solid var(--accent-primary)'
                : '1px solid rgba(255, 255, 255, 0.1)',
            background:
              language === 'en' ? 'rgba(var(--accent-rgb), 0.18)' : 'rgba(255, 255, 255, 0.04)',
            color: language === 'en' ? 'var(--accent-text)' : 'rgba(248, 250, 252, 0.7)',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition:
              'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
          }}
        >
          <UsaFlag />
          <span>{t.settings.english}</span>
          {language === 'en' && <Check size={13} color="var(--accent-text)" />}
        </button>
      </div>
    </div>
  );
};
