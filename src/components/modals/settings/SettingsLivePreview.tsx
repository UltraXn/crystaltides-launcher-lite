import React from 'react';
import {
  useLauncherStore,
  type LauncherState,
  type BuiltinDockButtonId,
  type DockButtonId,
  useT,
} from '../../../store/launcherStore';
import { useModuleStore } from '../../../modules';
import { WallpaperMedia } from '../../common/WallpaperMedia';
import { resolveActiveBtnColor } from '../../../utils/settingsUtils';
import { resolveDockBackground } from '../../../utils/homeDockUtils';

const isBuiltin = (id: DockButtonId, names: object): id is BuiltinDockButtonId => id in names;

/** Miniatura de la pantalla de inicio que refleja el fondo, el tema y el dock actuales. */
export const SettingsLivePreview: React.FC = () => {
  const t = useT();
  const accentColor = useLauncherStore((s: LauncherState) => s.accentColor);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);

  const modules = useModuleStore((s) => s.modules);
  const enabledModuleIds = useModuleStore((s) => s.enabledModuleIds);

  const buttons = dockConfig.buttonOrder
    .filter((id) => dockConfig.visibleButtons.includes(id))
    .filter((id) => isBuiltin(id, t.dock));

  return (
    <div className="settings-preview" aria-hidden="true">
      <WallpaperMedia />
      <div
        className="settings-preview-dock"
        style={{
          background: resolveDockBackground(dockConfig.bgOpacity),
          borderRadius: dockConfig.borderRadius,
        }}
      >
        {buttons.map((id) => {
          const color = resolveActiveBtnColor(
            id,
            dockConfig.customButtonColors,
            dockConfig.startBtnColorMode,
            dockConfig.customStartBtnColor,
            accentColor,
          );
          return (
            <span key={id} style={id === 'launch' ? { color } : undefined}>
              {t.dock[id]}
            </span>
          );
        })}
        {modules
          .filter((mod) => enabledModuleIds.includes(mod.id) && mod.slots.dockButton)
          .map((mod) => (
            <span key={mod.id}>{mod.slots.dockButton?.label}</span>
          ))}
      </div>
    </div>
  );
};
