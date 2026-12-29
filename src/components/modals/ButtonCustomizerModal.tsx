import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Upload, X } from '../icons';
import {
  useLauncherStore,
  launcherActions,
  ORIGINAL_BUTTON_SVGS,
  useT,
  type BuiltinDockButtonId,
  type DockButtonCustomization,
  type DockButtonEffect,
  type DockButtonId,
  type DockConfig,
  type LauncherState,
} from '../../store/launcherStore';
import { useModuleStore } from '../../modules';
import { DockButtonContent } from '../HomeDock';
import {
  resetButtonCustomization,
  saveUploadedButtonMedia,
  saveUploadedIcon,
  useMediaStatus,
} from '../inspector/buttonMedia';
import {
  ColorSwatches,
  COLOR_PRESETS,
  DockButtonInspectorShapeTab,
  EFFECT_OPTIONS,
} from '../inspector/DockButtonInspectorTabs';
import { ChoiceGroup } from '../common/ChoiceGroup';
import { LoopVideo } from '../common/LoopVideo';
import { CustomColorPicker } from '../common/CustomColorPicker';
import { SliderField } from '../common/SliderField';
import { WallpaperMedia } from '../common/WallpaperMedia';
import {
  computeDockDimensions,
  getEffectClassName,
  isDockButtonLabelVisible,
  resolveButtonBg,
  resolveButtonColor,
  resolveButtonDisplayName,
  resolveDockBackground,
  resolveDockBorder,
  resolveFreeButtonBorder,
  resolveOwnButtonColor,
  resolveStartButtonColors,
} from '../../utils/homeDockUtils';

interface ButtonCustomizerModalProps {
  buttonId?: DockButtonId;
  isOpen?: boolean;
  onClose?: () => void;
}

type CustomizerTab = 'bg' | 'icon' | 'fx' | 'shape';
type UpdateButton = (patch: Partial<DockButtonCustomization>) => void;

interface TabProps {
  buttonId: DockButtonId;
  customization: DockButtonCustomization;
  update: UpdateButton;
}

const percent = (value: number) => `${Math.round(value * 100)} %`;

/** El botón tal y como se ve en la barra, sobre el fondo de pantalla en uso. */
const CustomizerPreview: React.FC<{
  buttonId: DockButtonId;
  customization: DockButtonCustomization;
  dockConfig: DockConfig;
  accentColor: string;
}> = ({ buttonId, customization, dockConfig, accentColor }) => {
  const t = useT();
  const modules = useModuleStore((s) => s.modules);
  const isLaunch = buttonId === 'launch';
  const isFree = dockConfig.layoutMode !== 'dock';
  const size = computeDockDimensions({
    dockConfig,
    liveDockDims: null,
    buttonCount: 1,
    hasLaunch: false,
  });
  const { startInk, startSubtleBg, startHoverBg } = resolveStartButtonColors(
    dockConfig,
    accentColor,
  );
  const segmentWidth = isLaunch ? size.startSegmentWidth : size.segmentWidth;
  const ownColor = resolveOwnButtonColor(buttonId, dockConfig, modules);
  const barStyle: React.CSSProperties = {
    background: resolveDockBackground(dockConfig.bgOpacity),
    border: resolveDockBorder(dockConfig.dockBorderColorMode),
    borderRadius: dockConfig.borderRadius,
    padding: 6,
  };
  const freeStyle: React.CSSProperties = {
    width: customization.customWidth ?? segmentWidth,
    height: customization.customHeight ?? size.segmentHeight,
    borderRadius: customization.borderRadius ?? dockConfig.borderRadius,
    border: resolveFreeButtonBorder(
      { isEditing: false, isSelected: false, isColliding: false },
      customization,
      ownColor,
      dockConfig.dockBorderColorMode,
    ),
    rotate: `${customization.rotation ?? 0}deg`,
  };

  return (
    <div className="customizer-preview" aria-label={t.ui.livePreview}>
      <WallpaperMedia />
      <div className="customizer-bar" style={isFree ? undefined : barStyle}>
        <div
          className={`dock-segment ${isLaunch ? 'start-game' : ''} ${getEffectClassName(
            customization.specialEffect,
          )}`}
          style={{
            width: segmentWidth,
            height: size.segmentHeight,
            scale: String(customization.scale ?? 1),
            position: 'relative',
            overflow: 'hidden',
            background: resolveButtonBg({
              btnCustom: customization,
              isLaunch,
              isRunning: false,
              isLaunching: false,
              startHoverBg,
              startSubtleBg,
              customBtnColor: ownColor,
              fallbackBg: isFree ? resolveDockBackground(dockConfig.bgOpacity) : 'transparent',
            }),
            color: resolveButtonColor(customization, isLaunch, startInk, ownColor),
            ...(isFree && freeStyle),
          }}
        >
          {customization.bgType === 'video' && customization.bgVideo && (
            <LoopVideo
              src={customization.bgVideo}
              className="dock-button-video-bg"
              style={{ opacity: customization.bgVideoOpacity ?? 0.85 }}
            />
          )}
          <div className="customizer-content">
            <DockButtonContent
              btnId={buttonId}
              dockConfig={dockConfig}
              startColor={startInk}
              iconSize={size.iconSize}
              labelFontSize={size.labelFontSize}
              isButtonLabelVisible={(btnId) =>
                isDockButtonLabelVisible({
                  btnId,
                  showLabels: dockConfig.showLabels,
                  layoutMode: dockConfig.layoutMode,
                  effectiveSegmentHeightPx: size.effectiveSegmentHeightPx,
                  effectiveSegmentWidthPx: size.effectiveSegmentWidthPx,
                  btnCustom: customization,
                  isResizingThis: false,
                  iconScale: dockConfig.iconScale,
                  iconSize: size.iconSize,
                  isCompact: size.isCompact,
                })
              }
              activeModuleButtons={modules.flatMap((module) =>
                module.slots.dockButton ? [{ module, slot: module.slots.dockButton }] : [],
              )}
              isRunning={false}
              isLaunching={false}
              launchProgress={0}
              isLaunchHovered={false}
              t={t}
              customColor={customization.contentColor ?? ownColor}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

interface MediaFieldProps {
  uploadLabel: string;
  linkLabel: string;
  accept: string;
  url: string | undefined;
  onLink: (url: string) => void;
  onFile: (file: File) => Promise<void>;
}

/** Un archivo del equipo o un enlace directo. */
const MediaField: React.FC<MediaFieldProps> = ({
  uploadLabel,
  linkLabel,
  accept,
  url = '',
  onLink,
  onFile,
}) => {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const { status, run } = useMediaStatus();

  return (
    <>
      <div className="hud-row">
        <button type="button" className="ui-btn" onClick={() => inputRef.current?.click()}>
          <Upload size={18} />
          {uploadLabel}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          aria-label={uploadLabel}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void run(() => onFile(file), t.ui.saved);
          }}
        />
        <output className={status?.isError ? 'is-error' : 'is-success'}>{status?.text}</output>
      </div>
      <label className="ui-field">
        {linkLabel}
        <input
          type="text"
          className="ui-input"
          value={url.startsWith('blob:') ? '' : url}
          placeholder="https://"
          onChange={(e) => onLink(e.target.value.trim())}
        />
      </label>
    </>
  );
};

const BackgroundTab: React.FC<TabProps> = ({ buttonId, customization, update }) => {
  const t = useT();
  const bgType = customization.bgType ?? 'default';
  const videoOpacity = customization.bgVideoOpacity ?? 0.85;

  return (
    <>
      <ChoiceGroup
        label={t.ui.bgType}
        value={bgType}
        options={[
          { value: 'default', label: t.ui.bgFromBar },
          { value: 'color', label: t.ui.solidColor },
          { value: 'image', label: t.ui.image },
          { value: 'video', label: t.ui.video },
        ]}
        onChange={(next) =>
          update(
            next === 'color'
              ? { bgType: next, bgColor: customization.bgColor ?? COLOR_PRESETS[0].value }
              : { bgType: next },
          )
        }
      />
      {bgType === 'color' && <ColorSwatches buttonId={buttonId} customization={customization} />}
      {bgType === 'image' && (
        <MediaField
          key="image"
          uploadLabel={t.ui.uploadImage}
          linkLabel={t.ui.bgImageUrl}
          accept="image/*"
          url={customization.bgImage}
          onLink={(bgImage) => update({ bgImage })}
          onFile={(file) => saveUploadedButtonMedia(buttonId, file)}
        />
      )}
      {bgType === 'video' && (
        <>
          <MediaField
            key="video"
            uploadLabel={t.ui.uploadVideo}
            linkLabel={t.ui.bgVideoUrl}
            accept="video/*"
            url={customization.bgVideo}
            onLink={(bgVideo) => update({ bgVideo })}
            onFile={(file) => saveUploadedButtonMedia(buttonId, file)}
          />
          <SliderField
            label={t.hudEditor.videoOpacity}
            value={videoOpacity}
            min={0.1}
            max={1}
            step={0.05}
            display={percent(videoOpacity)}
            onChange={(bgVideoOpacity) => update({ bgVideoOpacity })}
          />
        </>
      )}
    </>
  );
};

const SvgField: React.FC<TabProps> = ({ buttonId, customization, update }) => {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const originalSvg = ORIGINAL_BUTTON_SVGS[buttonId as BuiltinDockButtonId];

  const copyOriginal = () => {
    navigator.clipboard.writeText(originalSvg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <label className="ui-field">
        {t.ui.customSvgCode}
        <textarea
          rows={4}
          className="ui-input mono"
          value={customization.customSvg ?? ''}
          placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">…</svg>'
          onChange={(e) => update({ customSvg: e.target.value })}
        />
      </label>
      {originalSvg && (
        <button type="button" className="ui-btn" onClick={copyOriginal}>
          {copied ? <Check size={18} /> : <Copy size={18} />}
          {copied ? t.ui.svgCopied : t.ui.copyOriginalSvg}
        </button>
      )}
    </>
  );
};

const IconTab: React.FC<TabProps & { contentColor: string }> = ({ contentColor, ...props }) => {
  const t = useT();
  const { buttonId, customization, update } = props;
  const iconType = customization.iconType ?? 'default';
  const iconScale = customization.iconScale ?? 1;

  return (
    <>
      <ChoiceGroup
        label={t.ui.icon}
        value={iconType}
        options={[
          { value: 'default', label: t.ui.originalIcon },
          { value: 'custom_image', label: t.ui.image },
          { value: 'custom_svg', label: t.ui.ownSvg },
          { value: 'none', label: t.ui.withoutIcon },
        ]}
        onChange={(next) => update({ iconType: next })}
      />
      {iconType === 'custom_image' && (
        <MediaField
          uploadLabel={t.ui.uploadIcon}
          linkLabel={t.ui.customIconUrl}
          accept="image/*"
          url={customization.customIconUrl}
          onLink={(customIconUrl) => update({ customIconUrl })}
          onFile={(file) => saveUploadedIcon(buttonId, file)}
        />
      )}
      {iconType === 'custom_svg' && <SvgField {...props} />}
      {iconType !== 'none' && (
        <SliderField
          label={t.hudEditor.iconScale}
          value={iconScale}
          min={0.5}
          max={5}
          step={0.05}
          display={percent(iconScale)}
          onChange={(value) => update({ iconScale: value })}
        />
      )}
      <div className="hud-row">
        <CustomColorPicker
          color={contentColor}
          label={t.ui.textIconColor}
          selected={Boolean(customization.contentColor)}
          onChange={(value) => update({ contentColor: value })}
        />
        {customization.contentColor && (
          <button
            type="button"
            className="ui-link"
            onClick={() => update({ contentColor: undefined })}
          >
            {t.settings.resetGui}
          </button>
        )}
      </div>
    </>
  );
};

const EffectsTab: React.FC<Omit<TabProps, 'buttonId'>> = ({ customization, update }) => {
  const t = useT();
  const hints: Record<DockButtonEffect, string> = {
    none: t.ui.fxNoneDesc,
    rainbow_rgb: t.ui.fxRgbDesc,
    neon_pulse: t.ui.fxPulseDesc,
    glitch: t.ui.fxGlitchDesc,
    hologram: t.ui.fxHoloDesc,
    fire: t.ui.fxFireDesc,
  };

  return (
    <div className="choice-cards">
      {EFFECT_OPTIONS.map((fx) => (
        <button
          key={fx.id}
          type="button"
          className="choice-card"
          aria-pressed={(customization.specialEffect ?? 'none') === fx.id}
          onClick={() => update({ specialEffect: fx.id })}
        >
          <strong>{fx.label}</strong>
          <span>{hints[fx.id]}</span>
        </button>
      ))}
    </div>
  );
};

const CustomizerPanel: React.FC<
  TabProps & { dockConfig: DockConfig; accentColor: string }
> = ({ dockConfig, accentColor, ...props }) => {
  const t = useT();
  const [tab, setTab] = useState<CustomizerTab>('bg');
  const modules = useModuleStore((s) => s.modules);
  const { buttonId, customization, update } = props;
  const scale = customization.scale ?? 1;
  const inkColor =
    buttonId === 'launch'
      ? resolveStartButtonColors(dockConfig, accentColor).startInk
      : (resolveOwnButtonColor(buttonId, dockConfig, modules) ?? '#a3a9b8');

  const tabs: Array<{ id: CustomizerTab; label: string }> = [
    { id: 'bg', label: t.ui.background },
    { id: 'icon', label: t.ui.icon },
    { id: 'fx', label: t.ui.effects },
    { id: 'shape', label: t.ui.shape },
  ];

  return (
    <div className="customizer-panel">
      <div className="ui-tabs" role="tablist" aria-label={t.ui.customizeOptions}>
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'bg' && <BackgroundTab {...props} />}
      {tab === 'icon' && (
        <IconTab {...props} contentColor={customization.contentColor ?? inkColor} />
      )}
      {tab === 'fx' && <EffectsTab {...props} />}
      {tab === 'shape' && (
        <>
          <SliderField
            label={t.ui.buttonScale}
            value={scale}
            min={0.5}
            max={1.6}
            step={0.05}
            display={percent(scale)}
            onChange={(value) => update({ scale: value })}
          />
          <DockButtonInspectorShapeTab
            buttonId={buttonId}
            customization={customization}
            dockConfig={dockConfig}
          />
        </>
      )}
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
  const modules = useModuleStore((s) => s.modules);

  const buttonId = propButtonId ?? storeButtonId;
  const isModalOpen = propIsOpen ?? storeButtonId !== null;

  const handleClose = useCallback(() => {
    if (propOnClose) {
      propOnClose();
    } else {
      launcherActions.closeButtonCustomizer();
    }
  }, [propOnClose]);

  useEffect(() => {
    if (!isModalOpen || !buttonId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, buttonId, handleClose]);

  if (!isModalOpen || !buttonId) return null;

  const customization = dockConfig.buttonCustomizations?.[buttonId] ?? {};
  const shared = { buttonId, customization, dockConfig, accentColor };

  return (
    <div className="papyrus-modal-overlay">
      <button
        type="button"
        aria-label={t.ui.closeModal}
        tabIndex={-1}
        className="ui-scrim-close"
        onClick={handleClose}
      />
      <dialog
        open
        className="papyrus-about-card customizer-dialog"
        aria-labelledby="customizer-title"
      >
        <div className="dialog-header">
          <h2 id="customizer-title">
            {t.ui.customizeNamed.replace(
              '{name}',
              resolveButtonDisplayName(buttonId, modules, t.dock),
            )}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="ui-icon-btn"
            title={t.settings.close}
            aria-label={t.settings.close}
          >
            <X size={18} />
          </button>
        </div>

        <div className="customizer-body">
          <CustomizerPreview {...shared} />
          <CustomizerPanel
            {...shared}
            update={(patch) => launcherActions.setDockButtonCustomization(buttonId, patch)}
          />
        </div>

        <div className="dialog-footer">
          <button
            type="button"
            className="ui-btn quiet"
            style={{ marginRight: 'auto' }}
            onClick={() => void resetButtonCustomization(buttonId)}
          >
            {t.ui.factoryResetButton}
          </button>
          <button type="button" className="ui-btn primary" onClick={handleClose}>
            {t.ui.done}
          </button>
        </div>
      </dialog>
    </div>
  );
};
