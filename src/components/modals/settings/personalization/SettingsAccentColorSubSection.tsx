import React from 'react';
import { RotateCcw, Check } from '../../../icons';
import {
  launcherActions,
  ACCENT_PRESETS,
  AccentColorPreset,
  useT,
} from '../../../../store/launcherStore';
import { CustomColorPicker } from '../../../common/CustomColorPicker';
import { DEFAULT_ACCENT, inkOn } from '../../../../config/accent';

export interface SettingsAccentColorSubSectionProps {
  accentColor: string;
  t: ReturnType<typeof useT>;
}

export const SettingsAccentColorSubSection: React.FC<SettingsAccentColorSubSectionProps> = ({
  accentColor,
  t,
}) => {
  return (
    <div
      className="settings-section"
      style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '14px' }}
    >
      <div className="settings-section-header">
        <span
          className="settings-label-title"
        >
          {t.settings.accentColorTitle}
        </span>
        {accentColor.toLowerCase() !== DEFAULT_ACCENT && (
          <button
            type="button"
            onClick={() => launcherActions.setAccentColor(DEFAULT_ACCENT)}
            className="wallpaper-reset-btn"
            title={t.settings.resetAccentTitle}
          >
            <RotateCcw size={12} />
            {t.settings.resetAccent}
          </button>
        )}
      </div>
      <p className="settings-desc">
        {t.settings.accentColorDesc}
      </p>

      <div className="accent-colors-grid">
        {ACCENT_PRESETS.map((preset: AccentColorPreset) => {
          const isActive = accentColor.toLowerCase() === preset.hex.toLowerCase();
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => launcherActions.setAccentColor(preset.hex)}
              className={`accent-color-swatch ${isActive ? 'active' : ''}`}
              style={{ backgroundColor: preset.hex }}
              title={preset.name}
              aria-label={preset.name}
            >
              {isActive && <Check size={14} color={inkOn(preset.hex)} />}
            </button>
          );
        })}

        {/* Custom In-App Glass Color Picker */}
        <CustomColorPicker
          color={accentColor}
          onChange={(hex) => launcherActions.setAccentColor(hex)}
          label={t.settings.customColor}
        />
      </div>
    </div>
  );
};
