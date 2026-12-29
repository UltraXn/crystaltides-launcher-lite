import React from 'react';
import {
  ACCENT_PRESETS,
  launcherActions,
  useLauncherStore,
  useT,
  type LauncherState,
} from '../../store/launcherStore';
import { accentFromHue, hexToHsv } from '../../utils/colorUtils';
import { HexField } from './HexField';

/** Colores de fábrica más uno propio. Lo comparten el editor de la barra y Ajustes. */
export const AccentPicker: React.FC = () => {
  const t = useT();
  const accentColor = useLauncherStore((s: LauncherState) => s.accentColor);

  return (
    <div className="accent-picker">
      <div className="accent-cells">
        {ACCENT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="accent-cell"
            aria-pressed={preset.hex.toLowerCase() === accentColor.toLowerCase()}
            onClick={() => launcherActions.setAccentColor(preset.hex)}
          >
            <span className="accent-cell-color" style={{ background: preset.hex }} />
            {preset.name}
          </button>
        ))}
      </div>
      <div className="accent-custom">
        <span>{t.ui.ownColor}</span>
        <input
          type="range"
          className="accent-hue"
          aria-label={t.ui.huePicker}
          min={0}
          max={360}
          value={hexToHsv(accentColor).h}
          onChange={(e) => launcherActions.setAccentColor(accentFromHue(Number(e.target.value)))}
        />
        <HexField color={accentColor} onChange={launcherActions.setAccentColor} />
      </div>
    </div>
  );
};
