import React from 'react';
import { Palette, RotateCcw, Check } from 'lucide-react';
import {
  launcherActions,
  ACCENT_PRESETS,
  AccentColorPreset,
  useT,
} from '../../../../store/launcherStore';
import { CustomColorPicker } from '../../../common/CustomColorPicker';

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
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Palette size={14} style={{ color: accentColor }} />
          {t.settings.accentColorTitle}
        </span>
        {accentColor.toLowerCase() !== '#16a085' && (
          <button
            type="button"
            onClick={() => launcherActions.setAccentColor('#16A085')}
            className="wallpaper-reset-btn"
            title={t.settings.resetAccentJadeTitle}
          >
            <RotateCcw size={12} />
            {t.settings.resetAccentJade}
          </button>
        )}
      </div>
      <p
        style={{
          fontSize: '11px',
          color: 'rgba(248, 250, 252, 0.5)',
          margin: '2px 0 8px 0',
        }}
      >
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
              {isActive && <Check size={14} color="#ffffff" strokeWidth={3} />}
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
