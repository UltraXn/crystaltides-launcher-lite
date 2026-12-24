import React from 'react';
import {
  Move,
  RotateCcw,
  Check,
  Columns,
  Grid,
  ArrowUpToLine,
  ArrowDownToLine,
  Minus,
  ArrowLeftRight,
  Sparkles,
  Maximize2,
  Minimize2,
  Type,
  EyeOff,
} from 'lucide-react';
import { launcherActions, LauncherState, useT } from '../../store/launcherStore';

export interface HorizontalPanelProps {
  t: ReturnType<typeof useT>;
  dockConfig: LauncherState['dockConfig'];
  hudManualSide: LauncherState['hudManualSide'];
  accentColor: string;
  cycleSide: () => void;
  winW?: number;
}

const HorizontalHeaderControls: React.FC<HorizontalPanelProps> = ({
  t,
  dockConfig,
  hudManualSide,
  accentColor,
  cycleSide,
  winW = 1280,
}) => {
  const isNarrow = winW < 1200;

  return (
    <>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          marginRight: '2px',
          flexShrink: 0,
        }}
      >
        <Move size={14} style={{ color: accentColor }} />
        <span
          style={{
            fontSize: isNarrow ? '11px' : '12px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          {isNarrow ? t.hudEditor.titleNarrow : t.hudEditor.title}
        </span>
      </div>

      {/* Position side toggle button */}
      <button
        type="button"
        onClick={cycleSide}
        title={t.hudEditor.togglePosTitle}
        style={{
          background: hudManualSide !== 'auto' ? `${accentColor}33` : 'rgba(255, 255, 255, 0.05)',
          border:
            hudManualSide !== 'auto'
              ? `1px solid ${accentColor}`
              : '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '6px',
          color: hudManualSide !== 'auto' ? accentColor : 'rgba(248, 250, 252, 0.7)',
          padding: '4px 7px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '3px',
          fontSize: '11px',
          transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
        }}
      >
        <ArrowLeftRight size={12} />
      </button>

      <div style={{ width: '1px', height: '18px', background: 'rgba(255, 255, 255, 0.12)' }} />

      {/* Grouped vs Individual Buttons Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '8px',
          padding: '2px',
        }}
      >
        <button
          type="button"
          onClick={() => launcherActions.setLayoutMode('dock')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: isNarrow ? '3px 6px' : '4px 8px',
            borderRadius: '6px',
            border: 'none',
            background: dockConfig.layoutMode === 'dock' ? `${accentColor}33` : 'transparent',
            color: dockConfig.layoutMode === 'dock' ? accentColor : 'rgba(248, 250, 252, 0.6)',
            fontSize: isNarrow ? '10.5px' : '11px',
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <Columns size={12} />
          <span>{isNarrow ? 'Barra' : t.hudEditor.unifiedDock}</span>
        </button>

        <button
          type="button"
          onClick={() => launcherActions.setLayoutMode('free_buttons')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: isNarrow ? '3px 6px' : '4px 8px',
            borderRadius: '6px',
            border: 'none',
            background:
              dockConfig.layoutMode === 'free_buttons' ? `${accentColor}33` : 'transparent',
            color:
              dockConfig.layoutMode === 'free_buttons' ? accentColor : 'rgba(248, 250, 252, 0.6)',
            fontSize: isNarrow ? '10.5px' : '11px',
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <Grid size={12} />
          <span>{isNarrow ? 'Libres' : t.hudEditor.freeButtons}</span>
        </button>
      </div>
    </>
  );
};

interface HorizontalPresetProps {
  t: ReturnType<typeof useT>;
  dockConfig: LauncherState['dockConfig'];
  accentColor: string;
  winW?: number;
}

const getHorizontalToggleButtonStyle = (
  isSelected: boolean,
  accentColor: string,
  isNarrow: boolean,
): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  padding: isNarrow ? '3px 6px' : '4px 8px',
  borderRadius: '6px',
  border: 'none',
  background: isSelected ? `${accentColor}33` : 'transparent',
  color: isSelected ? accentColor : 'rgba(248, 250, 252, 0.6)',
  fontSize: isNarrow ? '10.5px' : '11px',
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
});

interface HorizontalScaleControlsProps {
  t: ReturnType<typeof useT>;
  scale: LauncherState['dockConfig']['scale'];
  accentColor: string;
  isNarrow: boolean;
}

const HorizontalScaleControls: React.FC<HorizontalScaleControlsProps> = ({
  t,
  scale,
  accentColor,
  isNarrow,
}) => {
  const isCompact = scale === 'compact';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        background: 'rgba(255, 255, 255, 0.04)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '8px',
        padding: '2px',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={() => launcherActions.setDockConfig({ scale: 'normal' })}
        title="Tamaño normal de botones (136x108px)"
        style={getHorizontalToggleButtonStyle(!isCompact, accentColor, isNarrow)}
      >
        <Maximize2 size={12} />
        <span>{t.hudEditor.scaleNormal}</span>
      </button>

      <button
        type="button"
        onClick={() => launcherActions.setDockConfig({ scale: 'compact' })}
        title="Modo compacto (botones reducidos a 96x74px)"
        style={getHorizontalToggleButtonStyle(isCompact, accentColor, isNarrow)}
      >
        <Minimize2 size={12} />
        <span>{t.hudEditor.scaleCompact}</span>
      </button>
    </div>
  );
};

interface HorizontalLabelToggleProps {
  t: ReturnType<typeof useT>;
  showLabels: boolean;
  accentColor: string;
  isNarrow: boolean;
}

const getLabelButtonStyle = (
  showLabels: boolean,
  accentColor: string,
  isNarrow: boolean,
): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  padding: isNarrow ? '3px 6px' : '4px 8px',
  borderRadius: '7px',
  border: showLabels ? `1px solid ${accentColor}` : '1px solid rgba(255, 255, 255, 0.1)',
  background: showLabels ? `${accentColor}33` : 'rgba(255, 255, 255, 0.05)',
  color: showLabels ? accentColor : 'rgba(248, 250, 252, 0.7)',
  fontSize: isNarrow ? '10.5px' : '11px',
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
  whiteSpace: 'nowrap',
  flexShrink: 0,
});

const HorizontalLabelToggle: React.FC<HorizontalLabelToggleProps> = ({
  t,
  showLabels,
  accentColor,
  isNarrow,
}) => {
  const title = showLabels
    ? 'Ocultar texto de los botones (solo iconos)'
    : 'Mostrar nombres y etiquetas de botones';

  return (
    <button
      type="button"
      onClick={() => launcherActions.setDockConfig({ showLabels: !showLabels })}
      title={title}
      style={getLabelButtonStyle(showLabels, accentColor, isNarrow)}
    >
      {showLabels ? <Type size={12} /> : <EyeOff size={12} />}
      <span>{showLabels ? t.hudEditor.showText : t.hudEditor.hideText}</span>
    </button>
  );
};

interface HorizontalPositionPresetsProps {
  t: ReturnType<typeof useT>;
  dockConfig: LauncherState['dockConfig'];
  accentColor: string;
  isNarrow: boolean;
}

const getPresetButtonStyle = (
  isActive: boolean,
  accentColor: string,
): React.CSSProperties => ({
  background: isActive ? `${accentColor}33` : 'transparent',
  border: 'none',
  borderRadius: '6px',
  color: isActive ? accentColor : 'rgba(248, 250, 252, 0.6)',
  padding: '4px 7px',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'background-color 0.15s ease, color 0.15s ease',
  flexShrink: 0,
});

const calculateTopCoordinateY = (showLabels: boolean, scale: string): number => {
  if (showLabels && scale !== 'compact') {
    return 17;
  }
  return 14;
};

const HorizontalPositionPresets: React.FC<HorizontalPositionPresetsProps> = ({
  t,
  dockConfig,
  accentColor,
}) => {
  const isTop = dockConfig.positionPreset === 'top';
  const isCenter = dockConfig.positionPreset === 'center';
  const isBottom = dockConfig.positionPreset === 'bottom';

  const handleSetTop = () => {
    launcherActions.setDockConfig({
      positionPreset: 'top',
      customCoordinates: {
        x: 50,
        y: calculateTopCoordinateY(dockConfig.showLabels, dockConfig.scale),
      },
    });
  };

  const handleSetCenter = () => {
    launcherActions.setDockConfig({
      positionPreset: 'center',
      customCoordinates: { x: 50, y: 50 },
    });
  };

  const handleSetBottom = () => {
    launcherActions.setDockConfig({
      positionPreset: 'bottom',
      customCoordinates: { x: 50, y: 76 },
    });
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        background: 'rgba(255, 255, 255, 0.04)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '8px',
        padding: '2px',
        gap: '2px',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={handleSetTop}
        title={t.hudEditor.top}
        aria-label={t.hudEditor.top}
        style={getPresetButtonStyle(isTop, accentColor)}
      >
        <ArrowUpToLine size={12} />
      </button>

      <button
        type="button"
        onClick={handleSetCenter}
        title={t.hudEditor.center}
        aria-label={t.hudEditor.center}
        style={getPresetButtonStyle(isCenter, accentColor)}
      >
        <Minus size={12} />
      </button>

      <button
        type="button"
        onClick={handleSetBottom}
        title={t.hudEditor.bottom}
        aria-label={t.hudEditor.bottom}
        style={getPresetButtonStyle(isBottom, accentColor)}
      >
        <ArrowDownToLine size={12} />
      </button>
    </div>
  );
};

interface HorizontalActionControlsProps {
  t: ReturnType<typeof useT>;
  accentColor: string;
  isNarrow: boolean;
  isVeryNarrow: boolean;
}

const HorizontalActionControls: React.FC<HorizontalActionControlsProps> = ({
  t,
  accentColor,
  isNarrow,
  isVeryNarrow,
}) => {
  return (
    <>
      {/* Hint Banner: Responsive text to prevent overflow */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          background: `${accentColor}18`,
          border: `1px solid ${accentColor}40`,
          borderRadius: '6px',
          padding: isNarrow ? '3px 6px' : '4px 8px',
          fontSize: isNarrow ? '10px' : '10.5px',
          color: accentColor,
          fontWeight: 600,
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
        title="Haz doble clic en cualquier botón del Dock para personalizarlo a fondo"
      >
        <Sparkles size={12} />
        {!isVeryNarrow && (
          <span>{isNarrow ? 'Personalizar' : 'Doble clic en botón para personalizar'}</span>
        )}
      </div>

      <div
        style={{
          width: '1px',
          height: '18px',
          background: 'rgba(255, 255, 255, 0.12)',
          flexShrink: 0,
        }}
      />

      {/* Reset */}
      <button
        type="button"
        onClick={() => launcherActions.resetAllPositions()}
        title="Restablecer todas las posiciones originales"
        style={{
          background: 'transparent',
          border: 'none',
          color: '#f87171',
          padding: isNarrow ? '3px 6px' : '4px 8px',
          borderRadius: '6px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          fontSize: isNarrow ? '10.5px' : '11px',
          fontWeight: 600,
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        <RotateCcw size={12} />
        <span>{t.hudEditor.reset}</span>
      </button>

      {/* Save & Exit (Single-line, non-wrapping, perfectly height-aligned) */}
      <button
        type="button"
        onClick={() => launcherActions.setEditingHud(false)}
        title={t.hudEditor.done}
        style={{
          background: `${accentColor}`,
          border: `1px solid ${accentColor}`,
          color: '#ffffff',
          padding: isNarrow ? '3px 9px' : '4px 12px',
          borderRadius: '7px',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          fontSize: isNarrow ? '11px' : '11.5px',
          fontWeight: 600,
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.35)',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          height: isNarrow ? '24px' : '26px',
          boxSizing: 'border-box',
        }}
      >
        <Check size={13} strokeWidth={3} />
        <span style={{ whiteSpace: 'nowrap' }}>Listo</span>
      </button>
    </>
  );
};

const HorizontalPresetAndActionControls: React.FC<HorizontalPresetProps> = ({
  t,
  dockConfig,
  accentColor,
  winW = 1280,
}) => {
  const isNarrow = winW < 1200;
  const isVeryNarrow = winW < 1050;

  return (
    <>
      <HorizontalScaleControls
        t={t}
        scale={dockConfig.scale}
        accentColor={accentColor}
        isNarrow={isNarrow}
      />

      <HorizontalLabelToggle
        t={t}
        showLabels={dockConfig.showLabels}
        accentColor={accentColor}
        isNarrow={isNarrow}
      />

      {dockConfig.layoutMode === 'dock' && (
        <HorizontalPositionPresets
          t={t}
          dockConfig={dockConfig}
          accentColor={accentColor}
          isNarrow={isNarrow}
        />
      )}

      <HorizontalActionControls
        t={t}
        accentColor={accentColor}
        isNarrow={isNarrow}
        isVeryNarrow={isVeryNarrow}
      />
    </>
  );
};

export const HudEditorHorizontalPanel: React.FC<HorizontalPanelProps> = (props) => {
  return (
    <>
      <HorizontalHeaderControls {...props} />
      <HorizontalPresetAndActionControls {...props} />
    </>
  );
};
