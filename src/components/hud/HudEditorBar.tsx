import React from 'react';
import { RotateCcw } from '../icons';
import { launcherActions, useT, type LauncherState } from '../../store/launcherStore';
import type { HudPlacementSide } from '../../utils/collisionSystem';
import { ChoiceGroup } from '../common/ChoiceGroup';

type DockConfig = LauncherState['dockConfig'];

type DockPreset = 'top' | 'center' | 'bottom';

const presetCoordinates = (preset: DockPreset, dockConfig: DockConfig) => {
  if (preset === 'center') return { x: 50, y: 50 };
  if (preset === 'bottom') return { x: 50, y: 76 };
  return { x: 50, y: dockConfig.showLabels && dockConfig.scale !== 'compact' ? 17 : 14 };
};

const applyPreset = (preset: DockPreset, dockConfig: DockConfig) =>
  launcherActions.setDockConfig({
    positionPreset: preset,
    customCoordinates: presetCoordinates(preset, dockConfig),
  });

interface HudEditorBarProps {
  dockConfig: DockConfig;
  accentColor: string;
  side: HudPlacementSide;
  isColorOpen: boolean;
  onToggleColor: () => void;
}

export const HudEditorBar: React.FC<HudEditorBarProps> = ({
  dockConfig,
  accentColor,
  side,
  isColorOpen,
  onToggleColor,
}) => {
  const t = useT();
  const h = t.hudEditor;
  const isFree = dockConfig.layoutMode === 'free_buttons';

  return (
    <div className={`hud-bar ${side}`} role="toolbar" aria-label={h.title}>
      <ChoiceGroup
        label={h.barMode}
        value={dockConfig.layoutMode}
        options={[
          { value: 'dock', label: h.unifiedDock },
          { value: 'free_buttons', label: h.freeButtons },
        ]}
        onChange={(mode) => launcherActions.setLayoutMode(mode)}
      />
      <ChoiceGroup
        label={h.dockScale}
        value={dockConfig.scale}
        options={[
          { value: 'normal', label: h.scaleNormal },
          { value: 'compact', label: h.scaleCompact },
        ]}
        onChange={(scale) => launcherActions.setDockConfig({ scale })}
      />
      <ChoiceGroup
        label={h.textLabels}
        value={dockConfig.showLabels ? 'show' : 'hide'}
        options={[
          { value: 'show', label: h.showText },
          { value: 'hide', label: h.hideText },
        ]}
        onChange={(choice) => launcherActions.setDockConfig({ showLabels: choice === 'show' })}
      />
      <div className="hud-bar-slot" aria-hidden={isFree} inert={isFree}>
        <div>
          <ChoiceGroup
            label={h.quickPosition}
            value={dockConfig.positionPreset}
            options={[
              { value: 'top', label: h.top },
              { value: 'center', label: h.center },
              { value: 'bottom', label: h.bottom },
            ]}
            onChange={(preset) => applyPreset(preset, dockConfig)}
          />
        </div>
      </div>

      <button
        type="button"
        className="ui-btn choice"
        data-color-toggle="true"
        aria-expanded={isColorOpen}
        onClick={onToggleColor}
      >
        <span className="accent-dot" style={{ background: accentColor }} />
        {h.color}
      </button>
      <button
        type="button"
        className="ui-btn quiet"
        onClick={() => launcherActions.resetAllPositions()}
        title={t.ui.resetAllPositions}
      >
        <RotateCcw size={18} />
        {h.reset}
      </button>
    </div>
  );
};
