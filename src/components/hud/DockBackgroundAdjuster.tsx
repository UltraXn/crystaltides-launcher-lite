import React from 'react';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../../store/launcherStore';
import { SliderField } from '../common/SliderField';

export const DockBackgroundAdjuster: React.FC = () => {
  const t = useT();
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const posX = dockConfig.dockBgPosX ?? 50;
  const posY = dockConfig.dockBgPosY ?? 50;
  const scale = dockConfig.dockBgScale ?? 100;
  const opacity = Math.round((dockConfig.dockBgOpacity ?? 1) * 100);
  const isDefault = posX === 50 && posY === 50 && scale === 100 && opacity === 100;
  const update = launcherActions.updateDockBackgroundTransform;

  return (
    <>
      <div className="hud-sliders">
        <SliderField
          label={t.ui.horizontalPos}
          value={posX}
          min={0}
          max={100}
          display={`${posX} %`}
          onChange={(value) => update({ posX: value })}
        />
        <SliderField
          label={t.ui.verticalPos}
          value={posY}
          min={0}
          max={100}
          display={`${posY} %`}
          onChange={(value) => update({ posY: value })}
        />
        <SliderField
          label={t.ui.zoomScale}
          value={scale}
          min={100}
          max={250}
          display={`${scale} %`}
          onChange={(value) => update({ scale: value })}
        />
        <SliderField
          label={t.hudEditor.opacity}
          value={opacity}
          min={15}
          max={100}
          display={`${opacity} %`}
          onChange={(value) => update({ opacity: value / 100 })}
        />
      </div>
      {!isDefault && (
        <button
          type="button"
          className="ui-link hud-end"
          onClick={() => launcherActions.resetDockBackgroundTransform()}
        >
          {t.ui.resetFraming}
        </button>
      )}
    </>
  );
};
