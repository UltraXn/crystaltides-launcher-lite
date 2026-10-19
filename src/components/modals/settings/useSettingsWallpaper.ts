import { useState, useRef } from 'react';
import { launcherActions } from '../../../store/launcherStore';
import {
  saveWallpaperFile,
  clearCustomWallpaper,
  isVideoSource,
} from '../../../utils/wallpaperStorage';

export const useSettingsWallpaper = () => {
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [wallpaperFeedback, setWallpaperFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const MAX_SIZE_MB = 500;
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setWallpaperFeedback({
        type: 'error',
        message: `El archivo supera los ${MAX_SIZE_MB} MB máximos permitidos. Por favor elige un archivo más liviano.`,
      });
      return;
    }

    setWallpaperFeedback({
      type: 'success',
      message: 'Guardando y optimizando fondo en almacenamiento local...',
    });

    try {
      const result = await saveWallpaperFile(file);
      launcherActions.setCustomWallpaper(result.url, result.isVideo);
      let feedbackMsg = 'Imagen de fondo aplicada exitosamente.';
      if (result.isVideo) {
        feedbackMsg =
          'Vídeo de fondo configurado exitosamente (reproducción con audio habilitada).';
      } else if (file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')) {
        feedbackMsg = 'GIF animado aplicado exitosamente.';
      }
      setWallpaperFeedback({
        type: 'success',
        message: feedbackMsg,
      });
      setTimeout(() => setWallpaperFeedback(null), 4500);
    } catch (err) {
      console.error('Error al guardar wallpaper:', err);
      setWallpaperFeedback({
        type: 'error',
        message: 'Ocurrió un error al guardar el archivo en almacenamiento local.',
      });
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleApplyUrl = async () => {
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    if (
      !trimmed.startsWith('http://') &&
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('data:')
    ) {
      setWallpaperFeedback({
        type: 'error',
        message: 'Por favor introduce una URL válida que empiece por https:// o http://',
      });
      return;
    }
    await clearCustomWallpaper();
    const isVid = isVideoSource(trimmed);
    launcherActions.setCustomWallpaper(trimmed, isVid);
    let urlFeedbackMsg = 'Fondo aplicado desde URL.';
    if (isVid) {
      urlFeedbackMsg = 'Vídeo aplicado desde enlace directo (audio habilitado).';
    } else if (trimmed.toLowerCase().includes('.gif')) {
      urlFeedbackMsg = 'GIF animado aplicado desde URL.';
    }
    setWallpaperFeedback({
      type: 'success',
      message: urlFeedbackMsg,
    });
    setCustomUrlInput('');
    setTimeout(() => setWallpaperFeedback(null), 4500);
  };

  const handleResetWallpaper = async () => {
    await clearCustomWallpaper();
    launcherActions.setCustomWallpaper(null, false);
    launcherActions.setWallpaper('ct_night');
    setWallpaperFeedback({
      type: 'success',
      message: 'Restablecido al fondo por defecto.',
    });
    setTimeout(() => setWallpaperFeedback(null), 3000);
  };

  const handleSelectPreset = async (presetId: string) => {
    await clearCustomWallpaper();
    launcherActions.setCustomWallpaper(null, false);
    launcherActions.setWallpaper(presetId);
    setWallpaperFeedback({
      type: 'success',
      message: 'Fondo oficial aplicado.',
    });
    setTimeout(() => setWallpaperFeedback(null), 3000);
  };

  return {
    customUrlInput,
    setCustomUrlInput,
    wallpaperFeedback,
    fileInputRef,
    handleFileChange,
    handleApplyUrl,
    handleResetWallpaper,
    handleSelectPreset,
  };
};
