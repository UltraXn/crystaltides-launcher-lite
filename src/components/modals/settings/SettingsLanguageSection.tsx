import React from 'react';
import { launcherActions, type Language, useT } from '../../../store/launcherStore';
import { ChoiceGroup } from '../../common/ChoiceGroup';
import { SettingsBlock } from './SettingsControls';

export interface SettingsLanguageSectionProps {
  language: string;
  t: ReturnType<typeof useT>;
}

const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'es', label: 'Español' },
  { value: 'en', label: 'English' },
];

export const SettingsLanguageSection: React.FC<SettingsLanguageSectionProps> = ({
  language,
  t,
}) => (
  <SettingsBlock title={t.settings.languageTitle}>
    <ChoiceGroup
      label={t.settings.languageTitle}
      value={language}
      options={LANGUAGES}
      onChange={launcherActions.setLanguage}
    />
  </SettingsBlock>
);
