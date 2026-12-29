import React from 'react';
import { useLauncherStore, WALLPAPERS, type LauncherState } from '../../store/launcherStore';
import { isVideoSource } from '../../utils/wallpaperStorage';

/** El fondo de pantalla en uso, para las vistas previas. */
export const WallpaperMedia: React.FC = () => {
  const activeWallpaperId = useLauncherStore((s: LauncherState) => s.activeWallpaperId);
  const customWallpaperUrl = useLauncherStore((s: LauncherState) => s.customWallpaperUrl);
  const isVideoWallpaper = useLauncherStore((s: LauncherState) => s.isVideoWallpaper);

  const preset = WALLPAPERS.find((w) => w.id === activeWallpaperId) ?? WALLPAPERS[0];
  const url = customWallpaperUrl ?? preset.url;

  return isVideoWallpaper || isVideoSource(url) ? (
    <video className="settings-preview-media" src={url} autoPlay loop muted playsInline />
  ) : (
    <img className="settings-preview-media" src={url} alt="" />
  );
};
