import React from 'react';
import {
  Sparkles,
  RotateCcw,
  CheckCircle2,
  Upload,
  Link as LinkIcon,
  Volume2,
  VolumeX,
  Film,
  AlertCircle,
} from 'lucide-react';
import {
  launcherActions,
  WALLPAPERS,
  WallpaperOption,
  useT,
} from '../../../../store/launcherStore';
import { getCustomWallpaperLabel } from '../../../../utils/settingsUtils';
import { isVideoSource } from '../../../../utils/wallpaperStorage';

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
  return (
    <div className="settings-section">
      <div className="settings-section-header">
        <span
          className="settings-label-title"
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Sparkles size={14} style={{ color: '#16A085' }} />
          {t.settings.wallpaperTitle}
        </span>
        {customWallpaperUrl && (
          <button
            type="button"
            onClick={handleResetWallpaper}
            className="wallpaper-reset-btn"
            title={t.settings.resetOfficialTitle}
          >
            <RotateCcw size={12} />
            {t.settings.resetOfficial}
          </button>
        )}
      </div>
      <p
        style={{
          fontSize: '11px',
          color: 'rgba(248, 250, 252, 0.5)',
          margin: '2px 0 8px 0',
        }}
      >
        {t.settings.wallpaperDesc}
      </p>

      {/* Preset Wallpapers */}
      <div className="wallpaper-presets-grid">
        {WALLPAPERS.map((wp: WallpaperOption) => {
          const isSelected = !customWallpaperUrl && activeWallpaperId === wp.id;
          return (
            <button
              type="button"
              key={wp.id}
              onClick={() => handleSelectPreset(wp.id)}
              className={`wallpaper-preset-card ${isSelected ? 'active' : ''}`}
              style={{ backgroundImage: `url(${wp.url})` }}
            >
              <div className="wallpaper-preset-overlay" />
              <span className="wallpaper-preset-title">{wp.name}</span>
              {isSelected && (
                <div style={{ position: 'absolute', top: '6px', right: '6px', zIndex: 2 }}>
                  <CheckCircle2 size={14} color="#16A085" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Custom Upload or URL */}
      <div className="wallpaper-custom-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/ogg,video/quicktime"
              data-testid="wallpaper-file-input"
              aria-label={t.settings.uploadBtn}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="wallpaper-upload-btn"
            >
              <Upload size={14} />
              {t.settings.uploadBtn}
            </button>
          </div>

          {customWallpaperUrl && (
            <div className="wallpaper-active-badge">
              {isVideoWallpaper || isVideoSource(customWallpaperUrl) ? (
                <Film size={12} color="#16A085" />
              ) : (
                <CheckCircle2 size={12} />
              )}
              <span>{getCustomWallpaperLabel(customWallpaperUrl, isVideoWallpaper)}</span>
            </div>
          )}
        </div>

        {/* Video Audio & Volume Controls */}
        {customWallpaperUrl && (isVideoWallpaper || isVideoSource(customWallpaperUrl)) && (
          <div
            style={{
              marginTop: '12px',
              padding: '10px 14px',
              borderRadius: '8px',
              background: 'rgba(21, 61, 76, 0.25)',
              border: '1px solid rgba(22, 160, 133, 0.35)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Film size={12} color="#16A085" />
                {t.settings.videoAudio}
              </span>
              <button
                type="button"
                onClick={() => launcherActions.setWallpaperMuted(!wallpaperMuted)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  background: wallpaperMuted
                    ? 'rgba(239, 68, 68, 0.15)'
                    : 'rgba(22, 160, 133, 0.18)',
                  border: wallpaperMuted
                    ? '1px solid rgba(239, 68, 68, 0.3)'
                    : '1px solid rgba(22, 160, 133, 0.45)',
                  color: wallpaperMuted ? '#f87171' : '#16A085',
                  fontSize: '11px',
                  cursor: 'pointer',
                  transition:
                    'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
                }}
              >
                {wallpaperMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                {wallpaperMuted ? t.settings.soundMuted : t.settings.soundActive}
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Volume2 size={12} color="rgba(248, 250, 252, 0.6)" />
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={wallpaperMuted ? 0 : wallpaperVolume}
                onChange={(e) => {
                  if (wallpaperMuted) launcherActions.setWallpaperMuted(false);
                  launcherActions.setWallpaperVolume(parseFloat(e.target.value));
                }}
                aria-label={t.settings.wallpaperVolumeAria}
                style={{ flex: 1, accentColor: '#16A085', cursor: 'pointer' }}
              />
              <span
                style={{
                  fontSize: '10px',
                  color: '#16A085',
                  fontWeight: 600,
                  width: '32px',
                  textAlign: 'right',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {wallpaperMuted ? '0%' : `${Math.round(wallpaperVolume * 100)}%`}
              </span>
            </div>
          </div>
        )}

        {/* URL input option */}
        <div className="wallpaper-url-box">
          <input
            type="text"
            placeholder={t.settings.directUrlPlaceholder}
            aria-label={t.settings.wallpaperUrlAria}
            value={customUrlInput}
            onChange={(e) => setCustomUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (e.nativeEvent.isComposing) return;
                e.preventDefault();
                handleApplyUrl();
              }
            }}
            className="wallpaper-url-input"
          />
          <button
            type="button"
            onClick={() => handleApplyUrl()}
            className="wallpaper-url-apply-btn"
          >
            <LinkIcon
              size={12}
              style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }}
            />
            {t.settings.apply}
          </button>
        </div>

        {/* Feedback message */}
        {wallpaperFeedback && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              color: wallpaperFeedback.type === 'success' ? '#4ade80' : '#f87171',
              marginTop: '2px',
            }}
          >
            {wallpaperFeedback.type === 'success' ? (
              <CheckCircle2 size={12} />
            ) : (
              <AlertCircle size={12} />
            )}
            <span>{wallpaperFeedback.message}</span>
          </div>
        )}
      </div>
    </div>
  );
};
