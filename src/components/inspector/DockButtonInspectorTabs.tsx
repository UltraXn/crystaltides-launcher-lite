import React from 'react';
import {
  Upload,
  Columns,
  Check,
  RotateCcw,
  Video,
  EyeOff,
  Sparkles,
  Activity,
  Tv,
  Layers,
  Flame,
  Ban,
  Trash2,
} from '../icons';
import {
  launcherActions,
  useT,
  type DockButtonId,
  type DockButtonEffect,
  type DockButtonCustomization,
  type LauncherState,
} from '../../store/launcherStore';
import {
  saveDockPanoramaFile,
  clearButtonMedia,
  clearDockPanorama,
} from '../../utils/wallpaperStorage';
import { DockBackgroundAdjuster } from '../hud/DockBackgroundAdjuster';
import { uiText } from '../../i18n/uiText';

const BG_WHITE_04 = 'rgba(255, 255, 255, 0.04)';
const BG_WHITE_06 = 'rgba(255, 255, 255, 0.06)';
const BORDER_WHITE_14 = '1px solid rgba(255, 255, 255, 0.14)';
const DANGER_BG = 'rgba(var(--danger-rgb), 0.12)';
const DANGER_BORDER = '1px solid rgba(var(--danger-rgb), 0.3)';
const BUTTON_TRANSITION =
  'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease';

// eslint-disable-next-line react-refresh/only-export-components
export const COLOR_PRESETS = [
  { get label() {
      return uiText().graphite;
    }, value: 'rgba(18, 22, 30, 0.92)' },
  { get label() {
      return uiText().titanium;
    }, value: 'rgba(38, 44, 58, 0.75)' },
  { get label() {
      return uiText().slate;
    }, value: 'rgba(51, 65, 85, 0.65)' },
  { get label() {
      return uiText().mist;
    }, value: 'rgba(26, 32, 42, 0.85)' },
  { get label() {
      return uiText().amber;
    }, value: 'rgba(68, 44, 28, 0.75)' },
  { get label() {
      return uiText().obsidian;
    }, value: 'rgba(8, 10, 15, 0.95)' },
];

// eslint-disable-next-line react-refresh/only-export-components
export const EFFECT_OPTIONS: { id: DockButtonEffect; label: string; icon: React.ReactNode }[] = [
  { id: 'none', get label() {
      return uiText().none;
    }, icon: <Ban size={13} /> },
  { id: 'rainbow_rgb', get label() {
      return uiText().chromaRgb;
    }, icon: <Sparkles size={13} /> },
  { id: 'neon_pulse', get label() {
      return uiText().lightPulse;
    }, icon: <Activity size={13} /> },
  { id: 'glitch', get label() {
      return uiText().digitalGlitch;
    }, icon: <Tv size={13} /> },
  { id: 'hologram', get label() {
      return uiText().hologram;
    }, icon: <Layers size={13} /> },
  { id: 'fire', get label() {
      return uiText().warmFire;
    }, icon: <Flame size={13} /> },
];

// ─────────────────────────────────────────────────────────────
// TAB 1: FONDO & MEDIOS LOCALES (PC UPLOAD)
// ─────────────────────────────────────────────────────────────
interface BgTabProps {
  buttonId: DockButtonId;
  customization: DockButtonCustomization;
  dockConfig: LauncherState['dockConfig'];
  hasDockPanorama: boolean;
  isParticipant: boolean;
  bgFileInputRef: React.RefObject<HTMLInputElement | null>;
  dockBgInputRef: React.RefObject<HTMLInputElement | null>;
  setUploadStatus: React.Dispatch<React.SetStateAction<string | null>>;
}

interface DockPanoramaSectionProps {
  dockConfig: LauncherState['dockConfig'];
  buttonId: DockButtonId;
  hasDockPanorama: boolean;
  isParticipant: boolean;
  dockBgInputRef: React.RefObject<HTMLInputElement | null>;
  setUploadStatus: React.Dispatch<React.SetStateAction<string | null>>;
}

const DockPanoramaActiveControls: React.FC<{
  dockBgInputRef: React.RefObject<HTMLInputElement | null>;
  setUploadStatus: React.Dispatch<React.SetStateAction<string | null>>;
}> = ({ dockBgInputRef, setUploadStatus }) => {
  const t = useT();
  return (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '6px',
      marginTop: '4px',
    }}
  >
    <button
      type="button"
      onClick={() => {
        if (dockBgInputRef.current) {
          dockBgInputRef.current.value = '';
          dockBgInputRef.current.click();
        }
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        padding: '7px 8px',
        borderRadius: '7px',
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        color: 'var(--text-primary)',
        fontSize: '11px',
        fontWeight: 600,
        cursor: 'pointer',
        transition: BUTTON_TRANSITION,
      }}
    >
      <Upload size={12} />
      <span>{t.ui.changeBg}</span>
    </button>
    <button
      type="button"
      onClick={async () => {
        try {
          setUploadStatus(t.ui.removingBg);
          await clearDockPanorama();
          launcherActions.clearDockBackground();
          launcherActions.resetDockBackgroundTransform();
          setUploadStatus(t.ui.bgRemoved);
          setTimeout(() => setUploadStatus(null), 2000);
        } catch (err) {
          console.error('Error clearing dock panorama:', err);
          setUploadStatus(t.ui.removeFailed);
          setTimeout(() => setUploadStatus(null), 3000);
        }
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        padding: '7px 8px',
        borderRadius: '7px',
        background: DANGER_BG,
        border: DANGER_BORDER,
        color: 'var(--danger)',
        fontSize: '11px',
        fontWeight: 600,
        cursor: 'pointer',
        transition: BUTTON_TRANSITION,
      }}
    >
      <Trash2 size={12} />
      <span>{t.ui.removeBarBg}</span>
    </button>
  </div>
);
};

const DockPanoramaSection: React.FC<DockPanoramaSectionProps> = ({
  dockConfig,
  buttonId,
  hasDockPanorama,
  isParticipant,
  dockBgInputRef,
  setUploadStatus,
}) => {
  const t = useT();
  return (
  <div
    style={{
      background: 'rgba(255, 255, 255, 0.035)',
      border: '1px solid rgba(255, 255, 255, 0.09)',
      borderRadius: '10px',
      padding: '10px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
    }}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <Columns size={13} style={{ color: 'var(--text-secondary)' }} />
        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
          {t.ui.sharedScreen}
        </span>
      </div>
      {hasDockPanorama && (
        <span
          style={{
            fontSize: '11px',
            padding: '2px 6px',
            borderRadius: '4px',
            background: 'rgba(255, 255, 255, 0.1)',
            color: 'var(--text-secondary)',
            fontFamily: 'var(--font-fira)',
          }}
        >
          {dockConfig.dockBgType === 'video' ? t.ui.video : t.ui.image}
        </span>
      )}
    </div>

    <p
      style={{
        fontSize: '11px',
        color: 'rgba(255, 255, 255, 0.6)',
        margin: 0,
        lineHeight: 1.35,
      }}
    >
      {t.ui.splitImageHint}
    </p>

    {hasDockPanorama ? (
      <>
        <button
          type="button"
          onClick={() => launcherActions.togglePanoramaButton(buttonId)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '7px 10px',
            borderRadius: '7px',
            background: isParticipant
              ? 'rgba(255, 255, 255, 0.12)'
              : 'rgba(255, 255, 255, 0.03)',
            border: isParticipant
              ? '1px solid rgba(255, 255, 255, 0.3)'
              : '1px solid rgba(255, 255, 255, 0.08)',
            color: isParticipant ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
            transition: BUTTON_TRANSITION,
          }}
        >
          <span>{t.ui.useSharedPanorama}</span>
          {isParticipant ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '11px',
                color: 'var(--success)',
              }}
            >
              <Check size={12} /> {t.ui.active}
            </span>
          ) : (
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{t.ui.inactive}</span>
          )}
        </button>
        <DockBackgroundAdjuster />
        <DockPanoramaActiveControls
          dockBgInputRef={dockBgInputRef}
          setUploadStatus={setUploadStatus}
        />
      </>
    ) : (
      <button
        type="button"
        onClick={() => {
          if (dockBgInputRef.current) {
            dockBgInputRef.current.value = '';
            dockBgInputRef.current.click();
          }
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          padding: '7px 10px',
          borderRadius: '7px',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px dashed rgba(255, 255, 255, 0.2)',
          color: 'var(--text-primary)',
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          transition: BUTTON_TRANSITION,
        }}
      >
        <Upload size={12} />
        <span>{t.ui.fitWholeImage}</span>
      </button>
    )}
  </div>
);
};

interface DockBgColorSectionProps {
  buttonId: DockButtonId;
  customization: DockButtonCustomization;
}

const DockBgColorSection: React.FC<DockBgColorSectionProps> = ({ buttonId, customization }) => {
  const t = useT();

  return (
    <div>
      <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
        {t.ui.bgTint}
      </div>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
        {COLOR_PRESETS.map((p) => {
          const isSelected = customization.bgColor === p.value;
          return (
            <button
              key={p.value}
              type="button"
              onClick={() => {
                launcherActions.setDockButtonCustomization(buttonId, {
                  bgType: 'color',
                  bgColor: p.value,
                  bgImage: undefined,
                  bgVideo: undefined,
                });
              }}
              style={{
                background: p.value,
                border: isSelected ? '2px solid #ffffff' : '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '6px',
                padding: '4px 8px',
                fontSize: '11px',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                boxShadow: isSelected ? '0 0 10px rgba(255, 255, 255, 0.3)' : 'none',
              }}
            >
              {isSelected && <Check size={10} />}
              <span>{p.label}</span>
            </button>
          );
        })}
        <label
          htmlFor={`dock-custom-color-${buttonId}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            background: 'rgba(255, 255, 255, 0.08)',
            padding: '3px 6px',
            borderRadius: '6px',
            cursor: 'pointer',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            fontSize: '11px',
            gap: '4px',
            color: 'var(--text-primary)',
          }}
        >
          <span>{t.ui.other}</span>
          <input
            id={`dock-custom-color-${buttonId}`}
            type="color"
            aria-label={t.hudEditor.customBgColor}
            value={
              /^#[0-9a-f]{6}$/i.test(customization.bgColor ?? '')
                ? customization.bgColor
                : 'var(--surface-raised)'
            }
            style={{
              width: '16px',
              height: '16px',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
            }}
            onChange={(e) => {
              launcherActions.setDockButtonCustomization(buttonId, {
                bgType: 'color',
                bgColor: e.target.value,
              });
            }}
          />
        </label>
      </div>
    </div>
  );
};

interface DockBgVideoOpacitySectionProps {
  buttonId: DockButtonId;
  bgVideoOpacity?: number;
}

const DockBgVideoOpacitySection: React.FC<DockBgVideoOpacitySectionProps> = ({
  buttonId,
  bgVideoOpacity,
}) => {
  const t = useT();

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '11px',
          color: 'var(--text-secondary)',
          marginBottom: '4px',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Video size={11} /> {t.ui.videoOpacityColon}
        </span>
        <span>{Math.round((bgVideoOpacity ?? 0.85) * 100)}%</span>
      </div>
      <input
        type="range"
        aria-label={t.hudEditor.videoOpacity}
        min="0.1"
        max="1"
        step="0.05"
        value={bgVideoOpacity ?? 0.85}
        onChange={(e) => {
          launcherActions.setDockButtonCustomization(buttonId, {
            bgVideoOpacity: Number.parseFloat(e.target.value),
          });
        }}
        style={{ width: '100%', accentColor: '#cbd5e1' }}
      />
    </div>
  );
};

interface DockResetBgButtonProps {
  buttonId: DockButtonId;
  visible: boolean;
}

const DockResetBgButton: React.FC<DockResetBgButtonProps> = ({ buttonId, visible }) => {
  const t = useT();
  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await clearButtonMedia(buttonId, false);
        launcherActions.setDockButtonCustomization(buttonId, {
          bgType: 'default',
          bgImage: undefined,
          bgVideo: undefined,
          bgColor: undefined,
        });
      }}
      style={{
        background: DANGER_BG,
        border: DANGER_BORDER,
        color: 'var(--danger)',
        borderRadius: '8px',
        padding: '6px',
        fontSize: '11px',
        fontWeight: 600,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        flexShrink: 0,
        width: '100%',
        transition: BUTTON_TRANSITION,
      }}
    >
      <RotateCcw size={12} />
      <span>{t.ui.removeCustomBg}</span>
    </button>
  );
};

export const DockButtonInspectorBgTab: React.FC<BgTabProps> = ({
  buttonId,
  customization,
  dockConfig,
  hasDockPanorama,
  isParticipant,
  bgFileInputRef,
  dockBgInputRef,
  setUploadStatus,
}) => {
  const t = useT();
  const handleDockBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      setUploadStatus(t.ui.loadingBarBg);
      const res = await saveDockPanoramaFile(file);
      launcherActions.setDockBackground(res.isVideo ? 'video' : 'image', res.url);
      if (dockConfig.panoramaButtons && !dockConfig.panoramaButtons.includes(buttonId)) {
        launcherActions.togglePanoramaButton(buttonId);
      }
      setUploadStatus(t.ui.barBgActive);
      setTimeout(() => setUploadStatus(null), 2000);
    } catch (err) {
      console.error('Error saving dock panorama:', err);
      setUploadStatus(t.ui.loadFailed);
      setTimeout(() => setUploadStatus(null), 3000);
    }
  };

  const hasCustomBg = Boolean(
    customization.bgImage ?? customization.bgVideo ?? customization.bgColor,
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingBottom: '8px' }}>
      <input
        ref={dockBgInputRef}
        type="file"
        accept="image/*,video/*"
        style={{ display: 'none' }}
        onChange={handleDockBgUpload}
      />

      <button
        type="button"
        onClick={() => bgFileInputRef.current?.click()}
        style={{
          background: BG_WHITE_06,
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: '10px',
          padding: '10px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          color: 'var(--text-primary)',
          fontWeight: 600,
          fontSize: '12px',
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.4)',
          transition: BUTTON_TRANSITION,
        }}
      >
        <Upload size={14} style={{ color: 'var(--text-secondary)' }} />
        <span>{t.ui.uploadButtonBgOnly}</span>
      </button>

      <DockPanoramaSection
        dockConfig={dockConfig}
        buttonId={buttonId}
        hasDockPanorama={hasDockPanorama}
        isParticipant={isParticipant}
        dockBgInputRef={dockBgInputRef}
        setUploadStatus={setUploadStatus}
      />

      <DockBgColorSection buttonId={buttonId} customization={customization} />

      {customization.bgType === 'video' && (
        <DockBgVideoOpacitySection
          buttonId={buttonId}
          bgVideoOpacity={customization.bgVideoOpacity}
        />
      )}

      <DockResetBgButton buttonId={buttonId} visible={hasCustomBg} />
    </div>
  );
};


// ─────────────────────────────────────────────────────────────
// TAB 2: ICONO & SVG
// ─────────────────────────────────────────────────────────────
interface IconTabProps {
  buttonId: DockButtonId;
  customization: DockButtonCustomization;
  iconFileInputRef: React.RefObject<HTMLInputElement | null>;
}

export const DockButtonInspectorIconTab: React.FC<IconTabProps> = ({
  buttonId,
  customization,
  iconFileInputRef,
}) => {
  const t = useT();
  return (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
    <button
      type="button"
      onClick={() => iconFileInputRef.current?.click()}
      style={{
        background: 'rgba(255, 255, 255, 0.06)',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        borderRadius: '10px',
        padding: '8px 12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        color: 'var(--text-primary)',
        fontWeight: 600,
        fontSize: '11px',
        cursor: 'pointer',
      }}
    >
      <Upload size={14} style={{ color: 'var(--text-secondary)' }} />
      <span>{t.ui.uploadOwnIcon}</span>
    </button>

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
      <button
        type="button"
        onClick={() => {
          launcherActions.setDockButtonCustomization(buttonId, {
            iconType: customization.iconType === 'none' ? 'default' : 'none',
          });
        }}
        style={{
          background:
            customization.iconType === 'none'
              ? 'rgba(var(--warning-rgb), 0.15)'
              : 'rgba(255, 255, 255, 0.05)',
          border:
            customization.iconType === 'none'
              ? '1px solid rgba(var(--warning-rgb), 0.4)'
              : '1px solid rgba(255, 255, 255, 0.1)',
          color: customization.iconType === 'none' ? 'var(--warning)' : 'var(--text-secondary)',
          borderRadius: '8px',
          padding: '6px',
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
        }}
      >
        <EyeOff size={13} />
        <span>{customization.iconType === 'none' ? t.ui.iconHidden : t.ui.hideIcon}</span>
      </button>

      <button
        type="button"
        onClick={async () => {
          await clearButtonMedia(buttonId, true);
          launcherActions.setDockButtonCustomization(buttonId, {
            iconType: 'default',
            customIconUrl: undefined,
            customSvg: undefined,
          });
        }}
        style={{
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          color: 'var(--text-secondary)',
          borderRadius: '8px',
          padding: '6px',
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
        }}
      >
        <RotateCcw size={12} />
        <span>{t.ui.originalSvg}</span>
      </button>
    </div>

    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '11px',
          color: 'var(--text-secondary)',
          marginBottom: '4px',
        }}
      >
        <span>{t.ui.iconScaleColon}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>{(customization.iconScale ?? 1).toFixed(2)}x</span>
          {customization.iconScale !== undefined && customization.iconScale !== 1 && (
            <button
              type="button"
              onClick={() => {
                launcherActions.setDockButtonCustomization(buttonId, { iconScale: 1.0 });
              }}
              title={t.ui.resetTo1x}
              aria-label={t.ui.resetScaleTo1x}
              style={{
                background: 'rgba(var(--accent-rgb), 0.12)',
                border: '1px solid rgba(var(--accent-rgb), 0.3)',
                color: 'var(--accent-text)',
                borderRadius: '4px',
                padding: '1px 5px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
              }}
            >
              <RotateCcw size={10} />
              <span>1.0x</span>
            </button>
          )}
        </div>
      </div>
      <input
        type="range"
        aria-label={t.hudEditor.iconScale}
        min="0.5"
        max="5.0"
        step="0.05"
        value={customization.iconScale ?? 1}
        onChange={(e) => {
          launcherActions.setDockButtonCustomization(buttonId, {
            iconScale: Number.parseFloat(e.target.value),
          });
        }}
        style={{ width: '100%', accentColor: '#cbd5e1' }}
      />
      {customization.iconScale !== undefined && customization.iconScale !== 1 && (
        <button
          type="button"
          onClick={() => {
            launcherActions.setDockButtonCustomization(buttonId, { iconScale: 1.0 });
          }}
          style={{
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: 'var(--text-secondary)',
            borderRadius: '8px',
            padding: '6px 10px',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            marginTop: '8px',
            width: '100%',
            transition: BUTTON_TRANSITION,
          }}
        >
          <RotateCcw size={12} />
          <span>{t.hudEditor.resetScale ?? t.ui.resetIconSize1x}</span>
        </button>
      )}
    </div>
  </div>
  );
};

// ─────────────────────────────────────────────────────────────
// TAB 3: EFECTOS VISUALES FX
// ─────────────────────────────────────────────────────────────
interface FxTabProps {
  buttonId: DockButtonId;
  customization: DockButtonCustomization;
}

export const DockButtonInspectorFxTab: React.FC<FxTabProps> = ({ buttonId, customization }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
    {EFFECT_OPTIONS.map((fx) => {
      const isSelected = (customization.specialEffect ?? 'none') === fx.id;
      return (
        <button
          key={fx.id}
          type="button"
          onClick={() => {
            launcherActions.setDockButtonCustomization(buttonId, {
              specialEffect: fx.id,
            });
          }}
          style={{
            background: isSelected ? 'rgba(255, 255, 255, 0.12)' : BG_WHITE_04,
            border: isSelected
              ? '1px solid rgba(255, 255, 255, 0.3)'
              : '1px solid rgba(255, 255, 255, 0.08)',
            color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
            borderRadius: '8px',
            padding: '7px 8px',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            justifyContent: 'flex-start',
            transition: BUTTON_TRANSITION,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center' }}>{fx.icon}</span>
          <span>{fx.label}</span>
        </button>
      );
    })}
  </div>
);

// ─────────────────────────────────────────────────────────────
// TAB 4: FORMA, ROTACIÓN Y RESTABLECER TAMAÑO
// ─────────────────────────────────────────────────────────────
interface ShapeTabProps {
  buttonId: DockButtonId;
  dockConfig: LauncherState['dockConfig'];
  customization: DockButtonCustomization;
}

const resolveDefaultSegmentW = (isNoLabels: boolean, isCompact: boolean): number => {
  if (isNoLabels) return 56;
  if (isCompact) return 96;
  return 136;
};

const resolveDefaultDockH = (isNoLabels: boolean, isCompact: boolean): number => {
  if (isNoLabels) return 56;
  if (isCompact) return 74;
  return 108;
};

const UnifiedDockBanner: React.FC = () => {
  const t = useT();
  return (
  <div
    style={{
      background: 'rgba(var(--accent-rgb), 0.08)',
      border: '1px solid rgba(var(--accent-rgb), 0.25)',
      borderRadius: '8px',
      padding: '8px 10px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
    }}
  >
    <Columns size={14} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent-text)' }}>
        {t.ui.unifiedShape}
      </span>
      <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.7)', lineHeight: 1.3 }}>
        {t.ui.unifiedShapeHint}
      </span>
    </div>
  </div>
);
};

interface UnifiedDockDimensionsProps {
  totalBarW: number;
  currentDockH: number;
  currentSegmentW: number;
  hasCustomBarSize: boolean;
}

const UnifiedDockDimensions: React.FC<UnifiedDockDimensionsProps> = ({
  totalBarW,
  currentDockH,
  currentSegmentW,
  hasCustomBarSize,
}) => {
  const t = useT();
  return (
  <>
    <div
      style={{
        background: BG_WHITE_04,
        borderRadius: '8px',
        padding: '6px 10px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.ui.barSizeColon}</span>
      <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '11px' }}>
        {totalBarW}{t.ui.pxTimes} {currentDockH}px{' '}
        <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 500 }}>
          ({currentSegmentW}{t.ui.pxPerButton}
        </span>
      </span>
    </div>

    {hasCustomBarSize && (
      <button
        type="button"
        onClick={() => {
          launcherActions.setDockConfig({
            customSegmentWidth: undefined,
            customDockHeight: undefined,
          });
        }}
        style={{
          background: BG_WHITE_06,
          border: BORDER_WHITE_14,
          color: 'var(--text-primary)',
          borderRadius: '8px',
          padding: '6px',
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
        }}
      >
        <RotateCcw size={12} />
        <span>{t.ui.resetBarSize}</span>
      </button>
    )}
  </>
);
};

interface DockLabelToggleSectionProps {
  buttonId: DockButtonId;
  hideLabel?: boolean;
  showLabels?: boolean;
}

const DockLabelToggleSection: React.FC<DockLabelToggleSectionProps> = ({
  buttonId,
  hideLabel,
  showLabels = true,
}) => {
  const t = useT();
  const isHidden = hideLabel || !showLabels;

  return (
    <div
      style={{
        background: BG_WHITE_04,
        borderRadius: '8px',
        padding: '8px 10px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
          {t.ui.textLabel}
        </span>
        <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
          {isHidden
            ? t.ui.hiddenCompact
            : t.ui.visibleProtected}
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          launcherActions.setDockButtonCustomization(buttonId, {
            hideLabel: !hideLabel,
          });
        }}
        style={{
          background: hideLabel ? BG_WHITE_06 : 'rgba(var(--accent-rgb), 0.15)',
          border: hideLabel ? BORDER_WHITE_14 : '1px solid rgba(var(--accent-rgb), 0.35)',
          color: hideLabel ? 'var(--text-secondary)' : 'var(--accent-primary)',
          borderRadius: '6px',
          padding: '4px 8px',
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {hideLabel ? t.ui.show : t.ui.hide}
      </button>
    </div>
  );
};

const UnifiedDockRotationLocked: React.FC = () => {
  const t = useT();
  return (
  <div
    style={{
      background: 'rgba(255, 255, 255, 0.02)',
      border: '1px dashed rgba(255, 255, 255, 0.1)',
      borderRadius: '8px',
      padding: '7px 10px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.ui.rotationColon}</span>
      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
        {t.ui.rotationFixed}
      </span>
    </div>
    <span
      style={{
        fontSize: '11px',
        padding: '2px 6px',
        borderRadius: '4px',
        background: BG_WHITE_06,
        color: 'var(--text-secondary)',
        fontWeight: 600,
      }}
    >
      {t.ui.rotationLocked}
    </span>
  </div>
);
};

interface UnifiedDockResetShapeButtonProps {
  visible: boolean;
}

const UnifiedDockResetShapeButton: React.FC<UnifiedDockResetShapeButtonProps> = ({ visible }) => {
  const t = useT();
  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => {
        launcherActions.setDockConfig({
          borderRadius: 14,
          customSegmentWidth: undefined,
          customDockHeight: undefined,
        });
      }}
      style={{
        background: 'rgba(var(--danger-rgb), 0.08)',
        border: '1px solid rgba(var(--danger-rgb), 0.2)',
        color: 'var(--danger)',
        borderRadius: '8px',
        padding: '6px',
        fontSize: '11px',
        fontWeight: 600,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
      }}
    >
      <RotateCcw size={12} />
      <span>{t.ui.resetBarShape}</span>
    </button>
  );
};

const UnifiedDockShapeTab: React.FC<ShapeTabProps> = ({
  dockConfig,
  customization,
  buttonId,
}) => {
  const t = useT();
  const isCompact = dockConfig.scale === 'compact';
  const isNoLabels = !dockConfig.showLabels;
  const defaultSegmentW = resolveDefaultSegmentW(isNoLabels, isCompact);
  const defaultDockH = resolveDefaultDockH(isNoLabels, isCompact);
  const currentSegmentW = dockConfig.customSegmentWidth ?? defaultSegmentW;
  const currentDockH = dockConfig.customDockHeight ?? defaultDockH;
  const buttonCount =
    dockConfig.buttonOrder && dockConfig.buttonOrder.length > 0
      ? dockConfig.buttonOrder.length
      : 5;
  const totalBarW = currentSegmentW * buttonCount;
  const hasCustomBarSize = Boolean(
    dockConfig.customSegmentWidth !== undefined || dockConfig.customDockHeight !== undefined,
  );
  const currentRadius = dockConfig.borderRadius ?? 14;
  const hasCustomRadius = dockConfig.borderRadius !== undefined && dockConfig.borderRadius !== 14;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <UnifiedDockBanner />
      <UnifiedDockDimensions
        totalBarW={totalBarW}
        currentDockH={currentDockH}
        currentSegmentW={currentSegmentW}
        hasCustomBarSize={hasCustomBarSize}
      />
      <DockLabelToggleSection
        buttonId={buttonId}
        hideLabel={customization.hideLabel}
        showLabels={dockConfig.showLabels}
      />
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: 'var(--text-secondary)',
            marginBottom: '4px',
          }}
        >
          <span>{t.ui.barRadiusColon}</span>
          <span>{currentRadius}px</span>
        </div>
        <input
          type="range"
          aria-label={t.hudEditor.borderRadius}
          min="0"
          max="40"
          value={currentRadius}
          onChange={(e) => {
            launcherActions.setDockConfig({
              borderRadius: Number.parseInt(e.target.value, 10),
            });
          }}
          style={{ width: '100%', accentColor: '#cbd5e1' }}
        />
      </div>
      <UnifiedDockRotationLocked />
      <UnifiedDockResetShapeButton visible={hasCustomBarSize || hasCustomRadius} />
    </div>
  );
};

const IndividualButtonShapeTab: React.FC<ShapeTabProps> = ({
  dockConfig,
  customization,
  buttonId,
}) => {
  const t = useT();
  // MODO BOTONES LIBRES (comportamiento individual por botón)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div
        style={{
          background: 'rgba(255, 255, 255, 0.04)',
          borderRadius: '8px',
          padding: '6px 10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.ui.currentSizeColon}</span>
        <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '11px' }}>
          {customization.customWidth ? `${customization.customWidth}px` : 'Auto'} ×{' '}
          {customization.customHeight ? `${customization.customHeight}px` : 'Auto'}
        </span>
      </div>

      <DockLabelToggleSection
        buttonId={buttonId}
        hideLabel={customization.hideLabel}
        showLabels={dockConfig.showLabels}
      />

      {(customization.customWidth || customization.customHeight) && (
        <button
          type="button"
          onClick={() => {
            launcherActions.setDockButtonCustomization(buttonId, {
              customWidth: undefined,
              customHeight: undefined,
            });
          }}
          style={{
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            color: 'var(--text-primary)',
            borderRadius: '8px',
            padding: '6px',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
          }}
        >
          <RotateCcw size={12} />
          <span>{t.ui.resetOriginalSize}</span>
        </button>
      )}

      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: 'var(--text-secondary)',
            marginBottom: '4px',
          }}
        >
          <span>{t.ui.radiusColon}</span>
          <span>
            {customization.borderRadius !== undefined ? `${customization.borderRadius}px` : 'Auto'}
          </span>
        </div>
        <input
          type="range"
          aria-label={t.hudEditor.borderRadius}
          min="0"
          max="40"
          value={customization.borderRadius ?? 14}
          onChange={(e) => {
            launcherActions.setDockButtonCustomization(buttonId, {
              borderRadius: Number.parseInt(e.target.value, 10),
            });
          }}
          style={{ width: '100%', accentColor: '#cbd5e1' }}
        />
      </div>

      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: 'var(--text-secondary)',
            marginBottom: '4px',
          }}
        >
          <span>{t.ui.rotationColon}</span>
          <span>{customization.rotation ?? 0}°</span>
        </div>
        <input
          type="range"
          aria-label={t.hudEditor.rotation}
          min="-30"
          max="30"
          value={customization.rotation ?? 0}
          onChange={(e) => {
            launcherActions.setDockButtonCustomization(buttonId, {
              rotation: Number.parseInt(e.target.value, 10),
            });
          }}
          style={{ width: '100%', accentColor: '#cbd5e1' }}
        />
      </div>
    </div>
  );
};

export const DockButtonInspectorShapeTab: React.FC<ShapeTabProps> = (props) => {
  if (props.dockConfig.layoutMode === 'dock') {
    return <UnifiedDockShapeTab {...props} />;
  }
  return <IndividualButtonShapeTab {...props} />;
};

