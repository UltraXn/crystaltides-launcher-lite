import React from 'react';
import {
  DEFAULT_GUI_THEME,
  GUI_BG_COLORS,
  launcherActions,
  type GuiBgPreset,
  type GuiBorderPreset,
  type GuiFontFamily,
  type LauncherState,
  useT,
} from '../../../../store/launcherStore';
import { ChoiceGroup } from '../../../common/ChoiceGroup';
import { CustomColorPicker } from '../../../common/CustomColorPicker';
import { PillGroup, SettingsBlock, SettingsField } from '../SettingsControls';

const RADIUS_OPTIONS = [8, 12, 16, 22].map((value) => ({ value, label: `${value} px` }));

const FONT_OPTIONS: Array<{ value: GuiFontFamily; label: string; fontFamily: string }> = [
  { value: 'jost', label: 'Jost', fontFamily: 'var(--font-jost)' },
  { value: 'inter', label: 'Inter', fontFamily: 'var(--font-inter)' },
  { value: 'outfit', label: 'Outfit', fontFamily: 'var(--font-outfit)' },
  { value: 'fira-code', label: 'Fira Code', fontFamily: 'var(--font-fira)' },
  { value: 'pixel', label: 'VT323', fontFamily: 'var(--font-pixel)' },
];

const isDefaultTheme = (theme: LauncherState['guiTheme']): boolean =>
  (['fontFamily', 'bgMode', 'borderMode', 'borderRadius'] as const).every(
    (key) => theme[key] === DEFAULT_GUI_THEME[key],
  );

export interface SettingsGuiThemeSubSectionProps {
  guiTheme: LauncherState['guiTheme'];
  accentColor: string;
  t: ReturnType<typeof useT>;
}

export const SettingsGuiThemeSubSection: React.FC<SettingsGuiThemeSubSectionProps> = ({
  guiTheme,
  accentColor,
  t,
}) => {
  const bgOptions: Array<{ value: GuiBgPreset; label: string; color: string }> = [
    { value: 'obsidian', label: t.settings.bgObsidian, color: GUI_BG_COLORS.obsidian },
    { value: 'midnight', label: t.settings.bgMidnight, color: GUI_BG_COLORS.midnight },
    { value: 'amethyst', label: t.settings.bgAmethyst, color: GUI_BG_COLORS.amethyst },
    { value: 'emerald', label: t.settings.bgEmerald, color: GUI_BG_COLORS.emerald },
    { value: 'crimson', label: t.settings.bgCrimson, color: GUI_BG_COLORS.crimson },
  ];
  const borderOptions: Array<{ value: GuiBorderPreset; label: string; color?: string }> = [
    { value: 'subtle', label: t.settings.borderSubtle },
    { value: 'accent', label: t.settings.borderDynamicAccent, color: accentColor },
    { value: 'cyan', label: t.settings.borderCyan, color: '#8fe3e0' },
    { value: 'amber', label: t.settings.borderAmber, color: '#f59e0b' },
  ];

  return (
    <SettingsBlock
      title={t.settings.guiThemeTitle}
      description={t.settings.guiThemeDesc}
      action={
        !isDefaultTheme(guiTheme) && (
          <button
            type="button"
            className="ui-link"
            title={t.settings.resetGuiTitle}
            onClick={() => launcherActions.resetGuiTheme()}
          >
            {t.settings.resetGui}
          </button>
        )
      }
    >
      <SettingsField label={t.settings.fontTitle}>
        <PillGroup
          value={guiTheme.fontFamily}
          options={FONT_OPTIONS}
          onChange={(fontFamily) => launcherActions.setGuiTheme({ fontFamily })}
        />
      </SettingsField>
      <SettingsField label={t.settings.guiBgColorTitle}>
        <PillGroup
          value={guiTheme.bgMode}
          options={bgOptions}
          onChange={(bgMode) => launcherActions.setGuiTheme({ bgMode })}
        />
        <CustomColorPicker
          color={guiTheme.customBgColor ?? GUI_BG_COLORS.obsidian}
          selected={guiTheme.bgMode === 'custom'}
          onChange={(customBgColor) =>
            launcherActions.setGuiTheme({ bgMode: 'custom', customBgColor })
          }
        />
      </SettingsField>
      <SettingsField label={t.settings.guiBorderColorTitle}>
        <PillGroup
          value={guiTheme.borderMode}
          options={borderOptions}
          onChange={(borderMode) => launcherActions.setGuiTheme({ borderMode })}
        />
        <CustomColorPicker
          color={guiTheme.customBorderColor ?? accentColor}
          selected={guiTheme.borderMode === 'custom'}
          onChange={(customBorderColor) =>
            launcherActions.setGuiTheme({ borderMode: 'custom', customBorderColor })
          }
        />
      </SettingsField>
      <SettingsField label={t.settings.borderRadiusTitle}>
        <ChoiceGroup
          label={t.settings.borderRadiusTitle}
          value={guiTheme.borderRadius}
          options={RADIUS_OPTIONS}
          onChange={(borderRadius) => launcherActions.setGuiTheme({ borderRadius })}
        />
      </SettingsField>
    </SettingsBlock>
  );
};
