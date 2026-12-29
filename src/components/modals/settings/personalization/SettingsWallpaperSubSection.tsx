import React from 'react';
import { Upload, Volume2, VolumeX } from '../../../icons';
import {
  launcherActions,
  WALLPAPERS,
  type WallpaperOption,
  useT,
} from '../../../../store/launcherStore';
import { getCustomWallpaperLabel } from '../../../../utils/settingsUtils';
import { isVideoSource } from '../../../../utils/wallpaperStorage';
import { SliderField } from '../../../common/SliderField';
import { SettingsBlock } from '../SettingsControls';

export interface SettingsWallpaperSubSectionProps {
  customWallpaperUrl: string | null;
  activeWallpaperId: string | null;
  isVideoWallpaper: boolean;
  wallpaperMuted: boolean;
  wallpaperVolume: number;
  customUrlInput: string;
  setCustomUrlInput: (v: string) => void;
  wallpaperFeedback: { type: 'success' | 'error'; message: string } | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleResetWallpaper: () => void;
  handleSelectPreset: (id: string) => void;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleApplyUrl: (urlToApply?: string) => void;
  t: ReturnType<typeof useT>;
}

const CustomWallpaperThumb: React.FC<{ url: string | null; isVideo: boolean }> = ({
  url,
  isVideo,
}) => {
  if (!url) {
    return (
      <span className="wallpaper-upload">
        <Upload size={18} />
      </span>
    );
  }
  return isVideo ? <video src={url} muted playsInline preload="metadata" /> : <img src={url} alt="" />;
};

const changeVolume = (volume: number, isMuted: boolean) => {
  if (isMuted) launcherActions.setWallpaperMuted(false);
  launcherActions.setWallpaperVolume(volume);
};

export const SettingsWallpaperSubSection: React.FC<SettingsWallpaperSubSectionProps> = ({
  customWallpaperUrl,
  activeWallpaperId,
  isVideoWallpaper,
  wallpaperMuted,
  wallpaperVolume,
  customUrlInput,
  setCustomUrlInput,
  wallpaperFeedback,
  fileInputRef,
  handleResetWallpaper,
  handleSelectPreset,
  handleFileChange,
  handleApplyUrl,
  t,
}) => {
  const isCustomVideo =
    Boolean(customWallpaperUrl) && (isVideoWallpaper || isVideoSource(customWallpaperUrl ?? ''));
  const audibleVolume = wallpaperMuted ? 0 : wallpaperVolume;

  return (
    <SettingsBlock
      title={t.settings.wallpaperTitle}
      description={t.settings.wallpaperDesc}
      action={
        customWallpaperUrl && (
          <button
            type="button"
            className="ui-link"
            title={t.settings.resetOfficialTitle}
            onClick={handleResetWallpaper}
          >
            {t.settings.resetOfficial}
          </button>
        )
      }
    >
      <div className="wallpaper-options">
        {WALLPAPERS.map((wp: WallpaperOption) => (
          <button
            type="button"
            key={wp.id}
            className="wallpaper-option"
            aria-pressed={!customWallpaperUrl && activeWallpaperId === wp.id}
            onClick={() => handleSelectPreset(wp.id)}
          >
            <img src={wp.url} alt="" />
            {wp.name}
          </button>
        ))}
        <button
          type="button"
          className="wallpaper-option"
          aria-pressed={Boolean(customWallpaperUrl)}
          onClick={() => fileInputRef.current?.click()}
        >
          <CustomWallpaperThumb url={customWallpaperUrl} isVideo={isCustomVideo} />
          {customWallpaperUrl
            ? getCustomWallpaperLabel(customWallpaperUrl, isVideoWallpaper)
            : t.settings.uploadBtn}
        </button>
      </div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/ogg,video/quicktime"
        data-testid="wallpaper-file-input"
        aria-label={t.settings.uploadBtn}
        hidden
      />

      <div className="ui-inline-form">
        <input
          type="text"
          className="ui-input"
          placeholder={t.settings.directUrlPlaceholder}
          aria-label={t.settings.wallpaperUrlAria}
          value={customUrlInput}
          onChange={(e) => setCustomUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            handleApplyUrl();
          }}
        />
        <button type="button" className="ui-btn" onClick={() => handleApplyUrl()}>
          {t.settings.apply}
        </button>
      </div>

      {isCustomVideo && (
        <div className="wallpaper-audio">
          <SliderField
            label={t.settings.wallpaperVolumeAria}
            value={audibleVolume}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(audibleVolume * 100)} %`}
            onChange={(volume) => changeVolume(volume, wallpaperMuted)}
          />
          <button
            type="button"
            className="ui-btn"
            onClick={() => launcherActions.setWallpaperMuted(!wallpaperMuted)}
          >
            {wallpaperMuted ? <Volume2 size={18} /> : <VolumeX size={18} />}
            {wallpaperMuted ? t.settings.unmuteVideo : t.settings.muteVideo}
          </button>
        </div>
      )}

      {wallpaperFeedback && (
        <p role="status" className={wallpaperFeedback.type === 'success' ? 'is-success' : 'is-error'}>
          {wallpaperFeedback.message}
        </p>
      )}
    </SettingsBlock>
  );
};
