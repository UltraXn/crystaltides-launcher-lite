import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  RotateCcw,
  Copy,
  Check,
  Palette,
  Code2,
  Sparkles,
  Layers,
  Info,
  User,
  Settings,
  Rocket,
  Video,
  Maximize2,
  Flame,
  Ban,
  Activity,
  Tv,
  Upload,
} from '../icons';
import DOMPurify from 'dompurify';
import { useLauncherStore,
  launcherActions,
  LauncherState,
  DockButtonId,
  ORIGINAL_BUTTON_SVGS,
  DockButtonCustomization,
  DockButtonEffect, useT } from '../../store/launcherStore';
import { useModuleStore } from '../../modules';
import { CustomColorPicker } from '../common/CustomColorPicker';
import { saveButtonMediaFile } from '../../utils/wallpaperStorage';
import { uiText } from '../../i18n/uiText';
import { DEFAULT_ACCENT, PLAY_GREEN } from '../../config/accent';

interface ButtonCustomizerModalProps {
  buttonId?: DockButtonId;
  isOpen?: boolean;
  onClose?: () => void;
}

const BUTTON_METADATA: Record<
  string,
  { name: string; icon: React.ReactNode; defaultColor: string }
> = {
  instances: {
    get name() {
      return uiText().instancesBoth;
    },
    icon: <Layers size={18} color="var(--accent-text)" />,
    defaultColor: DEFAULT_ACCENT,
  },
  about: {
    get name() {
      return uiText().aboutBoth;
    },
    icon: <Info size={18} color="var(--text-secondary)" />,
    defaultColor: '#94a3b8',
  },
  accounts: {
    get name() {
      return uiText().accountsBoth;
    },
    icon: <User size={18} color="#a855f7" />,
    defaultColor: '#a855f7',
  },
  settings: {
    get name() {
      return uiText().settingsBoth;
    },
    icon: <Settings size={18} color="var(--text-secondary)" />,
    defaultColor: '#cbd5e1',
  },
  launch: {
    get name() {
      return uiText().startGameBoth;
    },
    icon: <Rocket size={18} color="var(--success)" />,
    defaultColor: PLAY_GREEN,
  },
};

const SPECIAL_EFFECT_OPTIONS: {
  id: DockButtonEffect;
  label: string;
  icon: React.ReactNode;
  desc: string;
}[] = [
  {
    id: 'none',
    get label() {
      return uiText().none;
    },
    icon: <Ban size={14} />,
    get desc() {
      return uiText().fxNoneDesc;
    },
  },
  {
    id: 'rainbow_rgb',
    get label() {
      return uiText().chromaRgb;
    },
    icon: <Sparkles size={14} />,
    get desc() {
      return uiText().fxRgbDesc;
    },
  },
  {
    id: 'neon_pulse',
    get label() {
      return uiText().lightPulse;
    },
    icon: <Activity size={14} />,
    get desc() {
      return uiText().fxPulseDesc;
    },
  },
  {
    id: 'glitch',
    get label() {
      return uiText().digitalGlitch;
    },
    icon: <Tv size={14} />,
    get desc() {
      return uiText().fxGlitchDesc;
    },
  },
  {
    id: 'hologram',
    get label() {
      return uiText().hologram;
    },
    icon: <Layers size={14} />,
    get desc() {
      return uiText().fxHoloDesc;
    },
  },
  {
    id: 'fire',
    get label() {
      return uiText().warmFire;
    },
    icon: <Flame size={14} />,
    get desc() {
      return uiText().fxFireDesc;
    },
  },
];

function getButtonMeta(
  activeBtnId: string,
  modules: {
    id: string;
    name: string;
    slots: { dockButton?: { label?: string; icon?: React.ReactNode; defaultColor?: string } };
  }[],
  accentColor: string,
) {
  const modId = activeBtnId.startsWith('mod:') ? activeBtnId.slice(4) : null;
  const mod = modId ? modules.find((m) => m.id === modId) : null;

  return (
    BUTTON_METADATA[activeBtnId] ?? {
      name: mod?.slots.dockButton?.label
        ? `${mod.slots.dockButton.label} (${mod.name})`
        : (mod?.name ?? activeBtnId),
      icon: mod?.slots.dockButton?.icon ?? <Sparkles size={18} color="var(--accent-text)" />,
      defaultColor: mod?.slots.dockButton?.defaultColor ?? accentColor,
    }
  );
}

interface ButtonIconPreviewProps {
  currentIconType: string;
  custom: DockButtonCustomization;
  metaIcon: React.ReactNode;
  effectiveContentColor: string;
}

const ButtonIconPreview: React.FC<ButtonIconPreviewProps> = ({
  currentIconType,
  custom,
  metaIcon,
  effectiveContentColor,
}) => {
  const t = useT();
  if (currentIconType === 'none') {
    return (
      <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.4)', fontStyle: 'italic' }}>
        {t.ui.noIcon}
      </span>
    );
  }
  const scale = custom.iconScale ?? 1;
  if (currentIconType === 'custom_svg' && custom.customSvg) {
    const sanitized = DOMPurify.sanitize(custom.customSvg, {
      USE_PROFILES: { svg: true, svgFilters: true },
    });
    return (
      <div
        className="dock-custom-svg"
        style={{
          width: `${24 * scale}px`,
          height: `${24 * scale}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: effectiveContentColor,
        }}
        dangerouslySetInnerHTML={{ __html: sanitized }}
      />
    );
  }
  if (currentIconType === 'custom_image' && custom.customIconUrl) {
    return (
      <img
        src={custom.customIconUrl}
        alt=""
        style={{
          width: `${22 * scale}px`,
          height: `${22 * scale}px`,
          objectFit: 'contain',
        }}
      />
    );
  }
  return (
    <div
      style={{
        transform: `scale(${scale})`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {metaIcon}
    </div>
  );
};

interface CustomizerLivePreviewProps {
  custom: DockButtonCustomization;
  dockConfig: LauncherState['dockConfig'];
  meta: { name: string; icon: React.ReactNode };
  effectiveContentColor: string;
  currentBgType: string;
  currentIconType: string;
  currentEffect: string;
}

const CustomizerLivePreview: React.FC<CustomizerLivePreviewProps> = ({
  custom,
  dockConfig,
  meta,
  effectiveContentColor,
  currentBgType,
  currentIconType,
  currentEffect,
}) => {
  const t = useT();
  const previewWidth = custom.customWidth ? `${custom.customWidth}px` : '136px';
  const previewHeight = custom.customHeight ? `${custom.customHeight}px` : '80px';
  const previewScale = custom.scale ?? 1;
  const previewRadius = custom.borderRadius ?? dockConfig.borderRadius;
  const previewRotation = custom.rotation ?? 0;

  const getEffectClassName = () => {
    if (currentEffect === 'rainbow_rgb') return 'btn-fx-rainbow-rgb';
    if (currentEffect === 'neon_pulse') return 'btn-fx-neon-pulse';
    if (currentEffect === 'glitch') return 'btn-fx-glitch';
    if (currentEffect === 'hologram') return 'btn-fx-hologram';
    if (currentEffect === 'fire') return 'btn-fx-fire';
    return '';
  };

  const getBackgroundStyle = () => {
    if (currentBgType === 'color' && custom.bgColor) return custom.bgColor;
    if (currentBgType === 'image' && custom.bgImage) {
      return `url(${custom.bgImage}) center / cover no-repeat`;
    }
    return 'rgba(26, 32, 42, 0.9)';
  };

  return (
    <div
      style={{
        background:
          'rgba(26, 32, 42, 0.6)',
        border: '1px solid rgba(255, 255, 255, 0.09)',
        borderRadius: '12px',
        padding: '24px 16px',
        marginBottom: '14px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '140px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: '8px',
          left: '12px',
          fontSize: '11px',
          fontWeight: 600,
          color: 'rgba(255, 255, 255, 0.4)',
        }}
      >
        {t.ui.livePreview}
      </div>

      <div
        className={`dock-segment ${getEffectClassName()}`}
        style={{
          width: previewWidth,
          height: previewHeight,
          transform: `scale(${previewScale}) rotate(${previewRotation}deg)`,
          transformOrigin: 'center center',
          borderRadius: `${previewRadius}px`,
          background: getBackgroundStyle(),
          color: effectiveContentColor,
          border:
            currentBgType === 'color' && custom.bgColor
              ? `1px solid ${custom.bgColor}80`
              : '1px solid rgba(255, 255, 255, 0.16)',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.8)',
          transition: 'background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, opacity 0.25s ease, transform 0.25s ease',
        }}
      >
        {currentBgType === 'video' && custom.bgVideo && (
          <video
            src={custom.bgVideo}
            autoPlay
            loop
            muted
            playsInline
            className="dock-button-video-bg"
            style={{ opacity: custom.bgVideoOpacity ?? 0.85 }}
          />
        )}

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '5px',
            pointerEvents: 'none',
          }}
        >
          <ButtonIconPreview
            currentIconType={currentIconType}
            custom={custom}
            metaIcon={meta.icon}
            effectiveContentColor={effectiveContentColor}
          />
          {dockConfig.showLabels && (
            <span
              style={{
                fontSize: '12px',
                fontWeight: 600,
                color: effectiveContentColor,
                textShadow: '0 1px 4px rgba(0,0,0,0.9)',
              }}
            >
              {meta.name.split(' (')[0]}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

interface CustomizerBackgroundTabProps {
  buttonId: DockButtonId;
  custom: DockButtonCustomization;
  currentBgType: string;
  handleUpdate: (patch: Partial<DockButtonCustomization>) => void;
}

const CustomizerBackgroundTab: React.FC<CustomizerBackgroundTabProps> = ({
  buttonId,
  custom,
  currentBgType,
  handleUpdate,
}) => {
  const t = useT();
  const [isUploading, setIsUploading] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploading(true);
      const res = await saveButtonMediaFile(buttonId, file, false);
      handleUpdate({
        bgType: 'image',
        bgImage: res.url,
        bgVideo: undefined,
      });
    } catch (err) {
      console.error('Error al subir imagen de fondo:', err);
    } finally {
      setIsUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploading(true);
      const res = await saveButtonMediaFile(buttonId, file, false);
      handleUpdate({
        bgType: 'video',
        bgVideo: res.url,
        bgImage: undefined,
        bgVideoOpacity: custom.bgVideoOpacity ?? 0.85,
      });
    } catch (err) {
      console.error('Error al subir vídeo de fondo:', err);
    } finally {
      setIsUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            display: 'block',
            marginBottom: '8px',
          }}
        >
          {t.ui.bgTypeColon}
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
          {[
            { id: 'default', label: t.ui.standardGlass, desc: t.ui.translucent },
            { id: 'color', label: t.ui.solidColor, desc: t.ui.colorGradient },
            { id: 'image', label: t.ui.imageTexture, desc: t.ui.photoOrPattern },
            { id: 'video', label: t.ui.loopVideo, desc: t.ui.animatedMedia },
          ].map((bgOpt) => (
            <button
              key={bgOpt.id}
              type="button"
              onClick={() =>
                handleUpdate({ bgType: bgOpt.id as DockButtonCustomization['bgType'] })
              }
              style={{
                padding: '10px 8px',
                borderRadius: '8px',
                border:
                  currentBgType === bgOpt.id
                    ? '1px solid var(--accent-primary)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                background:
                  currentBgType === bgOpt.id
                    ? 'rgba(var(--accent-rgb), 0.12)'
                    : 'rgba(255, 255, 255, 0.03)',
                color: currentBgType === bgOpt.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                cursor: 'pointer',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
              }}
            >
              <span style={{ fontSize: '12px', fontWeight: 600 }}>{bgOpt.label}</span>
              <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.45)' }}>
                {bgOpt.desc}
              </span>
            </button>
          ))}
        </div>
      </div>

      {currentBgType === 'color' && (
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.02)',
            padding: '12px',
            borderRadius: '10px',
            border: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          <CustomColorPicker
            color={custom.bgColor ?? '#1e293b'}
            onChange={(hex) => handleUpdate({ bgColor: hex })}
            label={t.ui.buttonBgColor}
          />
        </div>
      )}

      {currentBgType === 'image' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*,.png,.jpg,.jpeg,.webp,.gif"
            style={{ display: 'none' }}
            onChange={handleImageUpload}
          />

          <div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                display: 'block',
                marginBottom: '6px',
              }}
            >
              {t.ui.bgImageColon}
            </span>
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={isUploading}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px 14px',
                borderRadius: '8px',
                background: 'rgba(var(--accent-rgb), 0.1)',
                border: '1px solid rgba(var(--accent-rgb), 0.3)',
                color: 'var(--accent-primary)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: isUploading ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
                transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
              }}
            >
              <Upload size={15} />
              <span>{isUploading ? t.ui.uploadingImage : t.ui.uploadImage}</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '2px 0' }}>
            <div style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.08)' }} />
            <span
              style={{
                fontSize: '11px',
                color: 'var(--text-muted)',
                fontWeight: 600,
              }}
            >
              {t.ui.orPasteUrl}
            </span>
            <div style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.08)' }} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label
              htmlFor="bg-image-url-input"
              style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              {t.ui.customImageUrlColon}
            </label>
            <input
              id="bg-image-url-input"
              type="text"
              value={custom.bgImage ?? ''}
              onChange={(e) => handleUpdate({ bgImage: e.target.value.trim() })}
              placeholder={t.ui.urlOrImagePath}
              aria-label={t.ui.bgImageUrl}
              className="login-text-input"
              style={{ fontSize: '12px', height: '34px' }}
            />
          </div>
        </div>
      )}

      {currentBgType === 'video' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/ogg,image/webp,image/gif"
            style={{ display: 'none' }}
            onChange={handleVideoUpload}
          />

          <div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                display: 'block',
                marginBottom: '6px',
              }}
            >
              {t.ui.loopVideoColon}
            </span>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              disabled={isUploading}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px 14px',
                borderRadius: '8px',
                background: 'rgba(var(--accent-rgb), 0.1)',
                border: '1px solid rgba(var(--accent-rgb), 0.3)',
                color: 'var(--accent-primary)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: isUploading ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
                transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
              }}
            >
              <Upload size={15} />
              <span>{isUploading ? t.ui.uploadingVideo : t.ui.uploadVideo}</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '2px 0' }}>
            <div style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.08)' }} />
            <span
              style={{
                fontSize: '11px',
                color: 'var(--text-muted)',
                fontWeight: 600,
              }}
            >
              {t.ui.orPasteUrl}
            </span>
            <div style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.08)' }} />
          </div>

          <div>
            <label
              htmlFor="bg-video-url-input"
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                display: 'block',
                marginBottom: '4px',
              }}
            >
              {t.ui.loopVideoUrlColon}
            </label>
            <input
              id="bg-video-url-input"
              type="text"
              value={custom.bgVideo ?? ''}
              onChange={(e) => handleUpdate({ bgVideo: e.target.value.trim() })}
              placeholder="https://.../video.mp4"
              aria-label={t.ui.bgVideoUrl}
              className="login-text-input"
              style={{ fontSize: '12px', height: '34px' }}
            />
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '4px',
              }}
            >
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.ui.videoOpacityTheColon}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-primary)', fontWeight: 600 }}>
                {Math.round((custom.bgVideoOpacity ?? 0.85) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={custom.bgVideoOpacity ?? 0.85}
              onChange={(e) => handleUpdate({ bgVideoOpacity: parseFloat(e.target.value) })}
              aria-label={t.ui.videoOpacity}
              style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface CustomizerGeometryTabProps {
  custom: DockButtonCustomization;
  dockConfig: LauncherState['dockConfig'];
  handleUpdate: (patch: Partial<DockButtonCustomization>) => void;
}

const CustomizerGeometryTab: React.FC<CustomizerGeometryTabProps> = ({
  custom,
  dockConfig,
  handleUpdate,
}) => {
  const t = useT();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
        {t.ui.sizeHint}
      </span>

      <div
        style={{
          background: 'rgba(255, 255, 255, 0.02)',
          padding: '12px',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
            {t.ui.buttonWidthColon}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                color: 'var(--accent-primary)',
                fontWeight: 600,
              }}
            >
              {custom.customWidth ? `${custom.customWidth}px` : t.ui.automatic}
            </span>
            {custom.customWidth && (
              <button
                type="button"
                onClick={() => handleUpdate({ customWidth: undefined })}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--danger)',
                  fontSize: '11px',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                Auto
              </button>
            )}
          </div>
        </div>
        <input
          type="range"
          min="50"
          max="320"
          step="2"
          value={custom.customWidth ?? 136}
          onChange={(e) => handleUpdate({ customWidth: parseInt(e.target.value, 10) })}
          aria-label={t.ui.buttonWidth}
          style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
        />
      </div>

      <div
        style={{
          background: 'rgba(255, 255, 255, 0.02)',
          padding: '12px',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
            {t.ui.buttonHeightColon}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                color: 'var(--accent-primary)',
                fontWeight: 600,
              }}
            >
              {(() => {
                if (dockConfig.layoutMode === 'dock') return t.ui.automaticUnified;
                if (custom.customHeight) return `${custom.customHeight}px`;
                return t.ui.automatic;
              })()}
            </span>
            {custom.customHeight && (
              <button
                type="button"
                onClick={() => handleUpdate({ customHeight: undefined })}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--danger)',
                  fontSize: '11px',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                Auto
              </button>
            )}
          </div>
        </div>
        {dockConfig.layoutMode === 'dock' ? (
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            {t.ui.unifiedHeightHint}
          </p>
        ) : (
          <input
            type="range"
            min="36"
            max="160"
            step="2"
            value={custom.customHeight ?? 80}
            onChange={(e) => handleUpdate({ customHeight: parseInt(e.target.value, 10) })}
            aria-label={t.ui.buttonHeight}
            style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
          />
        )}
      </div>

      <div
        style={{
          background: 'rgba(255, 255, 255, 0.02)',
          padding: '12px',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
            {t.ui.generalScaleColon}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--accent-primary)',
              fontWeight: 600,
            }}
          >
            {(custom.scale ?? 1).toFixed(2)}x
          </span>
        </div>
        <input
          type="range"
          min="0.5"
          max="1.6"
          step="0.05"
          value={custom.scale ?? 1}
          onChange={(e) => handleUpdate({ scale: parseFloat(e.target.value) })}
          aria-label={t.ui.buttonScale}
          style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.02)',
            padding: '12px',
            borderRadius: '10px',
            border: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
              {t.ui.radiusColon}
            </span>
            <span
              style={{
                fontSize: '11px',
                color: 'var(--accent-primary)',
                fontWeight: 600,
              }}
            >
              {custom.borderRadius ?? dockConfig.borderRadius}px
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="40"
            step="1"
            value={custom.borderRadius ?? dockConfig.borderRadius}
            onChange={(e) => handleUpdate({ borderRadius: parseInt(e.target.value, 10) })}
            aria-label={t.ui.borderRadius}
            style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
          />
        </div>

        <div
          style={{
            background: 'rgba(255, 255, 255, 0.02)',
            padding: '12px',
            borderRadius: '10px',
            border: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
              {t.ui.rotationTiltColon}
            </span>
            <span
              style={{
                fontSize: '11px',
                color: 'var(--accent-primary)',
                fontWeight: 600,
              }}
            >
              {custom.rotation ?? 0}°
            </span>
          </div>
          <input
            type="range"
            min="-30"
            max="30"
            step="1"
            value={custom.rotation ?? 0}
            onChange={(e) => handleUpdate({ rotation: parseInt(e.target.value, 10) })}
            aria-label={t.ui.buttonRotation}
            style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
          />
        </div>
      </div>
    </div>
  );
};

interface CustomizerEffectsTabProps {
  currentEffect: string;
  handleUpdate: (patch: Partial<DockButtonCustomization>) => void;
}

const CustomizerEffectsTab: React.FC<CustomizerEffectsTabProps> = ({
  currentEffect,
  handleUpdate,
}) => {
  const t = useT();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
        {t.ui.pickEffect}
      </span>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
        {SPECIAL_EFFECT_OPTIONS.map((eff) => (
          <button
            key={eff.id}
            type="button"
            onClick={() => handleUpdate({ specialEffect: eff.id })}
            style={{
              padding: '12px',
              borderRadius: '10px',
              border:
                currentEffect === eff.id
                  ? '1px solid var(--accent-primary)'
                  : '1px solid rgba(255, 255, 255, 0.07)',
              background:
                currentEffect === eff.id ? 'rgba(var(--accent-rgb), 0.12)' : 'rgba(255, 255, 255, 0.025)',
              color: currentEffect === eff.id ? 'var(--text-primary)' : 'var(--text-secondary)',
              cursor: 'pointer',
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '14px' }}>{eff.icon}</span>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>{eff.label}</span>
            </div>
            <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.5)' }}>{eff.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

interface CustomizerIconTabProps {
  custom: DockButtonCustomization;
  currentIconType: string;
  copiedOriginalSvg: boolean;
  handleUpdate: (patch: Partial<DockButtonCustomization>) => void;
  handleCopyOriginalSvg: () => void;
}

const CustomizerIconTab: React.FC<CustomizerIconTabProps> = ({
  custom,
  currentIconType,
  copiedOriginalSvg,
  handleUpdate,
  handleCopyOriginalSvg,
}) => {
  const t = useT();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            display: 'block',
            marginBottom: '8px',
          }}
        >
          {t.ui.iconModeColon}
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
          {[
            { id: 'default', label: t.ui.originalIcon },
            { id: 'custom_svg', label: t.ui.ownSvg },
            { id: 'custom_image', label: t.ui.imageOrUrl },
            { id: 'none', label: t.ui.withoutIcon },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                handleUpdate({ iconType: opt.id as DockButtonCustomization['iconType'] })
              }
              style={{
                padding: '10px 8px',
                borderRadius: '8px',
                border:
                  currentIconType === opt.id
                    ? '1px solid var(--accent-primary)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                background:
                  currentIconType === opt.id
                    ? 'rgba(var(--accent-rgb), 0.12)'
                    : 'rgba(255, 255, 255, 0.03)',
                color: currentIconType === opt.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'center',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div
        style={{
          background: 'rgba(255, 255, 255, 0.02)',
          padding: '12px',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
            {t.ui.iconSizeScaleColon}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--accent-primary)',
              fontWeight: 600,
            }}
          >
            {(custom.iconScale ?? 1).toFixed(2)}x
          </span>
        </div>
        <input
          type="range"
          min="0.5"
          max="5.0"
          step="0.05"
          value={custom.iconScale ?? 1}
          onChange={(e) => handleUpdate({ iconScale: parseFloat(e.target.value) })}
          aria-label={t.ui.iconScale}
          style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
        />
      </div>

      {currentIconType === 'custom_svg' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <label
              htmlFor="custom-svg-code-input"
              style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              {t.ui.pasteSvg}
            </label>
            <button
              type="button"
              onClick={handleCopyOriginalSvg}
              style={{
                background: copiedOriginalSvg
                  ? 'rgba(var(--success-rgb), 0.2)'
                  : 'rgba(255, 255, 255, 0.06)',
                border: copiedOriginalSvg
                  ? '1px solid var(--success)'
                  : '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '6px',
                color: copiedOriginalSvg ? '#86efac' : 'var(--text-secondary)',
                fontSize: '11px',
                fontWeight: 600,
                padding: '4px 8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              {copiedOriginalSvg ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedOriginalSvg ? t.ui.svgCopied : t.ui.copyOriginalSvg}</span>
            </button>
          </div>
          <textarea
            id="custom-svg-code-input"
            rows={4}
            value={custom.customSvg ?? ''}
            onChange={(e) => handleUpdate({ customSvg: e.target.value })}
            placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">...</svg>'
            aria-label={t.ui.customSvgCode}
            style={{
              width: '100%',
              background: 'rgba(0, 0, 0, 0.5)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: '8px',
              padding: '8px',
              fontSize: '11px',
              fontFamily: 'var(--font-fira)',
              color: 'var(--accent-text)',
              resize: 'vertical',
              boxSizing: 'border-box',
            }}
          />
        </div>
      )}

      {currentIconType === 'custom_image' && (
        <div>
          <label
            htmlFor="custom-icon-url-input"
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              display: 'block',
              marginBottom: '6px',
            }}
          >
            {t.ui.externalIconUrlColon}
          </label>
          <input
            id="custom-icon-url-input"
            type="text"
            value={custom.customIconUrl ?? ''}
            onChange={(e) => handleUpdate({ customIconUrl: e.target.value.trim() })}
            placeholder={t.ui.iconUrlPlaceholder}
            aria-label={t.ui.customIconUrl}
            className="login-text-input"
            style={{ fontSize: '12px', height: '34px' }}
          />
        </div>
      )}
    </div>
  );
};

interface CustomizerColorTabProps {
  effectiveContentColor: string;
  handleUpdate: (patch: Partial<DockButtonCustomization>) => void;
}

const CustomizerColorTab: React.FC<CustomizerColorTabProps> = ({
  effectiveContentColor,
  handleUpdate,
}) => {
  const t = useT();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.6)' }}>
        {t.ui.contrastHint}
      </span>
      <CustomColorPicker
        color={effectiveContentColor}
        onChange={(hex) => handleUpdate({ contentColor: hex })}
        label={t.ui.textIconColor}
      />
    </div>
  );
};

export const ButtonCustomizerModal: React.FC<ButtonCustomizerModalProps> = ({
  buttonId: propButtonId,
  isOpen: propIsOpen,
  onClose: propOnClose,
}) => {
  const t = useT();
  const storeButtonId = useLauncherStore((s: LauncherState) => s.customizingButtonId);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const accentColor = useLauncherStore((s: LauncherState) => s.accentColor);

  const activeBtnId = propButtonId ?? storeButtonId;
  const isModalOpen = propIsOpen ?? storeButtonId !== null;

  const handleClose = useCallback(() => {
    if (propOnClose) {
      propOnClose();
    } else {
      launcherActions.closeButtonCustomizer();
    }
  }, [propOnClose]);

  const [activeTab, setActiveTab] = useState<
    'background' | 'geometry' | 'effects' | 'icon' | 'color'
  >('background');
  const [copiedOriginalSvg, setCopiedOriginalSvg] = useState(false);

  const modules = useModuleStore((s) => s.modules);

  useEffect(() => {
    if (!isModalOpen || !activeBtnId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, activeBtnId, handleClose]);

  if (!isModalOpen || !activeBtnId) return null;

  const meta = getButtonMeta(activeBtnId, modules, accentColor);
  const custom = dockConfig.buttonCustomizations?.[activeBtnId] ?? {};
  const currentBgType = custom.bgType ?? 'default';
  const currentIconType = custom.iconType ?? 'default';
  const currentEffect = custom.specialEffect ?? 'none';
  const effectiveContentColor = custom.contentColor ?? meta.defaultColor ?? accentColor;

  const handleUpdate = (patch: Partial<DockButtonCustomization>) => {
    launcherActions.setDockButtonCustomization(activeBtnId, patch);
  };

  const handleCopyOriginalSvg = () => {
    const rawSvg = (ORIGINAL_BUTTON_SVGS as Record<string, string>)[activeBtnId] ?? '';
    if (!rawSvg) return;
    navigator.clipboard.writeText(rawSvg);
    setCopiedOriginalSvg(true);
    setTimeout(() => setCopiedOriginalSvg(false), 2000);
  };

  return (
    <div
      className="papyrus-modal-overlay"
      style={{ zIndex: 120, background: 'rgba(0, 0, 0, 0.85)', backdropFilter: 'blur(12px)' }}
    >
      <button
        type="button"
        aria-label={t.ui.closeModal}
        tabIndex={-1}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          background: 'transparent',
          cursor: 'default',
        }}
        onClick={handleClose}
      />
      <dialog
        open
        className="papyrus-settings-card"
        aria-label={t.ui.customizeNamed.replace('{name}', meta.name)}
        style={{
          width: '680px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '24px',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 25px 65px rgba(0, 0, 0, 0.95)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '14px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            paddingBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'rgba(var(--accent-rgb), 0.1)',
                border: '1px solid rgba(var(--accent-rgb), 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={16} color="var(--accent-primary)" />
            </div>
            <div>
              <h2 style={{ fontSize: '15px', fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>
                {t.ui.ultraCustomizerColon} {meta.name}
              </h2>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                {t.ui.ultraCustomizerDesc}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.ui.closeCustomizer}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '6px',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Live Interactive Preview Box */}
        <CustomizerLivePreview
          custom={custom}
          dockConfig={dockConfig}
          meta={meta}
          effectiveContentColor={effectiveContentColor}
          currentBgType={currentBgType}
          currentIconType={currentIconType}
          currentEffect={currentEffect}
        />

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label={t.ui.customizeOptions}
          style={{
            display: 'flex',
            gap: '4px',
            marginBottom: '14px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            paddingBottom: '8px',
          }}
        >
          {[
            { id: 'background', label: t.ui.bgAndVideo, icon: <Video size={13} /> },
            { id: 'geometry', label: t.ui.sizeAndShape, icon: <Maximize2 size={13} /> },
            { id: 'effects', label: t.ui.weirdStuff, icon: <Flame size={13} /> },
            { id: 'icon', label: t.ui.iconSvg, icon: <Code2 size={13} /> },
            { id: 'color', label: t.ui.contentColor, icon: <Palette size={13} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '11px',
                fontWeight: activeTab === tab.id ? 600 : 500,
                background:
                  activeTab === tab.id ? 'rgba(var(--accent-rgb), 0.12)' : 'rgba(255, 255, 255, 0.03)',
                color: activeTab === tab.id ? 'var(--accent-primary)' : 'var(--text-secondary)',
                border:
                  activeTab === tab.id
                    ? '1px solid rgba(var(--accent-rgb), 0.35)'
                    : '1px solid rgba(255, 255, 255, 0.05)',
                cursor: 'pointer',
                transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content Area */}
        <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px', minHeight: '260px' }}>
          {activeTab === 'background' && (
            <CustomizerBackgroundTab
              buttonId={activeBtnId}
              custom={custom}
              currentBgType={currentBgType}
              handleUpdate={handleUpdate}
            />
          )}

          {activeTab === 'geometry' && (
            <CustomizerGeometryTab
              custom={custom}
              dockConfig={dockConfig}
              handleUpdate={handleUpdate}
            />
          )}

          {activeTab === 'effects' && (
            <CustomizerEffectsTab currentEffect={currentEffect} handleUpdate={handleUpdate} />
          )}

          {activeTab === 'icon' && (
            <CustomizerIconTab
              custom={custom}
              currentIconType={currentIconType}
              copiedOriginalSvg={copiedOriginalSvg}
              handleUpdate={handleUpdate}
              handleCopyOriginalSvg={handleCopyOriginalSvg}
            />
          )}

          {activeTab === 'color' && (
            <CustomizerColorTab
              effectiveContentColor={effectiveContentColor}
              handleUpdate={handleUpdate}
            />
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: '16px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            paddingTop: '14px',
          }}
        >
          <button
            type="button"
            onClick={() => {
              launcherActions.resetDockButtonCustomization(activeBtnId);
            }}
            style={{
              background: 'rgba(var(--danger-rgb), 0.1)',
              border: '1px solid rgba(var(--danger-rgb), 0.25)',
              borderRadius: '8px',
              color: 'var(--danger)',
              fontSize: '12px',
              fontWeight: 600,
              padding: '7px 12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <RotateCcw size={13} />
            <span>{t.ui.factoryResetButton}</span>
          </button>

          <button
            type="button"
            onClick={handleClose}
            style={{
              background: 'var(--accent-primary)',
              color: 'var(--on-accent)',
              border: 'none',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
              padding: '8px 20px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Check size={14} />
            <span>{t.ui.done}</span>
          </button>
        </div>
      </dialog>
    </div>
  );
};
