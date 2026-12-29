import { useEffect, useRef, useState } from 'react';
import { launcherActions, useT, type DockButtonId } from '../../store/launcherStore';
import { saveButtonMediaFile, clearButtonMedia, isVideoSource } from '../../utils/wallpaperStorage';

export const saveUploadedButtonMedia = async (
  buttonId: DockButtonId,
  file: File,
): Promise<void> => {
  const isVideo = file.type.startsWith('video/') || isVideoSource(file.name);
  const res = await saveButtonMediaFile(buttonId, file, false);

  if (isVideo) {
    launcherActions.setDockButtonCustomization(buttonId, {
      bgType: 'video',
      bgVideo: res.url,
      bgImage: undefined,
      bgVideoOpacity: 0.85,
    });
  } else {
    launcherActions.setDockButtonCustomization(buttonId, {
      bgType: 'image',
      bgImage: res.url,
      bgVideo: undefined,
    });
  }
};

export const saveUploadedIcon = async (buttonId: DockButtonId, file: File): Promise<void> => {
  const res = await saveButtonMediaFile(buttonId, file, true);
  launcherActions.setDockButtonCustomization(buttonId, {
    iconType: 'custom_image',
    customIconUrl: res.url,
  });
};

/** Deja el botón como venía y borra los archivos que se le hubieran subido. */
export const resetButtonCustomization = async (buttonId: DockButtonId): Promise<void> => {
  await clearButtonMedia(buttonId, false);
  await clearButtonMedia(buttonId, true);
  launcherActions.resetDockButtonCustomization(buttonId);
};

export interface MediaStatus {
  text: string;
  isError?: boolean;
}

/** Muestra «Cargando», y luego el resultado durante un momento. */
export const useMediaStatus = () => {
  const t = useT();
  const [status, setStatus] = useState<MediaStatus | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const run = async (task: () => Promise<void>, doneText: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setStatus({ text: t.ui.loadingFile });
    try {
      await task();
      setStatus({ text: doneText });
    } catch (err) {
      console.error('Error updating dock button media:', err);
      setStatus({ text: t.ui.loadFailed, isError: true });
    }
    timerRef.current = setTimeout(() => setStatus(null), 3000);
  };

  return { status, run };
};
