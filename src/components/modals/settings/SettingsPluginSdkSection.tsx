import React, { useEffect, useState } from 'react';
import {
  Code,
  Compass,
  Folder,
  Gamepad2,
  Globe,
  MessageSquare,
  Pencil,
  Plus,
  Puzzle,
  ShoppingBag,
  Sparkles,
  Trash2,
} from '../../icons';
import { initializeBuiltinModules, useModuleStore } from '../../../modules';
import { ACCENT_PRESETS, launcherActions, useT } from '../../../store/launcherStore';
import type { CustomPluginManifest, LauncherModule } from '../../../modules/types';
import { DEFAULT_ACCENT } from '../../../config/accent';
import { ChoiceGroup } from '../../common/ChoiceGroup';
import { CustomColorPicker } from '../../common/CustomColorPicker';
import { SettingsBlock, SettingsField } from './SettingsControls';

type T = ReturnType<typeof useT>;
type ActionType = 'url' | 'openDir' | 'modal';

const ICON_OPTIONS = [
  { id: 'globe', Icon: Globe, name: 'web' },
  { id: 'chat', Icon: MessageSquare, name: 'chat' },
  { id: 'store', Icon: ShoppingBag, name: 'store' },
  { id: 'compass', Icon: Compass, name: 'map' },
  { id: 'folder', Icon: Folder, name: 'folder' },
  { id: 'gamepad', Icon: Gamepad2, name: 'game' },
  { id: 'sparkles', Icon: Sparkles, name: 'special' },
  { id: 'code', Icon: Code, name: 'code' },
  { id: 'puzzle', Icon: Puzzle, name: 'module' },
] as const;

const asLink = (value: string): string | undefined =>
  /^https?:\/\/[^\s/]/i.test(value.trim()) ? value.trim() : undefined;

interface ExtensionDraft {
  name: string;
  description: string;
  icon: string;
  action: ActionType;
  link: string;
  folder: string;
  color: string;
}

const EMPTY_DRAFT: ExtensionDraft = {
  name: '',
  description: '',
  icon: 'globe',
  action: 'url',
  link: '',
  folder: '{modsDir}',
  color: DEFAULT_ACCENT,
};

const toManifest = (draft: ExtensionDraft): CustomPluginManifest => {
  const name = draft.name.trim();
  const description = draft.description.trim() || undefined;
  const link = asLink(draft.link);
  return {
    id: `custom.${Date.now()}`,
    name,
    description,
    category: 'tools',
    accentColor: draft.color,
    slots: {
      dockButton: {
        label: name,
        tooltip: description,
        iconName: draft.icon,
        defaultColor: draft.color,
        actionType: draft.action,
        actionTarget: draft.action === 'openDir' ? draft.folder : link,
      },
      modal:
        draft.action === 'modal' ? { title: name, description, externalUrl: link } : undefined,
    },
  };
};

const NewExtensionForm: React.FC<{ onClose: () => void; t: T }> = ({ onClose, t }) => {
  const s = t.pluginsSdk;
  const installPlugin = useModuleStore((state) => state.installPlugin);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [customizeAfter, setCustomizeAfter] = useState(false);
  const update = (patch: Partial<ExtensionDraft>) => setDraft((prev) => ({ ...prev, ...patch }));
  const canCreate =
    Boolean(draft.name.trim()) && (draft.action !== 'url' || Boolean(asLink(draft.link)));

  const handleSubmit: React.ComponentProps<'form'>['onSubmit'] = (e) => {
    e.preventDefault();
    if (!canCreate) return;
    const manifest = toManifest(draft);
    installPlugin(manifest);
    onClose();
    if (customizeAfter) launcherActions.openButtonCustomizer(`mod:${manifest.id}`);
  };

  return (
    <form onSubmit={handleSubmit}>
      <SettingsBlock title={s.newExtension}>
        <div className="ui-field-pair">
          <label className="ui-field">
            <span>{s.buttonNameLabel}</span>
            <input
              type="text"
              className="ui-input"
              placeholder={s.buttonNamePlaceholder}
              value={draft.name}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <label className="ui-field">
            <span>{s.buttonDescLabel}</span>
            <input
              type="text"
              className="ui-input"
              placeholder={s.buttonDescPlaceholder}
              value={draft.description}
              onChange={(e) => update({ description: e.target.value })}
            />
          </label>
        </div>

        <SettingsField label={s.actionOnClickLabel}>
          <ChoiceGroup<ActionType>
            label={s.actionOnClickLabel}
            value={draft.action}
            options={[
              { value: 'url', label: s.actionWebUrl },
              { value: 'openDir', label: s.actionOpenDir },
              { value: 'modal', label: s.actionModal },
            ]}
            onChange={(action) => update({ action })}
          />
          {draft.action === 'openDir' ? (
            <ChoiceGroup
              label={s.actionOpenDir}
              value={draft.folder}
              options={[
                { value: '{modsDir}', label: s.folderMods },
                { value: '{instanceDir}', label: s.folderInstance },
                { value: '{logsDir}', label: s.folderLogs },
              ]}
              onChange={(folder) => update({ folder })}
            />
          ) : (
            <input
              type="url"
              className="ui-input"
              aria-label={s.linkLabel}
              placeholder={draft.action === 'url' ? s.linkPlaceholder : s.optionalLinkPlaceholder}
              value={draft.link}
              onChange={(e) => update({ link: e.target.value })}
            />
          )}
        </SettingsField>

        <SettingsField label={s.buttonIconLabel}>
          {ICON_OPTIONS.map(({ id, Icon, name }) => (
            <button
              key={id}
              type="button"
              className="ui-icon-btn"
              aria-pressed={draft.icon === id}
              aria-label={s.iconNames[name]}
              title={s.iconNames[name]}
              onClick={() => update({ icon: id })}
            >
              <Icon size={18} />
            </button>
          ))}
        </SettingsField>

        <SettingsField label={s.buttonColorLabel}>
          {ACCENT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="swatch"
              aria-pressed={draft.color === preset.hex}
              aria-label={preset.name}
              title={preset.name}
              onClick={() => update({ color: preset.hex })}
            >
              <span className="swatch-color" style={{ background: preset.hex }} />
            </button>
          ))}
          <CustomColorPicker
            color={draft.color}
            selected={!ACCENT_PRESETS.some((preset) => preset.hex === draft.color)}
            onChange={(color) => update({ color })}
          />
        </SettingsField>

        <label className="ui-check">
          <input
            type="checkbox"
            className="papyrus-checkbox"
            checked={customizeAfter}
            onChange={(e) => setCustomizeAfter(e.target.checked)}
          />
          {s.customizeOnCreate}
        </label>

        <div className="settings-options">
          <button type="submit" className="ui-btn primary" disabled={!canCreate}>
            {s.createInstallBtn}
          </button>
          <button type="button" className="ui-btn quiet" onClick={onClose}>
            {s.cancelBtn}
          </button>
        </div>
      </SettingsBlock>
    </form>
  );
};

const ExtensionRow: React.FC<{ mod: LauncherModule; t: T }> = ({ mod, t }) => {
  const s = t.pluginsSdk;
  const enabled = useModuleStore((state) => state.enabledModuleIds.includes(mod.id));
  const toggleModule = useModuleStore((state) => state.toggleModule);
  const uninstallPlugin = useModuleStore((state) => state.uninstallPlugin);
  const openModuleModal = useModuleStore((state) => state.openModal);

  return (
    <li className={`ui-row ${enabled ? '' : 'is-disabled'}`}>
      <span className="ui-row-thumb">{mod.slots.dockButton?.icon ?? <Puzzle size={18} />}</span>
      <div className="ui-row-text">
        <h4>{mod.name}</h4>
        <p>{mod.description}</p>
      </div>
      {!mod.isCustom && <span className="ui-row-meta">v{mod.version}</span>}
      <div className="ui-row-actions">
        {mod.slots.modal && enabled && (
          <button type="button" className="ui-btn quiet" onClick={() => openModuleModal(mod.id)}>
            {s.openModal}
          </button>
        )}
        <button type="button" className="ui-btn quiet" onClick={() => toggleModule(mod.id)}>
          {enabled ? s.disable : s.enable}
        </button>
        {mod.slots.dockButton && (
          <button
            type="button"
            className="ui-icon-btn"
            title={s.customizeButton}
            aria-label={s.customizeButton}
            onClick={() => launcherActions.openButtonCustomizer(`mod:${mod.id}`)}
          >
            <Pencil size={18} />
          </button>
        )}
        {mod.isCustom && (
          <button
            type="button"
            className="ui-icon-btn danger"
            title={s.uninstall}
            aria-label={s.uninstall}
            onClick={() => uninstallPlugin(mod.id)}
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>
    </li>
  );
};

export const SettingsPluginSdkSection: React.FC = () => {
  const t = useT();
  const modules = useModuleStore((s) => s.modules);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    initializeBuiltinModules();
  }, []);

  return (
    <>
      {isCreating && <NewExtensionForm onClose={() => setIsCreating(false)} t={t} />}
      <SettingsBlock
        title={t.pluginsSdk.title}
        description={t.pluginsSdk.subtitle}
        action={
          !isCreating && (
            <button type="button" className="ui-btn" onClick={() => setIsCreating(true)}>
              <Plus size={18} />
              {t.pluginsSdk.newExtension}
            </button>
          )
        }
      >
        <ul className="ui-row-list">
          {modules.map((mod) => (
            <ExtensionRow key={mod.id} mod={mod} t={t} />
          ))}
        </ul>
      </SettingsBlock>
    </>
  );
};
