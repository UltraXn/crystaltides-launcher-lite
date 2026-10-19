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
import {
  launcherActions,
  LauncherState,
  useT,
} from '../../store/launcherStore';

export interface VerticalPanelProps {
  t: ReturnType<typeof useT>;
  dockConfig: LauncherState['dockConfig'];
  hudManualSide: LauncherState['hudManualSide'];
  accentColor: string;
  effectiveSide: 'left' | 'right' | 'center';
  cycleSide: () => void;
}

const VerticalHeaderControls: React.FC<VerticalPanelProps> = ({
  t,
  dockConfig,
  hudManualSide,
  accentColor,
  effectiveSide,
  cycleSide,
}) => {
  return (
    <>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '8px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Move size={15} style={{ color: accentColor }} />
          <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.2px' }}>
            {t.hudEditor.title}
          </span>
        </div>
        <button
          type="button"
          onClick={cycleSide}
          title={
            effectiveSide === 'right' ? t.hudEditor.posMenuLeft : t.hudEditor.posMenuRight
          }
          style={{
            background:
              hudManualSide !== 'auto'
                ? `${accentColor}33`
                : 'rgba(255, 255, 255, 0.06)',
            border:
              hudManualSide !== 'auto'
                ? `1px solid ${accentColor}`
                : '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '6px',
            color: accentColor,
            padding: '4px 6px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArrowLeftRight size={13} />
        </button>
      </div>

      {/* Layout Mode Selector */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <span
          style={{
            fontSize: '9.5px',
            fontWeight: 600,
            color: 'rgba(248, 250, 252, 0.45)',
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}
        >
          {t.hudEditor.barMode}
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <button
            type="button"
            onClick={() => launcherActions.setLayoutMode('dock')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '7px 10px',
              borderRadius: '8px',
              border:
                dockConfig.layoutMode === 'dock'
                  ? `1px solid ${accentColor}`
                  : '1px solid rgba(255, 255, 255, 0.08)',
              background:
                dockConfig.layoutMode === 'dock'
                  ? `${accentColor}33`
                  : 'rgba(255, 255, 255, 0.03)',
              color:
                dockConfig.layoutMode === 'dock' ? accentColor : 'rgba(248, 250, 252, 0.7)',
              fontWeight: 600,
              fontSize: '11.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <Columns size={13} />
            <span>{t.hudEditor.unifiedDock}</span>
          </button>
          <button
            type="button"
            onClick={() => launcherActions.setLayoutMode('free_buttons')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '7px 10px',
              borderRadius: '8px',
              border:
                dockConfig.layoutMode === 'free_buttons'
                  ? `1px solid ${accentColor}`
                  : '1px solid rgba(255, 255, 255, 0.08)',
              background:
                dockConfig.layoutMode === 'free_buttons'
                  ? `${accentColor}33`
                  : 'rgba(255, 255, 255, 0.03)',
              color:
                dockConfig.layoutMode === 'free_buttons'
                  ? accentColor
                  : 'rgba(248, 250, 252, 0.7)',
              fontWeight: 600,
              fontSize: '11.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <Grid size={13} />
            <span>{t.hudEditor.freeButtons}</span>
          </button>
        </div>
      </div>
    </>
  );
};

interface VerticalPresetsProps {
  t: ReturnType<typeof useT>;
  dockConfig: LauncherState['dockConfig'];
  accentColor: string;
}

const getVerticalPresetButtonStyle = (
  isActive: boolean,
  accentColor: string,
): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '6px 10px',
  borderRadius: '7px',
  border: isActive ? `1px solid ${accentColor}` : '1px solid rgba(255, 255, 255, 0.08)',
  background: isActive ? `${accentColor}33` : 'rgba(255, 255, 255, 0.03)',
  color: isActive ? accentColor : 'rgba(248, 250, 252, 0.7)',
  fontSize: '11.5px',
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'all 0.15s ease',
});

const getVerticalSegmentButtonStyle = (
  isSelected: boolean,
  accentColor: string,
): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '4px',
  padding: '5px 4px',
  borderRadius: '6px',
  border: 'none',
  background: isSelected ? `${accentColor}33` : 'transparent',
  color: isSelected ? accentColor : 'rgba(248, 250, 252, 0.6)',
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer',
});

const calculateTopCoordinateY = (showLabels: boolean, scale: string): number => {
  if (showLabels && scale !== 'compact') {
    return 17;
  }
  return 14;
};

interface VerticalPositionPresetsProps {
  t: ReturnType<typeof useT>;
  dockConfig: LauncherState['dockConfig'];
  accentColor: string;
}

const VerticalPositionPresets: React.FC<VerticalPositionPresetsProps> = ({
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span
        style={{
          fontSize: '9.5px',
          fontWeight: 600,
          color: 'rgba(248, 250, 252, 0.45)',
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
        }}
      >
        {t.hudEditor.quickPosition}
      </span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <button
          type="button"
          onClick={handleSetTop}
          style={getVerticalPresetButtonStyle(isTop, accentColor)}
        >
          <ArrowUpToLine size={13} />
          <span>{t.hudEditor.top}</span>
        </button>
        <button
          type="button"
          onClick={handleSetCenter}
          style={getVerticalPresetButtonStyle(isCenter, accentColor)}
        >
          <Minus size={13} />
          <span>{t.hudEditor.center}</span>
        </button>
        <button
          type="button"
          onClick={handleSetBottom}
          style={getVerticalPresetButtonStyle(isBottom, accentColor)}
        >
          <ArrowDownToLine size={13} />
          <span>{t.hudEditor.bottom}</span>
        </button>
      </div>
    </div>
  );
};

interface VerticalScaleControlsProps {
  t: ReturnType<typeof useT>;
  scale: LauncherState['dockConfig']['scale'];
  accentColor: string;
}

const VerticalScaleControls: React.FC<VerticalScaleControlsProps> = ({
  t,
  scale,
  accentColor,
}) => {
  const isCompact = scale === 'compact';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span
        style={{
          fontSize: '9.5px',
          fontWeight: 600,
          color: 'rgba(248, 250, 252, 0.45)',
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
        }}
      >
        {t.hudEditor.dockScale}
      </span>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '4px',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '8px',
          padding: '2px',
        }}
      >
        <button
          type="button"
          onClick={() => launcherActions.setDockConfig({ scale: 'normal' })}
          style={getVerticalSegmentButtonStyle(!isCompact, accentColor)}
        >
          <Maximize2 size={12} />
          <span>{t.hudEditor.scaleNormal}</span>
        </button>
        <button
          type="button"
          onClick={() => launcherActions.setDockConfig({ scale: 'compact' })}
          style={getVerticalSegmentButtonStyle(isCompact, accentColor)}
        >
          <Minimize2 size={12} />
          <span>{t.hudEditor.scaleCompact}</span>
        </button>
      </div>
    </div>
  );
};

interface VerticalLabelControlsProps {
  t: ReturnType<typeof useT>;
  showLabels: boolean;
  accentColor: string;
}

const VerticalLabelControls: React.FC<VerticalLabelControlsProps> = ({
  t,
  showLabels,
  accentColor,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span
        style={{
          fontSize: '9.5px',
          fontWeight: 600,
          color: 'rgba(248, 250, 252, 0.45)',
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
        }}
      >
        {t.hudEditor.textLabels}
      </span>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '4px',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '8px',
          padding: '2px',
        }}
      >
        <button
          type="button"
          onClick={() => launcherActions.setDockConfig({ showLabels: true })}
          style={getVerticalSegmentButtonStyle(showLabels, accentColor)}
        >
          <Type size={12} />
          <span>{t.hudEditor.showText}</span>
        </button>
        <button
          type="button"
          onClick={() => launcherActions.setDockConfig({ showLabels: false })}
          style={getVerticalSegmentButtonStyle(!showLabels, accentColor)}
        >
          <EyeOff size={12} />
          <span>{t.hudEditor.hideText}</span>
        </button>
      </div>
    </div>
  );
};

interface VerticalDockSlidersProps {
  t: ReturnType<typeof useT>;
  dockConfig: LauncherState['dockConfig'];
  accentColor: string;
}

const VerticalDockSliders: React.FC<VerticalDockSlidersProps> = ({
  t,
  dockConfig,
  accentColor,
}) => {
  const percentage = Math.round(dockConfig.bgOpacity * 100);

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span
            style={{
              fontSize: '9.5px',
              color: 'rgba(248, 250, 252, 0.45)',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            {t.hudEditor.opacity}
          </span>
          <span
            style={{
              fontSize: '10px',
              color: '#f8fafc',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {percentage}%
          </span>
        </div>
        <input
          type="range"
          min="0.1"
          max="1"
          step="0.05"
          value={dockConfig.bgOpacity}
          aria-label={t.hudEditor.opacity}
          onChange={(e) =>
            launcherActions.setDockConfig({ bgOpacity: parseFloat(e.target.value) })
          }
          style={{ width: '100%', accentColor, cursor: 'pointer' }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span
            style={{
              fontSize: '9.5px',
              color: 'rgba(248, 250, 252, 0.45)',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            {t.hudEditor.borderRadius}
          </span>
          <span
            style={{
              fontSize: '10px',
              color: '#f8fafc',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {dockConfig.borderRadius}px
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="30"
          step="1"
          value={dockConfig.borderRadius}
          aria-label={t.hudEditor.borderRadius}
          onChange={(e) =>
            launcherActions.setDockConfig({
              borderRadius: parseInt(e.target.value, 10),
            })
          }
          style={{ width: '100%', accentColor, cursor: 'pointer' }}
        />
      </div>
    </>
  );
};

interface VerticalActionControlsProps {
  t: ReturnType<typeof useT>;
  accentColor: string;
}

const VerticalActionControls: React.FC<VerticalActionControlsProps> = ({
  t,
  accentColor,
}) => {
  return (
    <>
      {/* Customization Tip */}
      <div
        style={{
          background: `${accentColor}14`,
          border: `1px solid ${accentColor}33`,
          borderRadius: '8px',
          padding: '8px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            color: accentColor,
            fontSize: '10.5px',
            fontWeight: 700,
          }}
        >
          <Sparkles size={12} />
          <span>Personalizar Botón</span>
        </div>
        <span
          style={{ fontSize: '9.5px', color: 'rgba(255, 255, 255, 0.65)', lineHeight: 1.35 }}
        >
          Haz clic en cualquier botón del Dock para editar su fondo, vídeo, tamaño, SVG y
          efectos.
        </span>
      </div>

      {/* Actions: Reset & Done */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          paddingTop: '8px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          marginTop: '2px',
        }}
      >
        <button
          type="button"
          onClick={() => launcherActions.resetAllPositions()}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            padding: '7px 10px',
            borderRadius: '8px',
            border: '1px solid rgba(244, 63, 94, 0.25)',
            background: 'rgba(244, 63, 94, 0.06)',
            color: '#fb7185',
            fontSize: '11.5px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <RotateCcw size={13} />
          <span>{t.hudEditor.reset}</span>
        </button>
        <button
          type="button"
          onClick={() => launcherActions.setEditingHud(false)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            padding: '9px 12px',
            borderRadius: '8px',
            border: `1px solid ${accentColor}`,
            background: `linear-gradient(135deg, ${accentColor}, #0f766e)`,
            color: '#ffffff',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: `0 4px 14px ${accentColor}40`,
          }}
        >
          <Check size={14} strokeWidth={3} />
          <span>{t.hudEditor.done}</span>
        </button>
      </div>
    </>
  );
};

const VerticalPresetsAndSliders: React.FC<VerticalPresetsProps> = ({
  t,
  dockConfig,
  accentColor,
}) => {
  const isDockMode = dockConfig.layoutMode === 'dock';

  return (
    <>
      {isDockMode && (
        <VerticalPositionPresets
          t={t}
          dockConfig={dockConfig}
          accentColor={accentColor}
        />
      )}
      <VerticalScaleControls
        t={t}
        scale={dockConfig.scale}
        accentColor={accentColor}
      />
      <VerticalLabelControls
        t={t}
        showLabels={dockConfig.showLabels}
        accentColor={accentColor}
      />
      {isDockMode && (
        <VerticalDockSliders
          t={t}
          dockConfig={dockConfig}
          accentColor={accentColor}
        />
      )}
      <VerticalActionControls
        t={t}
        accentColor={accentColor}
      />
    </>
  );
};

export const HudEditorVerticalPanel: React.FC<VerticalPanelProps> = (props) => {
  return (
    <>
      <VerticalHeaderControls {...props} />
      <VerticalPresetsAndSliders {...props} />
    </>
  );
};
