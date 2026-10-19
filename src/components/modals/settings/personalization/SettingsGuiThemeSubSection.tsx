import React from 'react';
import { Type, RotateCcw, Check } from 'lucide-react';
import {
  launcherActions,
  LauncherState,
  GuiFontFamily,
  GuiBgPreset,
  GuiBorderPreset,
  useT,
} from '../../../../store/launcherStore';
import { CustomColorPicker } from '../../../common/CustomColorPicker';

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
  return (
    <div
      className="settings-section"
      style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '16px' }}
    >
      <div className="settings-section-header">
        <span
          className="settings-label-title"
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Type size={14} style={{ color: accentColor }} />
          {t.settings.guiThemeTitle}
        </span>
        {(guiTheme.fontFamily !== 'jost' ||
          guiTheme.bgMode !== 'obsidian' ||
          guiTheme.borderMode !== 'subtle' ||
          guiTheme.borderRadius !== 16) && (
          <button
            type="button"
            onClick={() => launcherActions.resetGuiTheme()}
            className="wallpaper-reset-btn"
            title={t.settings.resetGuiTitle}
          >
            <RotateCcw size={12} />
            {t.settings.resetGui}
          </button>
        )}
      </div>
      <p
        style={{
          fontSize: '11px',
          color: 'rgba(248, 250, 252, 0.5)',
          margin: '2px 0 12px 0',
        }}
      >
        {t.settings.guiThemeDesc}
      </p>

      {/* 1. Fuente / Tipografía */}
      <div style={{ marginBottom: '14px' }}>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: '#e2e8f0',
            display: 'block',
            marginBottom: '6px',
          }}
        >
          {t.settings.fontTitle}
        </span>
        <div className="dock-preset-group" style={{ margin: 0, flexWrap: 'wrap' }}>
          {[
            { id: 'jost', label: t.settings.fontJost },
            { id: 'inter', label: t.settings.fontInter },
            { id: 'outfit', label: t.settings.fontOutfit },
            { id: 'fira-code', label: t.settings.fontFiraCode },
            { id: 'pixel', label: t.settings.fontPixel },
          ].map((font) => (
            <button
              key={font.id}
              type="button"
              onClick={() => launcherActions.setGuiTheme({ fontFamily: font.id as GuiFontFamily })}
              className={`dock-preset-pill ${guiTheme.fontFamily === font.id ? 'active' : ''}`}
            >
              {guiTheme.fontFamily === font.id && <Check size={12} color="#16A085" />}
              <span>{font.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Color de Fondo de la GUI / Modales */}
      <div style={{ marginBottom: '14px' }}>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: '#e2e8f0',
            display: 'block',
            marginBottom: '6px',
          }}
        >
          {t.settings.guiBgColorTitle}
        </span>
        <div className="dock-preset-group" style={{ margin: 0, flexWrap: 'wrap' }}>
          {[
            { id: 'obsidian', label: t.settings.bgObsidian, hex: '#140C30' },
            { id: 'midnight', label: t.settings.bgMidnight, hex: '#14253E' },
            { id: 'amethyst', label: t.settings.bgAmethyst, hex: '#160a24' },
            { id: 'emerald', label: t.settings.bgEmerald, hex: '#153D4C' },
            { id: 'crimson', label: t.settings.bgCrimson, hex: '#20080e' },
          ].map((bg) => (
            <button
              key={bg.id}
              type="button"
              onClick={() => launcherActions.setGuiTheme({ bgMode: bg.id as GuiBgPreset })}
              className={`dock-preset-pill ${guiTheme.bgMode === bg.id ? 'active' : ''}`}
            >
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  backgroundColor: bg.hex,
                  border: '1px solid rgba(255,255,255,0.2)',
                }}
              />
              <span>{bg.label}</span>
            </button>
          ))}

          <CustomColorPicker
            color={guiTheme.customBgColor ?? '#140C30'}
            onChange={(hex) =>
              launcherActions.setGuiTheme({
                bgMode: 'custom',
                customBgColor: hex,
              })
            }
            label={t.settings.customBgPicker}
          />
        </div>
      </div>

      {/* 3. Color de Bordes de la GUI */}
      <div style={{ marginBottom: '14px' }}>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: '#e2e8f0',
            display: 'block',
            marginBottom: '6px',
          }}
        >
          {t.settings.guiBorderColorTitle}
        </span>
        <div className="dock-preset-group" style={{ margin: 0, flexWrap: 'wrap' }}>
          {[
            { id: 'subtle', label: t.settings.borderSubtle },
            {
              id: 'accent',
              label: t.settings.borderDynamicAccent.replace('{accent}', accentColor.toUpperCase()),
            },
            { id: 'cyan', label: t.settings.borderCyan },
            { id: 'amber', label: t.settings.borderAmber },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => launcherActions.setGuiTheme({ borderMode: b.id as GuiBorderPreset })}
              className={`dock-preset-pill ${guiTheme.borderMode === b.id ? 'active' : ''}`}
            >
              {guiTheme.borderMode === b.id && <Check size={12} color="#16A085" />}
              <span>{b.label}</span>
            </button>
          ))}

          <CustomColorPicker
            color={guiTheme.customBorderColor ?? '#16A085'}
            onChange={(hex) =>
              launcherActions.setGuiTheme({
                borderMode: 'custom',
                customBorderColor: hex,
              })
            }
            label={t.settings.customBorderPicker}
          />
        </div>
      </div>

      {/* 4. Curvatura de Bordes (Border Radius) */}
      <div>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: '#e2e8f0',
            display: 'block',
            marginBottom: '6px',
          }}
        >
          {t.settings.borderRadiusTitle}
        </span>
        <div className="dock-preset-group" style={{ margin: 0 }}>
          {[
            { radius: 8, label: t.settings.radiusAngular },
            { radius: 12, label: t.settings.radiusSoft },
            { radius: 16, label: t.settings.radiusStandard },
            { radius: 22, label: t.settings.radiusCapsule },
          ].map((r) => (
            <button
              key={r.radius}
              type="button"
              onClick={() => launcherActions.setGuiTheme({ borderRadius: r.radius })}
              className={`dock-preset-pill ${guiTheme.borderRadius === r.radius ? 'active' : ''}`}
            >
              <span>{r.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
