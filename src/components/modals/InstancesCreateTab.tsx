import React from 'react';
import {
  Monitor,
  ChevronDown,
  ChevronUp,
  HardDrive,
  Pencil,
  Download,
  Check,
  Loader2,
} from '../icons';
import { CustomSelect, SelectOption } from '../common/CustomSelect';
import { LoaderType, useT } from '../../store/launcherStore';
import { GameInstance } from '../../services/instanceService';
import {
  InstanceIcon,
  AVAILABLE_ICONS,
  INSTANCE_LOADER_OPTIONS,
  RESOLUTION_PRESETS,
  BORDER_WHITE_10,
  BG_BLACK_30,
  EMPTY_SELECT_OPTIONS,
  JUSTIFY_SPACE_BETWEEN,
  getIconComponent,
  buildVersionOptions,
} from './instancesCreateHelpers';
import { useInstancesCreateForm } from './useInstancesCreateForm';

// ---------------- Subcomponents ----------------

interface InstanceEditHeaderProps {
  instanceName: string;
  onCancel: () => void;
  t: ReturnType<typeof useT>;
}

export const InstanceEditHeader: React.FC<InstanceEditHeaderProps> = ({
  instanceName,
  onCancel,
  t,
}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: JUSTIFY_SPACE_BETWEEN,
      padding: '10px 14px',
      borderRadius: '8px',
      background: 'rgba(var(--accent-rgb), 0.12)',
      border: '1px solid rgba(var(--accent-rgb), 0.3)',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <Pencil size={15} style={{ color: 'var(--accent-text)' }} />
      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
        {t.instances.editTitle}: <span style={{ color: 'var(--accent-text)' }}>{instanceName}</span>
      </span>
    </div>
    <button
      type="button"
      onClick={onCancel}
      style={{
        background: 'transparent',
        border: 'none',
        color: 'var(--text-secondary)',
        fontSize: '12px',
        cursor: 'pointer',
        textDecoration: 'underline',
      }}
    >
      ← {t.instances.tabInstances}
    </button>
  </div>
);

export interface InstanceVersionLoaderSectionProps {
  formMcVersion: string;
  formLoader: LoaderType;
  formLoaderVersion?: string;
  onVersionChange: (version: string) => void;
  onLoaderChange: (loader: LoaderType) => void;
  onLoaderVersionChange?: (version: string) => void;
  versionOptions: SelectOption[];
  loaderOptions: SelectOption[];
  loaderVersionOptions?: SelectOption[];
  isLoadingLoaders?: boolean;
  showBetaLoaders?: boolean;
  onToggleBetaLoaders?: (checked: boolean) => void;
  onInstallLoaderNow?: () => void;
  loaderInstallStatus?: { loading: boolean; success?: boolean; message?: string };
  t: ReturnType<typeof useT>;
}

const renderLoaderInstallButtonContent = (
  status: { loading: boolean; success?: boolean } | undefined,
  t: ReturnType<typeof useT>,
  formLoader: string,
  formLoaderVersion: string,
) => {
  if (status?.loading) {
    return (
      <>
        <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
        <span>{t.instances.installingLoader}</span>
      </>
    );
  }
  if (status?.success) {
    return (
      <>
        <Check size={13} style={{ color: 'var(--success)' }} />
        <span>{t.instances.loaderInstalledSuccess}</span>
      </>
    );
  }
  const labelPattern = t.instances.installLoaderNowBtn;
  return (
    <>
      <Download size={13} />
      <span>
        {labelPattern.replace('{loader}', formLoader).replace('{version}', formLoaderVersion)}
      </span>
    </>
  );
};

export const InstanceVersionLoaderSection: React.FC<InstanceVersionLoaderSectionProps> = ({
  formMcVersion,
  formLoader,
  formLoaderVersion = '',
  onVersionChange,
  onLoaderChange,
  onLoaderVersionChange,
  versionOptions,
  loaderOptions,
  loaderVersionOptions = EMPTY_SELECT_OPTIONS,
  isLoadingLoaders = false,
  showBetaLoaders = false,
  onToggleBetaLoaders,
  onInstallLoaderNow,
  loaderInstallStatus,
  t,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
      <div>
        <span
          style={{
            display: 'block',
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            marginBottom: '6px',
          }}
        >
          {t.instances.formVersionLabel}
        </span>
        <CustomSelect
          value={formMcVersion}
          onChange={onVersionChange}
          options={versionOptions}
          height={38}
        />
      </div>

      <div>
        <span
          style={{
            display: 'block',
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            marginBottom: '6px',
          }}
        >
          {t.instances.formLoaderLabel}
        </span>
        <CustomSelect
          value={formLoader}
          onChange={(v: string) => onLoaderChange(v as LoaderType)}
          options={loaderOptions}
          height={38}
        />
      </div>
    </div>

    {formLoader !== 'vanilla' && (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          padding: '12px 14px',
          borderRadius: '8px',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: JUSTIFY_SPACE_BETWEEN,
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--text-primary)',
              }}
            >
              {t.instances.formLoaderVersionLabel}
            </span>
            {isLoadingLoaders && (
              <Loader2
                size={14}
                style={{ color: 'var(--accent-text)', animation: 'spin 1s linear infinite' }}
              />
            )}
          </div>

          {onToggleBetaLoaders && (
            <label
              htmlFor="instances-beta-toggle"
              className="settings-checkbox-item"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                margin: 0,
              }}
            >
              <input
                id="instances-beta-toggle"
                type="checkbox"
                checked={showBetaLoaders}
                onChange={(e) => onToggleBetaLoaders(e.target.checked)}
                className="papyrus-checkbox"
              />
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                {t.instances.includeBetaLoaders}
              </span>
            </label>
          )}
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            {loaderVersionOptions.length > 0 && onLoaderVersionChange ? (
              <CustomSelect
                value={formLoaderVersion}
                onChange={onLoaderVersionChange}
                options={loaderVersionOptions}
                height={36}
              />
            ) : (
              <input
                id="instances-custom-loader-input"
                aria-label={t.instances.formLoaderVersionLabel}
                type="text"
                value={formLoaderVersion}
                onChange={(e) => onLoaderVersionChange?.(e.target.value.trim())}
                placeholder={t.ui.loaderVersionLoading}
                style={{
                  width: '100%',
                  height: '36px',
                  padding: '0 10px',
                  borderRadius: '6px',
                  border: BORDER_WHITE_10,
                  background: BG_BLACK_30,
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
            )}
          </div>

          {onInstallLoaderNow && (
            <button
              type="button"
              onClick={onInstallLoaderNow}
              disabled={loaderInstallStatus?.loading || !formLoaderVersion}
              className="settings-action-btn"
              style={{
                height: '36px',
                padding: '0 12px',
                fontSize: '11px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background:
                  'rgba(var(--accent-rgb), 0.35)',
                color: 'var(--accent-text)',
                border: '1px solid rgba(var(--accent-rgb), 0.5)',
                boxShadow: 'none',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: loaderInstallStatus?.loading ? 'wait' : 'pointer',
              }}
            >
              {renderLoaderInstallButtonContent(
                loaderInstallStatus,
                t,
                formLoader,
                formLoaderVersion,
              )}
            </button>
          )}
        </div>

        {loaderInstallStatus?.message && (
          <div
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: loaderInstallStatus.success ? 'var(--success)' : 'var(--danger)',
              padding: '6px 10px',
              borderRadius: '6px',
              background: loaderInstallStatus.success
                ? 'rgba(var(--success-rgb), 0.1)'
                : 'rgba(var(--danger-rgb), 0.1)',
              border: `1px solid ${
                loaderInstallStatus.success ? 'rgba(var(--success-rgb), 0.25)' : 'rgba(var(--danger-rgb), 0.25)'
              }`,
              wordBreak: 'break-word',
            }}
          >
            {loaderInstallStatus.message}
          </div>
        )}
      </div>
    )}
  </div>
);

interface InstanceIconPickerSectionProps {
  formIcon: InstanceIcon;
  onIconSelect: (icon: InstanceIcon) => void;
  t: ReturnType<typeof useT>;
}

export const InstanceIconPickerSection: React.FC<InstanceIconPickerSectionProps> = ({
  formIcon,
  onIconSelect,
  t,
}) => (
  <div>
    <span
      style={{
        display: 'block',
        fontSize: '13px',
        fontWeight: 600,
        color: 'var(--text-primary)',
        marginBottom: '6px',
      }}
    >
      {t.instances.formIconLabel}
    </span>
    <div style={{ display: 'flex', gap: '10px' }}>
      {AVAILABLE_ICONS.map((ico) => {
        const isSelected = formIcon === ico;
        return (
          <button
            key={ico}
            type="button"
            onClick={() => onIconSelect(ico)}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '8px',
              border: isSelected
                ? '1px solid rgba(var(--accent-rgb), 0.4)'
                : '1px solid rgba(255,255,255,0.08)',
              background: isSelected ? 'rgba(var(--accent-rgb), 0.14)' : 'rgba(255,255,255,0.03)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'border-color 0.15s ease, background-color 0.15s ease',
            }}
          >
            {getIconComponent(ico)}
          </button>
        );
      })}
    </div>
  </div>
);

interface InstanceResolutionSectionProps {
  showAdvancedRes: boolean;
  onToggleAdvancedRes: () => void;
  formWidth: string;
  formHeight: string;
  formFullscreen: boolean;
  onWidthChange: (w: string) => void;
  onHeightChange: (h: string) => void;
  onFullscreenChange: (fullscreen: boolean) => void;
  onSelectPreset: (w: string, h: string) => void;
  t: ReturnType<typeof useT>;
}

export const InstanceResolutionSection: React.FC<InstanceResolutionSectionProps> = ({
  showAdvancedRes,
  onToggleAdvancedRes,
  formWidth,
  formHeight,
  formFullscreen,
  onWidthChange,
  onHeightChange,
  onFullscreenChange,
  onSelectPreset,
  t,
}) => (
  <div
    style={{
      borderRadius: '8px',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      background: 'rgba(255, 255, 255, 0.02)',
      padding: '10px 12px',
    }}
  >
    <button
      type="button"
      onClick={onToggleAdvancedRes}
      style={{
        width: '100%',
        background: 'transparent',
        border: 'none',
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: JUSTIFY_SPACE_BETWEEN,
        cursor: 'pointer',
        color: 'var(--text-secondary)',
        fontSize: '12px',
        fontWeight: 600,
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <Monitor size={14} style={{ color: 'var(--accent-text)' }} />
        {t.instances.customResolutionTitle}
      </span>
      {showAdvancedRes ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
    </button>

    {showAdvancedRes && (
      <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
          {RESOLUTION_PRESETS.map((p) => {
            const active = !formFullscreen && formWidth === p.w && formHeight === p.h;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => onSelectPreset(p.w, p.h)}
                style={{
                  padding: '5px',
                  borderRadius: '6px',
                  border: active
                    ? '1px solid rgba(var(--accent-rgb), 0.45)'
                    : '1px solid rgba(255,255,255,0.08)',
                  background: active ? 'rgba(var(--accent-rgb), 0.18)' : 'rgba(255,255,255,0.03)',
                  color: 'var(--text-primary)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <span
              style={{
                display: 'block',
                fontSize: '11px',
                color: 'var(--text-secondary)',
                marginBottom: '4px',
              }}
            >
              {t.instances.widthPx}
            </span>
            <input
              type="number"
              placeholder={t.instances.defaultGlobal}
              disabled={formFullscreen}
              value={formWidth}
              onChange={(e) => onWidthChange(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '6px',
                border: BORDER_WHITE_10,
                background: formFullscreen ? 'rgba(255,255,255,0.02)' : BG_BLACK_30,
                color: '#fff',
                fontSize: '12px',
              }}
            />
          </div>
          <div>
            <span
              style={{
                display: 'block',
                fontSize: '11px',
                color: 'var(--text-secondary)',
                marginBottom: '4px',
              }}
            >
              {t.instances.heightPx}
            </span>
            <input
              type="number"
              placeholder={t.instances.defaultGlobal}
              disabled={formFullscreen}
              value={formHeight}
              onChange={(e) => onHeightChange(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '6px',
                border: BORDER_WHITE_10,
                background: formFullscreen ? 'rgba(255,255,255,0.02)' : BG_BLACK_30,
                color: '#fff',
                fontSize: '12px',
              }}
            />
          </div>
        </div>

        <label
          htmlFor="form-fullscreen-checkbox"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            cursor: 'pointer',
            fontSize: '12px',
            color: 'var(--text-secondary)',
          }}
        >
          <input
            id="form-fullscreen-checkbox"
            type="checkbox"
            checked={formFullscreen}
            onChange={(e) => onFullscreenChange(e.target.checked)}
            className="papyrus-checkbox"
          />
          <span>{t.instances.alwaysFullscreen}</span>
        </label>
      </div>
    )}
  </div>
);

interface InstanceRamSectionProps {
  formMaxRam: string;
  onMaxRamChange: (val: string) => void;
  t: ReturnType<typeof useT>;
}

export const InstanceRamSection: React.FC<InstanceRamSectionProps> = ({
  formMaxRam,
  onMaxRamChange,
  t,
}) => {
  const currentRamGb = Number.parseInt(formMaxRam, 10) || 4;
  const ramPresets = [
    { gb: 2, label: '2 GB' },
    { gb: 4, label: t.settings?.ramBase || '4 GB (Base)' },
    { gb: 6, label: '6 GB' },
    { gb: 8, label: t.settings?.ramRecommended || '8 GB (Recomendado)', isRecommended: true },
    { gb: 12, label: '12 GB' },
    { gb: 16, label: '16 GB' },
  ];

  return (
    <div
      style={{
        borderRadius: '8px',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        background: 'rgba(255, 255, 255, 0.02)',
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: JUSTIFY_SPACE_BETWEEN,
          alignItems: 'center',
        }}
      >
        <span
          style={{
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-primary)',
          }}
        >
          {t.settings?.memoryTitle || t.instances?.maxRamLabel || t.ui.allocatedRam}
        </span>
        <span
          className="settings-ram-counter"
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--accent-text)',
          }}
        >
          {currentRamGb} {t.ui.gbOpen}{currentRamGb * 1024} {t.ui.mbClose}
        </span>
      </div>

      <div className="settings-ram-slider-wrapper">
        <input
          type="range"
          min="2"
          max="16"
          step="1"
          value={currentRamGb}
          onChange={(e) => onMaxRamChange(e.target.value)}
          className="papyrus-range-slider"
          style={
            {
              '--slider-fill': `${Math.min(Math.max(((currentRamGb - 2) / (16 - 2)) * 100, 0), 100)}%`,
            } as React.CSSProperties
          }
          aria-label={t.settings?.memoryTitle || t.ui.ramMemory}
        />
      </div>

      <div
        className="settings-ram-markers"
        style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}
      >
        {ramPresets.map((m) => {
          const isCurrent = currentRamGb === m.gb;
          return (
            <button
              key={m.gb}
              type="button"
              onClick={() => onMaxRamChange(String(m.gb))}
              className={`settings-ram-marker-btn ${isCurrent ? 'active' : ''} ${m.isRecommended ? 'recommended' : ''}`}
              style={{ flex: 1, padding: '5px 6px', fontSize: '11px', whiteSpace: 'nowrap' }}
            >
              {m.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface InstanceHooksSectionProps {
  showAdvancedHooks: boolean;
  onToggleAdvancedHooks: () => void;
  formPreLaunch: string;
  formWrapper: string;
  formPostExit: string;
  formEnvVars: string;
  onPreLaunchChange: (val: string) => void;
  onWrapperChange: (val: string) => void;
  onPostExitChange: (val: string) => void;
  onEnvVarsChange: (val: string) => void;
  t: ReturnType<typeof useT>;
}

export const InstanceHooksSection: React.FC<InstanceHooksSectionProps> = ({
  showAdvancedHooks,
  onToggleAdvancedHooks,
  formPreLaunch,
  formWrapper,
  formPostExit,
  formEnvVars,
  onPreLaunchChange,
  onWrapperChange,
  onPostExitChange,
  onEnvVarsChange,
  t,
}) => (
  <div
    style={{
      marginTop: '12px',
      borderTop: '1px solid rgba(255, 255, 255, 0.05)',
      paddingTop: '10px',
    }}
  >
    <button
      type="button"
      onClick={onToggleAdvancedHooks}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: JUSTIFY_SPACE_BETWEEN,
        width: '100%',
        background: 'none',
        border: 'none',
        color: 'var(--text-secondary)',
        fontSize: '12px',
        fontWeight: 600,
        cursor: 'pointer',
        padding: '4px 0',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <HardDrive size={14} style={{ color: 'var(--accent-text)' }} />
        {t.instances.lifecycleHooksTitle}
      </span>
      {showAdvancedHooks ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
    </button>

    {showAdvancedHooks && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
        <div>
          <label
            htmlFor="form-pre-launch-cmd"
            style={{
              display: 'block',
              fontSize: '11px',
              color: 'var(--text-secondary)',
              marginBottom: '3px',
            }}
          >
            {t.instances.preLaunchCmd}
          </label>
          <input
            id="form-pre-launch-cmd"
            type="text"
            placeholder={t.ui.egEcho}
            value={formPreLaunch}
            onChange={(e) => onPreLaunchChange(e.target.value)}
            style={{
              width: '100%',
              padding: '7px 10px',
              borderRadius: '6px',
              border: BORDER_WHITE_10,
              background: BG_BLACK_30,
              color: '#fff',
              fontSize: '11px',
              fontFamily: 'var(--font-fira)',
            }}
          />
        </div>

        <div>
          <label
            htmlFor="form-wrapper-cmd"
            style={{
              display: 'block',
              fontSize: '11px',
              color: 'var(--text-secondary)',
              marginBottom: '3px',
            }}
          >
            {t.instances.wrapperCmd}
          </label>
          <input
            id="form-wrapper-cmd"
            type="text"
            placeholder={t.ui.egMangohud}
            value={formWrapper}
            onChange={(e) => onWrapperChange(e.target.value)}
            style={{
              width: '100%',
              padding: '7px 10px',
              borderRadius: '6px',
              border: BORDER_WHITE_10,
              background: BG_BLACK_30,
              color: '#fff',
              fontSize: '11px',
              fontFamily: 'var(--font-fira)',
            }}
          />
        </div>

        <div>
          <label
            htmlFor="form-post-exit-cmd"
            style={{
              display: 'block',
              fontSize: '11px',
              color: 'var(--text-secondary)',
              marginBottom: '3px',
            }}
          >
            {t.instances.postExitCmd}
          </label>
          <input
            id="form-post-exit-cmd"
            type="text"
            placeholder={t.ui.egSync}
            value={formPostExit}
            onChange={(e) => onPostExitChange(e.target.value)}
            style={{
              width: '100%',
              padding: '7px 10px',
              borderRadius: '6px',
              border: BORDER_WHITE_10,
              background: BG_BLACK_30,
              color: '#fff',
              fontSize: '11px',
              fontFamily: 'var(--font-fira)',
            }}
          />
        </div>

        <div>
          <label
            htmlFor="form-env-vars"
            style={{
              display: 'block',
              fontSize: '11px',
              color: 'var(--text-secondary)',
              marginBottom: '3px',
            }}
          >
            {t.instances.envVars}
          </label>
          <input
            id="form-env-vars"
            type="text"
            placeholder={t.ui.keyValPlaceholder}
            value={formEnvVars}
            onChange={(e) => onEnvVarsChange(e.target.value)}
            style={{
              width: '100%',
              padding: '7px 10px',
              borderRadius: '6px',
              border: BORDER_WHITE_10,
              background: BG_BLACK_30,
              color: '#fff',
              fontSize: '11px',
              fontFamily: 'var(--font-fira)',
            }}
          />
        </div>
      </div>
    )}
  </div>
);

// ---------------- Main Component ----------------

interface InstancesCreateTabProps {
  availableVersions: string[];
  initialInstance?: GameInstance | null;
  onCancel: () => void;
  onSubmitSuccess?: () => void;
  t: ReturnType<typeof useT>;
}

export const InstancesCreateTab: React.FC<InstancesCreateTabProps> = ({
  availableVersions,
  initialInstance,
  onCancel,
  onSubmitSuccess,
  t,
}) => {
  const form = useInstancesCreateForm({
    availableVersions,
    initialInstance,
    onCancel,
    onSubmitSuccess,
    t,
  });

  const instanceVersionOptions = buildVersionOptions(availableVersions);
  const loaderVersionOptions: SelectOption[] = form.availableLoaderVersions.map((v, idx) => ({
    label: idx === 0 ? `${v} (${t.instances.latestRecommended || 'Última recomendada'})` : v,
    value: v,
  }));

  return (
    <form
      onSubmit={form.handleSubmit}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        maxWidth: '520px',
        margin: '0 auto',
        padding: '10px 0',
      }}
    >
      {initialInstance && (
        <InstanceEditHeader instanceName={initialInstance.name} onCancel={onCancel} t={t} />
      )}

      <div>
        <label
          htmlFor="create-instance-name"
          style={{
            display: 'block',
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            marginBottom: '6px',
          }}
        >
          {t.instances.formNameLabel}
        </label>
        <input
          id="create-instance-name"
          type="text"
          placeholder={t.instances.formNamePlaceholder}
          value={form.formName}
          onChange={(e) => form.setFormName(e.target.value)}
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            background: BG_BLACK_30,
            color: '#fff',
            fontSize: '13px',
          }}
        />
      </div>

      <InstanceVersionLoaderSection
        formMcVersion={form.formMcVersion}
        formLoader={form.formLoader}
        formLoaderVersion={form.formLoaderVersion}
        onVersionChange={form.handleVersionChange}
        onLoaderChange={form.setFormLoader}
        onLoaderVersionChange={form.setFormLoaderVersion}
        versionOptions={instanceVersionOptions}
        loaderOptions={INSTANCE_LOADER_OPTIONS}
        loaderVersionOptions={loaderVersionOptions}
        isLoadingLoaders={form.isLoadingLoaders}
        showBetaLoaders={form.showBetaLoaders}
        onToggleBetaLoaders={form.setShowBetaLoaders}
        onInstallLoaderNow={form.handleInstallLoaderNow}
        loaderInstallStatus={form.loaderInstallStatus}
        t={t}
      />

      <InstanceRamSection formMaxRam={form.formMaxRam} onMaxRamChange={form.setFormMaxRam} t={t} />

      <InstanceIconPickerSection formIcon={form.formIcon} onIconSelect={form.setFormIcon} t={t} />

      <InstanceResolutionSection
        showAdvancedRes={form.showAdvancedRes}
        onToggleAdvancedRes={() => form.setShowAdvancedRes((prev) => !prev)}
        formWidth={form.formWidth}
        formHeight={form.formHeight}
        formFullscreen={form.formFullscreen}
        onWidthChange={form.setFormWidth}
        onHeightChange={form.setFormHeight}
        onFullscreenChange={form.setFormFullscreen}
        onSelectPreset={form.handlePresetSelect}
        t={t}
      />

      <InstanceHooksSection
        showAdvancedHooks={form.showAdvancedHooks}
        onToggleAdvancedHooks={() => form.setShowAdvancedHooks((prev) => !prev)}
        formPreLaunch={form.formPreLaunch}
        formWrapper={form.formWrapper}
        formPostExit={form.formPostExit}
        formEnvVars={form.formEnvVars}
        onPreLaunchChange={form.setFormPreLaunch}
        onWrapperChange={form.setFormWrapper}
        onPostExitChange={form.setFormPostExit}
        onEnvVarsChange={form.setFormEnvVars}
        t={t}
      />

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' }}>
        <button
          type="button"
          onClick={onCancel}
          className="instance-action-btn"
          style={{ height: '36px', padding: '0 18px', fontSize: '13px' }}
        >
          {t.instances.formCancelBtn}
        </button>
        <button
          type="submit"
          className="instance-play-btn"
          style={{ height: '36px', padding: '0 22px', fontSize: '13px', borderRadius: '8px' }}
        >
          {form.isEditing ? t.instances.formSaveBtn : t.instances.formCreateBtn}
        </button>
      </div>
    </form>
  );
};
