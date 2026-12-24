import { useState, useRef } from 'react';
import { launcherActions } from '../../../store/launcherStore';
import {
  saveWallpaperFile,
  clearCustomWallpaper,
  isVideoSource,
} from '../../../utils/wallpaperStorage';
import { uiText } from '../../../i18n/uiText';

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
        message: uiText().wpTooBig.replace('{0}', String(MAX_SIZE_MB)),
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
          uiText().wpVideoSet;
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
        message: uiText().wpSaveFailed,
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
        message: uiText().wpBadUrl,
      });
      return;
    }
    await clearCustomWallpaper();
    const isVid = isVideoSource(trimmed);
    launcherActions.setCustomWallpaper(trimmed, isVid);
    let urlFeedbackMsg = uiText().wpFromUrl;
    if (isVid) {
      urlFeedbackMsg = uiText().wpVideoFromUrl;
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
      message: uiText().wpOfficial,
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
