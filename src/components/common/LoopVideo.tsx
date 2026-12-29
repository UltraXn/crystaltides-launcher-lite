import React, { useEffect, useRef } from 'react';
import { useLauncherStore, type LauncherState } from '../../store/launcherStore';

/** Vídeo de fondo de la barra o de un botón; sin animaciones se queda en un fotograma. */
export const LoopVideo: React.FC<React.ComponentProps<'video'>> = (props) => {
  const isStill = useLauncherStore((s: LauncherState) => s.settings.disableAnimations);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (isStill) videoRef.current?.pause();
    else videoRef.current?.play()?.catch(() => {});
  }, [isStill]);

  return <video ref={videoRef} autoPlay={!isStill} loop muted playsInline {...props} />;
};
