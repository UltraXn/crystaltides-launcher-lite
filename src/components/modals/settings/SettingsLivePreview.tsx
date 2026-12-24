import React from 'react';
import {
  useLauncherStore,
  WALLPAPERS,
  type LauncherState,
  type BuiltinDockButtonId,
  type DockButtonId,
  useT,
} from '../../../store/launcherStore';
import { useModuleStore } from '../../../modules';
import { isVideoSource } from '../../../utils/wallpaperStorage';
import { resolveActiveBtnColor } from '../../../utils/settingsUtils';

const isBuiltin = (id: DockButtonId, names: object): id is BuiltinDockButtonId => id in names;

/** Miniatura de la pantalla de inicio que refleja el fondo, el tema y el dock actuales. */
export const SettingsLivePreview: React.FC = () => {
  const t = useT();
  const activeWallpaperId = useLauncherStore((s: LauncherState) => s.activeWallpaperId);
  const customWallpaperUrl = useLauncherStore((s: LauncherState) => s.customWallpaperUrl);
  const isVideoWallpaper = useLauncherStore((s: LauncherState) => s.isVideoWallpaper);
  const accentColor = useLauncherStore((s: LauncherState) => s.accentColor);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);

  const modules = useModuleStore((s) => s.modules);
  const enabledModuleIds = useModuleStore((s) => s.enabledModuleIds);

  const preset = WALLPAPERS.find((w) => w.id === activeWallpaperId) ?? WALLPAPERS[0];
  const url = customWallpaperUrl ?? preset.url;
  const isVideo = isVideoWallpaper || isVideoSource(url);
  const buttons = dockConfig.buttonOrder
    .filter((id) => dockConfig.visibleButtons.includes(id))
    .filter((id) => isBuiltin(id, t.dock));

  return (
    <div className="settings-preview" aria-hidden="true">
      {isVideo ? (
        <video className="settings-preview-media" src={url} autoPlay loop muted playsInline />
      ) : (
        <img className="settings-preview-media" src={url} alt="" />
      )}
      <div className="settings-preview-dock">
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
