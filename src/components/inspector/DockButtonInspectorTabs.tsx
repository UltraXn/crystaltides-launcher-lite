import React, { useRef } from 'react';
import { Image as ImageIcon, Upload } from '../icons';
import {
  DEFAULT_DOCK_CONFIG,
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
import { computeDockDimensions, getSegmentLimits } from '../../utils/homeDockUtils';
import { getEffectiveActiveButtons, LAUNCH_WIDTH_RATIO } from '../../utils/collisionSystem';
import { DockBackgroundAdjuster } from '../hud/DockBackgroundAdjuster';
import { CustomColorPicker } from '../common/CustomColorPicker';
import { SliderField } from '../common/SliderField';
import { uiText } from '../../i18n/uiText';

type DockConfig = LauncherState['dockConfig'];

// eslint-disable-next-line react-refresh/only-export-components
export const COLOR_PRESETS = [
  { get label() {
      return uiText().graphite;
    }, value: '#2a2d33' },
  { get label() {
      return uiText().titanium;
    }, value: '#363c46' },
  { get label() {
      return uiText().slate;
    }, value: '#2b3648' },
  { get label() {
      return uiText().mist;
    }, value: '#1f2b4a' },
  { get label() {
      return uiText().amber;
    }, value: '#4a2d17' },
  { get label() {
      return uiText().obsidian;
    }, value: '#08090c' },
];

// eslint-disable-next-line react-refresh/only-export-components
export const EFFECT_OPTIONS: { id: DockButtonEffect; label: string }[] = [
  { id: 'none', get label() {
      return uiText().none;
    } },
  { id: 'rainbow_rgb', get label() {
      return uiText().chromaRgb;
    } },
  { id: 'neon_pulse', get label() {
      return uiText().lightPulse;
    } },
  { id: 'glitch', get label() {
      return uiText().digitalGlitch;
    } },
  { id: 'hologram', get label() {
      return uiText().hologram;
    } },
  { id: 'fire', get label() {
      return uiText().warmFire;
    } },
];

interface TabProps {
  buttonId: DockButtonId;
  customization: DockButtonCustomization;
}

const ResetButton: React.FC<{ onReset: () => void }> = ({ onReset }) => {
  const t = useT();
  return (
    <button type="button" className="ui-btn quiet hud-end" onClick={onReset}>
      {t.ui.factoryResetButton}
    </button>
  );
};

const clearOwnBackground = async (buttonId: DockButtonId) => {
  await clearButtonMedia(buttonId, false);
  launcherActions.setDockButtonCustomization(buttonId, {
    bgType: 'default',
    bgImage: undefined,
    bgVideo: undefined,
    bgColor: undefined,
  });
};

const setOwnColor = (buttonId: DockButtonId, bgColor: string) =>
  launcherActions.setDockButtonCustomization(buttonId, {
    bgType: 'color',
    bgColor,
    bgImage: undefined,
    bgVideo: undefined,
  });

export const ColorSwatches: React.FC<TabProps> = ({ buttonId, customization }) => {
  const t = useT();
  const current = customization.bgType === 'color' ? customization.bgColor : undefined;
  const isOwnColor = Boolean(current) && !COLOR_PRESETS.some((p) => p.value === current);
  const pickerValue =
    current && /^#[0-9a-f]{6}$/i.test(current) ? current : COLOR_PRESETS[0].value;

  return (
    <div className="hud-field">
      <span className="hud-label">{t.ui.bgTint}</span>
      <div className="swatch-row">
        {COLOR_PRESETS.map((preset) => {
          const isSelected = current === preset.value;
          return (
            <button
              key={preset.value}
              type="button"
              className="swatch"
              aria-pressed={isSelected}
              onClick={() =>
                isSelected ? void clearOwnBackground(buttonId) : setOwnColor(buttonId, preset.value)
              }
            >
              <span className="swatch-color" style={{ background: preset.value }} />
              {preset.label}
            </button>
          );
        })}
        <CustomColorPicker
          variant="swatch"
          label={t.ui.other}
          color={pickerValue}
          selected={isOwnColor}
          onChange={(hex) => setOwnColor(buttonId, hex)}
        />
      </div>
    </div>
  );
};

type RunTask = (task: () => Promise<void>, doneText: string) => Promise<void>;

const removeBarImage = async () => {
  await clearDockPanorama();
  launcherActions.clearDockBackground();
  launcherActions.resetDockBackgroundTransform();
};

/** Imagen o vídeo que recorre toda la barra: qué botones la muestran y cómo se encuadra. */
const BarImageSection: React.FC<{
  buttonId: DockButtonId;
  dockConfig: DockConfig;
  runTask: RunTask;
}> = ({ buttonId, dockConfig, runTask }) => {
  const t = useT();
  const isShown = dockConfig.panoramaButtons?.includes(buttonId) ?? true;
  return (
    <div className="hud-field">
      <div className="hud-row">
        <label className="ui-check">
          <input
            type="checkbox"
            className="papyrus-checkbox"
            checked={isShown}
            onChange={() => launcherActions.togglePanoramaButton(buttonId)}
          />
          {t.ui.useSharedPanorama}
        </label>
        <button
          type="button"
          className="ui-link hud-end"
          onClick={() => void runTask(removeBarImage, t.ui.bgRemoved)}
        >
          {t.ui.removeBarBg}
        </button>
      </div>
      <DockBackgroundAdjuster />
    </div>
  );
};

interface BgTabProps extends TabProps {
  dockConfig: DockConfig;
  onUpload: () => void;
  onReset: () => void;
  runTask: RunTask;
}

export const DockButtonInspectorBgTab: React.FC<BgTabProps> = ({
  buttonId,
  customization,
  dockConfig,
  onUpload,
  onReset,
  runTask,
}) => {
  const t = useT();
  const barInputRef = useRef<HTMLInputElement>(null);
  const hasBarImage = Boolean(
    dockConfig.dockBgType === 'video' ? dockConfig.dockBgVideo : dockConfig.dockBgImage,
  );
  const hasOwnMedia = customization.bgType === 'image' || customization.bgType === 'video';
  const videoOpacity = customization.bgVideoOpacity ?? 0.85;

  const handleBarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void runTask(async () => {
      const res = await saveDockPanoramaFile(file);
      launcherActions.setDockBackground(res.isVideo ? 'video' : 'image', res.url);
      if (dockConfig.panoramaButtons && !dockConfig.panoramaButtons.includes(buttonId)) {
        launcherActions.togglePanoramaButton(buttonId);
      }
    }, t.ui.saved);
  };

  return (
    <>
      <ColorSwatches buttonId={buttonId} customization={customization} />

      {customization.bgType === 'video' && (
        <SliderField
          label={t.hudEditor.videoOpacity}
          value={videoOpacity}
          min={0.1}
          max={1}
          step={0.05}
          display={`${Math.round(videoOpacity * 100)} %`}
          onChange={(bgVideoOpacity) =>
            launcherActions.setDockButtonCustomization(buttonId, { bgVideoOpacity })
          }
        />
      )}

      {hasBarImage && (
        <BarImageSection buttonId={buttonId} dockConfig={dockConfig} runTask={runTask} />
      )}

      <div className="hud-actions">
        <button type="button" className="ui-btn" onClick={onUpload}>
          <ImageIcon size={18} />
          {t.ui.uploadBackground}
        </button>
        <button
          type="button"
          className="ui-btn"
          title={t.ui.splitImageHint}
          onClick={() => barInputRef.current?.click()}
        >
          {hasBarImage ? t.ui.changeBg : t.ui.fitWholeImage}
        </button>
        <input
          ref={barInputRef}
          type="file"
          accept="image/*,video/*"
          aria-label={t.ui.fitWholeImage}
          hidden
          onChange={handleBarUpload}
        />
        {hasOwnMedia && (
          <button
            type="button"
            className="ui-btn quiet"
            onClick={() => void clearOwnBackground(buttonId)}
          >
            {t.ui.removeCustomBg}
          </button>
        )}
        <ResetButton onReset={onReset} />
      </div>
    </>
  );
};

/** Al volver a mostrar el icono se recupera el propio, si lo había. */
const visibleIconType = (customization: DockButtonCustomization) => {
  if (customization.customIconUrl) return 'custom_image' as const;
  return customization.customSvg ? ('custom_svg' as const) : ('default' as const);
};

interface IconTabProps extends TabProps {
  showLabels: boolean;
  onUpload: () => void;
  onReset: () => void;
}

export const DockButtonInspectorIconTab: React.FC<IconTabProps> = ({
  buttonId,
  customization,
  showLabels,
  onUpload,
  onReset,
}) => {
  const t = useT();
  const iconScale = customization.iconScale ?? 1;
  const isIconHidden = customization.iconType === 'none';
  const hasOwnIcon = Boolean(customization.customIconUrl ?? customization.customSvg);
  const update = (patch: Partial<DockButtonCustomization>) =>
    launcherActions.setDockButtonCustomization(buttonId, patch);

  const restoreIcon = async () => {
    await clearButtonMedia(buttonId, true);
    update({ iconType: 'default', customIconUrl: undefined, customSvg: undefined });
  };

  return (
    <>
      <div className="hud-sliders">
        <SliderField
          label={t.hudEditor.iconScale}
          value={iconScale}
          min={0.5}
          max={5}
          step={0.05}
          display={`${Math.round(iconScale * 100)} %`}
          onChange={(value) => update({ iconScale: value })}
        />
        <div className="hud-checks">
          <label className="ui-check">
            <input
              type="checkbox"
              className="papyrus-checkbox"
              checked={!isIconHidden}
              onChange={() =>
                update({ iconType: isIconHidden ? visibleIconType(customization) : 'none' })
              }
            />
            {t.ui.showIcon}
          </label>
          <label className="ui-check">
            <input
              type="checkbox"
              className="papyrus-checkbox"
              checked={showLabels && !customization.hideLabel}
              disabled={!showLabels}
              onChange={() => update({ hideLabel: !customization.hideLabel })}
            />
            {t.ui.showLabel}
          </label>
        </div>
      </div>
      <div className="hud-actions">
        <button type="button" className="ui-btn" onClick={onUpload}>
          <Upload size={18} />
          {t.ui.uploadIcon}
        </button>
        {hasOwnIcon && (
          <button type="button" className="ui-btn quiet" onClick={() => void restoreIcon()}>
            {t.ui.originalSvg}
          </button>
        )}
        <ResetButton onReset={onReset} />
      </div>
    </>
  );
};

export const DockButtonInspectorFxTab: React.FC<TabProps & { onReset: () => void }> = ({
  buttonId,
  customization,
  onReset,
}) => (
  <>
    <div className="hud-options">
      {EFFECT_OPTIONS.map((fx) => (
        <button
          key={fx.id}
          type="button"
          className="ui-btn"
          aria-pressed={(customization.specialEffect ?? 'none') === fx.id}
          onClick={() =>
            launcherActions.setDockButtonCustomization(buttonId, { specialEffect: fx.id })
          }
        >
          {fx.label}
        </button>
      ))}
    </div>
    <div className="hud-actions">
      <ResetButton onReset={onReset} />
    </div>
  </>
);

const px = (value: number) => `${value} px`;

const getButtonSize = (dockConfig: DockConfig) =>
  computeDockDimensions({ dockConfig, liveDockDims: null, buttonCount: 1, hasLaunch: false });

/** Ancho con el que la barra, con todos sus botones, aún cabe en la ventana. */
const getFittingWidth = (dockConfig: DockConfig): number => {
  const count = getEffectiveActiveButtons(dockConfig).length;
  return Math.floor((window.innerWidth - 64) / (count - 1 + LAUNCH_WIDTH_RATIO));
};

const BarShape: React.FC<{ dockConfig: DockConfig }> = ({ dockConfig }) => {
  const t = useT();
  const limits = getSegmentLimits(dockConfig.showLabels, dockConfig.scale === 'compact');
  const { effectiveSegmentWidthPx: width, effectiveSegmentHeightPx: height } =
    getButtonSize(dockConfig);
  const update = (patch: Partial<DockConfig>) => launcherActions.setDockConfig(patch);

  return (
    <>
      <p className="hud-label">{t.ui.unifiedShapeHint}</p>
      <div className="hud-sliders">
        <SliderField
          label={t.ui.widthPerButton}
          value={width}
          min={limits.minSegmentW}
          max={Math.min(limits.maxSegmentW, getFittingWidth(dockConfig))}
          display={px(width)}
          onChange={(customSegmentWidth) => update({ customSegmentWidth })}
        />
        <SliderField
          label={t.ui.height}
          value={height}
          min={limits.minDockH}
          max={limits.maxDockH}
          display={px(height)}
          onChange={(customDockHeight) => update({ customDockHeight })}
        />
        <SliderField
          label={t.hudEditor.borderRadius}
          value={dockConfig.borderRadius}
          min={0}
          max={40}
          display={px(dockConfig.borderRadius)}
          onChange={(borderRadius) => update({ borderRadius })}
        />
      </div>
      <div className="hud-actions">
        <button
          type="button"
          className="ui-btn quiet hud-end"
          onClick={() =>
            update({
              borderRadius: DEFAULT_DOCK_CONFIG.borderRadius,
              customSegmentWidth: undefined,
              customDockHeight: undefined,
            })
          }
        >
          {t.ui.resetBarShape}
        </button>
      </div>
    </>
  );
};

/** Los mismos topes que al redimensionar un botón suelto con el ratón. */
const FREE_WIDTH = { min: 50, max: 320 };
const FREE_HEIGHT = { min: 46, max: 200 };

const FreeButtonShape: React.FC<TabProps & { dockConfig: DockConfig }> = ({
  buttonId,
  customization,
  dockConfig,
}) => {
  const t = useT();
  const base = getButtonSize(dockConfig);
  const baseWidth =
    buttonId === 'launch'
      ? Number.parseInt(base.startSegmentWidth, 10)
      : base.effectiveSegmentWidthPx;
  const width = customization.customWidth ?? baseWidth;
  const height = customization.customHeight ?? base.effectiveSegmentHeightPx;
  const radius = customization.borderRadius ?? dockConfig.borderRadius;
  const rotation = customization.rotation ?? 0;
  const update = (patch: Partial<DockButtonCustomization>) =>
    launcherActions.setDockButtonCustomization(buttonId, patch);

  return (
    <>
      <div className="hud-sliders">
        <SliderField
          label={t.ui.width}
          value={width}
          {...FREE_WIDTH}
          display={px(width)}
          onChange={(customWidth) => update({ customWidth })}
        />
        <SliderField
          label={t.ui.height}
          value={height}
          {...FREE_HEIGHT}
          display={px(height)}
          onChange={(customHeight) => update({ customHeight })}
        />
        <SliderField
          label={t.hudEditor.borderRadius}
          value={radius}
          min={0}
          max={40}
          display={px(radius)}
          onChange={(borderRadius) => update({ borderRadius })}
        />
        <SliderField
          label={t.hudEditor.rotation}
          value={rotation}
          min={-30}
          max={30}
          display={`${rotation}°`}
          onChange={(value) => update({ rotation: value })}
        />
      </div>
      <div className="hud-actions">
        <button
          type="button"
          className="ui-btn quiet hud-end"
          onClick={() =>
            update({
              customWidth: undefined,
              customHeight: undefined,
              borderRadius: undefined,
              rotation: undefined,
            })
          }
        >
          {t.ui.resetBarShape}
        </button>
      </div>
    </>
  );
};

export const DockButtonInspectorShapeTab: React.FC<TabProps & { dockConfig: DockConfig }> = (
  props,
) =>
  props.dockConfig.layoutMode === 'dock' ? (
    <BarShape dockConfig={props.dockConfig} />
  ) : (
    <FreeButtonShape {...props} />
  );
