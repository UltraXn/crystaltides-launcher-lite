import React from 'react';
import { launcherActions, useT } from '../../../../store/launcherStore';
import { AccentPicker } from '../../../common/AccentPicker';
import { DEFAULT_ACCENT } from '../../../../config/accent';
import { SettingsBlock } from '../SettingsControls';

export interface SettingsAccentColorSubSectionProps {
  accentColor: string;
  t: ReturnType<typeof useT>;
}

export const SettingsAccentColorSubSection: React.FC<SettingsAccentColorSubSectionProps> = ({
  accentColor,
  t,
}) => (
  <SettingsBlock
    title={t.settings.accentColorTitle}
    description={t.settings.accentColorDesc}
    action={
      accentColor.toLowerCase() !== DEFAULT_ACCENT && (
        <button
          type="button"
          className="ui-link"
          title={t.settings.resetAccentTitle}
          onClick={() => launcherActions.setAccentColor(DEFAULT_ACCENT)}
        >
          {t.settings.resetAccent}
        </button>
      )
    }
  >
    <AccentPicker />
  </SettingsBlock>
);
