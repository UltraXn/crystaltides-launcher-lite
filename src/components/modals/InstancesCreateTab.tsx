import React from 'react';
import { ChevronDown, ChevronUp, Loader2 } from '../icons';
import { CustomSelect, SelectOption } from '../common/CustomSelect';
import { getLoaderImageSrc } from '../common/LoaderIcons';
import { LoaderType, useT } from '../../store/launcherStore';
import { GameInstance } from '../../services/instanceService';
import {
  INSTANCE_LOADER_OPTIONS,
  RESOLUTION_PRESETS,
  buildVersionOptions,
} from './instancesCreateHelpers';
import { useInstancesCreateForm } from './useInstancesCreateForm';
import { InstanceIconPicker } from './instances/InstanceIconPicker';
import { Segmented } from '../common/Segmented';

type T = ReturnType<typeof useT>;
type InstanceForm = ReturnType<typeof useInstancesCreateForm>;

const RAM_MIN = 2;
const RAM_MAX = 16;
const RAM_TICKS = [2, 4, 6, 8, 12, 16];
/** Diámetro del tirador: las marcas se alinean con su centro. */
const THUMB_PX = 16;

const getRamRatio = (gb: number) =>
  Math.min(Math.max((gb - RAM_MIN) / (RAM_MAX - RAM_MIN), 0), 1);

interface SectionProps {
  form: InstanceForm;
  t: T;
}

const LoaderVersionStatus: React.FC<SectionProps> = ({ form, t }) => {
  const { loading, success, message } = form.loaderInstallStatus;
  if (loading) {
    return (
      <output className="ui-loading">
        <Loader2 size={16} className="spin-icon" aria-hidden="true" />
        {t.instances.installingLoader}
      </output>
    );
  }
  if (message) {
    return success ? (
      <output className="is-success">{message}</output>
    ) : (
      <span className="is-error" role="alert">
        {message}
      </span>
    );
  }
  return <span>{t.instances.loaderAutoInstall}</span>;
};

const LoaderVersionField: React.FC<SectionProps> = ({ form, t }) => {
  const label = t.instances.formLoaderVersionLabel.replace(
    '{loader}',
    getLoaderImageSrc(form.formLoader).alt,
  );
  const options: SelectOption[] = form.availableLoaderVersions.map((version, index) => ({
    label: version,
    value: version,
    hint: index === 0 ? t.instances.latestRecommended : undefined,
  }));
  return (
    <div className="ui-field">
      <div className="ui-field-head">
        <span>{label}</span>
        <label className="ui-check" htmlFor="instances-beta-toggle">
          <input
            id="instances-beta-toggle"
            type="checkbox"
            className="papyrus-checkbox"
            checked={form.showBetaLoaders}
            onChange={(e) => form.setShowBetaLoaders(e.target.checked)}
          />
          {t.instances.includeBetaLoaders}
        </label>
      </div>
      {options.length > 0 ? (
        <CustomSelect
          value={form.formLoaderVersion}
          onChange={form.setFormLoaderVersion}
          options={options}
        />
      ) : (
        <input
          type="text"
          className="ui-input"
          aria-label={label}
          value={form.formLoaderVersion}
          onChange={(e) => form.setFormLoaderVersion(e.target.value.trim())}
          placeholder={form.isLoadingLoaders ? t.ui.loaderVersionLoading : label}
        />
      )}
      <div className="ui-field-hint">
        <LoaderVersionStatus form={form} t={t} />
        <button
          type="button"
          className="ui-link"
          onClick={() => void form.handleInstallLoaderNow()}
          disabled={form.loaderInstallStatus.loading || !form.formLoaderVersion}
        >
          {t.instances.installLoaderNowBtn}
        </button>
      </div>
    </div>
  );
};

const RamField: React.FC<SectionProps> = ({ form, t }) => {
  const currentGb = Number.parseInt(form.formMaxRam, 10) || 4;
  return (
    <div className="ui-field">
      <div className="ui-field-head">
        <label htmlFor="instance-ram">{t.settings.memoryTitle}</label>
        <strong className="ram-value">
          {currentGb} {t.ui.gb}
        </strong>
      </div>
      <div className="ram-control">
        <input
          id="instance-ram"
          type="range"
          min={RAM_MIN}
          max={RAM_MAX}
          step={1}
          value={currentGb}
          onChange={(e) => form.setFormMaxRam(e.target.value)}
          className="papyrus-range-slider"
          style={{ '--slider-fill': `${getRamRatio(currentGb) * 100}%` } as React.CSSProperties}
        />
        <div className="ram-ticks">
          {RAM_TICKS.map((gb) => (
            <button
              key={gb}
              type="button"
              tabIndex={-1}
              className={gb === currentGb ? 'is-current' : ''}
              style={{
                left: `calc(${THUMB_PX / 2}px + (100% - ${THUMB_PX}px) * ${getRamRatio(gb)})`,
              }}
              onClick={() => form.setFormMaxRam(String(gb))}
            >
              {gb}
            </button>
          ))}
        </div>
      </div>
      <p className="ui-field-hint">{t.instances.ramHint}</p>
    </div>
  );
};

interface AdvancedSectionProps {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const AdvancedSection: React.FC<AdvancedSectionProps> = ({ title, open, onToggle, children }) => {
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <section className="ui-disclosure">
      <button type="button" aria-expanded={open} onClick={onToggle}>
        {title}
        <Chevron size={18} aria-hidden="true" />
      </button>
      {open && <div className="ui-disclosure-body">{children}</div>}
    </section>
  );
};

const ResolutionFields: React.FC<SectionProps> = ({ form, t }) => (
  <>
    <Segmented>
      {RESOLUTION_PRESETS.map((preset) => (
        <button
          key={preset.label}
          type="button"
          aria-pressed={
            !form.formFullscreen && form.formWidth === preset.w && form.formHeight === preset.h
          }
          onClick={() => form.handlePresetSelect(preset.w, preset.h)}
        >
          {preset.label}
        </button>
      ))}
    </Segmented>
    <div className="ui-field-pair">
      <div className="ui-field">
        <label htmlFor="instance-width">{t.instances.widthPx}</label>
        <input
          id="instance-width"
          type="number"
          className="ui-input"
          placeholder={t.instances.defaultGlobal}
          disabled={form.formFullscreen}
          value={form.formWidth}
          onChange={(e) => form.setFormWidth(e.target.value)}
        />
      </div>
      <div className="ui-field">
        <label htmlFor="instance-height">{t.instances.heightPx}</label>
        <input
          id="instance-height"
          type="number"
          className="ui-input"
          placeholder={t.instances.defaultGlobal}
          disabled={form.formFullscreen}
          value={form.formHeight}
          onChange={(e) => form.setFormHeight(e.target.value)}
        />
      </div>
    </div>
    <label className="ui-check" htmlFor="form-fullscreen-checkbox">
      <input
        id="form-fullscreen-checkbox"
        type="checkbox"
        className="papyrus-checkbox"
        checked={form.formFullscreen}
        onChange={(e) => form.setFormFullscreen(e.target.checked)}
      />
      {t.instances.alwaysFullscreen}
    </label>
  </>
);

const HookFields: React.FC<SectionProps> = ({ form, t }) => {
  const fields = [
    {
      id: 'form-pre-launch-cmd',
      label: t.instances.preLaunchCmd,
      placeholder: t.ui.egEcho,
      value: form.formPreLaunch,
      onChange: form.setFormPreLaunch,
    },
    {
      id: 'form-wrapper-cmd',
      label: t.instances.wrapperCmd,
      placeholder: t.ui.egMangohud,
      value: form.formWrapper,
      onChange: form.setFormWrapper,
    },
    {
      id: 'form-post-exit-cmd',
      label: t.instances.postExitCmd,
      placeholder: t.ui.egSync,
      value: form.formPostExit,
      onChange: form.setFormPostExit,
    },
    {
      id: 'form-env-vars',
      label: t.instances.envVars,
      placeholder: t.ui.keyValPlaceholder,
      value: form.formEnvVars,
      onChange: form.setFormEnvVars,
    },
  ];
  return fields.map((field) => (
    <div key={field.id} className="ui-field">
      <label htmlFor={field.id}>{field.label}</label>
      <input
        id={field.id}
        type="text"
        className="ui-input mono"
        placeholder={field.placeholder}
        value={field.value}
        onChange={(e) => field.onChange(e.target.value)}
      />
    </div>
  ));
};

interface InstancesCreateTabProps {
  availableVersions: string[];
  initialInstance?: GameInstance | null;
  onCancel: () => void;
  onSubmitSuccess?: () => void;
  t: T;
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

  return (
    <form className="screen-content" onSubmit={form.handleSubmit}>
      <header className="screen-header">
        <h2>{form.isEditing ? t.instances.editTitle : t.instances.tabNew}</h2>
        <button type="button" className="ui-btn quiet" onClick={onCancel}>
          {t.instances.formCancelBtn}
        </button>
        <button type="submit" className="ui-btn primary">
          {form.isEditing ? t.instances.formSaveBtn : t.instances.formCreateBtn}
        </button>
      </header>

      <div className="instance-form">
        <div className="instance-form-column">
          <div className="ui-field">
            <label htmlFor="create-instance-name">{t.instances.formNameLabel}</label>
            <input
              id="create-instance-name"
              type="text"
              className="ui-input"
              placeholder={t.instances.formNamePlaceholder}
              value={form.formName}
              onChange={(e) => form.setFormName(e.target.value)}
            />
          </div>
          <div className="ui-field">
            <span>{t.instances.formVersionLabel}</span>
            <CustomSelect
              value={form.formMcVersion}
              onChange={form.handleVersionChange}
              options={buildVersionOptions(availableVersions)}
            />
          </div>
          <div className="ui-field">
            <span>{t.instances.formLoaderLabel}</span>
            <CustomSelect
              value={form.formLoader}
              onChange={(value: string) => form.setFormLoader(value as LoaderType)}
              options={INSTANCE_LOADER_OPTIONS}
            />
          </div>
          {form.formLoader !== 'vanilla' && <LoaderVersionField form={form} t={t} />}
          <AdvancedSection
            title={t.instances.customResolutionTitle}
            open={form.showAdvancedRes}
            onToggle={() => form.setShowAdvancedRes((prev) => !prev)}
          >
            <ResolutionFields form={form} t={t} />
          </AdvancedSection>
          <AdvancedSection
            title={t.instances.lifecycleHooksTitle}
            open={form.showAdvancedHooks}
            onToggle={() => form.setShowAdvancedHooks((prev) => !prev)}
          >
            <HookFields form={form} t={t} />
          </AdvancedSection>
        </div>
        <div className="instance-form-column">
          <RamField form={form} t={t} />
          <InstanceIconPicker value={form.formIcon} onChange={form.setFormIcon} t={t} />
        </div>
      </div>
    </form>
  );
};
