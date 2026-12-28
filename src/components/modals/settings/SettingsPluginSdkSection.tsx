import React, { useState, useEffect } from 'react';
import {
  Puzzle,
  Sparkles,
  Globe,
  MessageSquare,
  ShoppingBag,
  Compass,
  Folder,
  Gamepad2,
  Code,
  Check,
  Trash2,
  ExternalLink,
} from '../../icons';
import { useModuleStore, initializeBuiltinModules } from '../../../modules';
import { launcherActions, useT } from '../../../store/launcherStore';
import type { CustomPluginManifest } from '../../../modules/types';
import { uiText } from '../../../i18n/uiText';
import { DEFAULT_ACCENT, PLAY_GREEN } from '../../../config/accent';

const ICON_OPTIONS = [
  { id: 'globe', label: 'Web', icon: <Globe size={14} /> },
  { id: 'chat', get label() {
      return uiText().discordChat;
    }, icon: <MessageSquare size={14} /> },
  { id: 'store', get label() {
      return uiText().store;
    }, icon: <ShoppingBag size={14} /> },
  { id: 'compass', get label() {
      return uiText().map;
    }, icon: <Compass size={14} /> },
  { id: 'folder', get label() {
      return uiText().folder;
    }, icon: <Folder size={14} /> },
  { id: 'gamepad', get label() {
      return uiText().game;
    }, icon: <Gamepad2 size={14} /> },
  { id: 'sparkles', get label() {
      return uiText().special;
    }, icon: <Sparkles size={14} /> },
  { id: 'code', get label() {
      return uiText().code;
    }, icon: <Code size={14} /> },
  { id: 'puzzle', get label() {
      return uiText().module;
    }, icon: <Puzzle size={14} /> },
];

const COLOR_PRESETS = [
  { get label() {
      return uiText().cyan;
    }, value: DEFAULT_ACCENT },
  { get label() {
      return uiText().blue;
    }, value: '#5b9dff' },
  { get label() {
      return uiText().purple;
    }, value: '#a855f7' },
  { get label() {
      return uiText().green;
    }, value: PLAY_GREEN },
  { get label() {
      return uiText().amber;
    }, value: '#f59e0b' },
  { get label() {
      return uiText().pink;
    }, value: '#ec4899' },
];

export const SettingsPluginSdkSection: React.FC = () => {
  const t = useT();
  const modules = useModuleStore((s) => s.modules);
  const enabledModuleIds = useModuleStore((s) => s.enabledModuleIds);
  const installPlugin = useModuleStore((s) => s.installPlugin);
  const uninstallPlugin = useModuleStore((s) => s.uninstallPlugin);
  const toggleModule = useModuleStore((s) => s.toggleModule);
  const isModuleEnabled = useModuleStore((s) => s.isModuleEnabled);
  const openModuleModal = useModuleStore((s) => s.openModal);

  useEffect(() => {
    initializeBuiltinModules();
  }, []);

  const [showAddExtension, setShowAddExtension] = useState(false);
  const [newExtensionName, setNewExtensionName] = useState('');
  const [newExtensionDesc, setNewExtensionDesc] = useState('');
  const [newExtensionIcon, setNewExtensionIcon] = useState('globe');
  const [newExtensionActionType, setNewExtensionActionType] = useState<'url' | 'openDir' | 'modal'>(
    'url',
  );
  const [newExtensionTarget, setNewExtensionTarget] = useState('https://');
  const [newExtensionColor, setNewExtensionColor] = useState(DEFAULT_ACCENT);
  const [openCustomizerAfterCreate, setOpenCustomizerAfterCreate] = useState(false);

  const handleCreateExtension = () => {
    if (!newExtensionName.trim()) return;

    const pluginId = `custom.${Date.now()}`;
    const name = newExtensionName.trim();
    const desc = newExtensionDesc.trim() || 'Personalizada';
    const resolveTarget = () => {
      if (newExtensionActionType === 'openDir') {
        return newExtensionTarget.startsWith('{') ? newExtensionTarget : '{modsDir}';
      }
      return newExtensionTarget.trim() || 'https://';
    };
    const target = resolveTarget();

    const manifest: CustomPluginManifest = {
      id: pluginId,
      name,
      version: '1.0.0',
      description: desc,
      author: 'Usuario',
      category: 'tools',
      accentColor: newExtensionColor,
      slots: {
        dockButton: {
          label: name,
          tooltip: desc,
          iconName: newExtensionIcon,
          defaultColor: newExtensionColor,
          actionType: newExtensionActionType,
          actionTarget: target,
        },
        modal:
          newExtensionActionType === 'modal'
            ? {
                title: name,
                description: desc,
                externalUrl: target.startsWith('http') ? target : undefined,
              }
            : undefined,
      },
    };

    installPlugin(manifest);

    // Reset Form
    setNewExtensionName('');
    setNewExtensionDesc('');
    setNewExtensionTarget('https://');
    setShowAddExtension(false);

    // Si el usuario quiere personalizar forma y efectos inmediatamente
    if (openCustomizerAfterCreate) {
      launcherActions.openButtonCustomizer(`mod:${pluginId}`);
    }
  };

  const enabledSet = new Set(enabledModuleIds);

  return (
    <div
      className="settings-section"
      style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '16px' }}
    >
      <div className="settings-section-header">
        <span
          className="settings-label-title"
        >
          {t.pluginsSdk.title}
        </span>
        <button
          type="button"
          onClick={() => setShowAddExtension(!showAddExtension)}
          className="settings-action-btn"
          style={{ padding: '3px 8px', fontSize: '11px' }}
        >
          {showAddExtension ? t.pluginsSdk.cancelBtn : t.pluginsSdk.addExtensionBtn}
        </button>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: 'rgba(248, 250, 252, 0.6)',
            fontFamily: 'var(--app-font-family)',
          }}
        >
          {t.pluginsSdk.activeOfTotal
            .replace('{active}', String(modules.filter((m) => isModuleEnabled(m.id)).length))
            .replace('{total}', String(modules.length))}
        </span>
      </div>

      <p className="settings-desc">
        {t.pluginsSdk.subtitle}
      </p>

      {/* Panel Avanzado para Crear Extensiones */}
      {showAddExtension && (
        <div
          style={{
            padding: '16px',
            borderRadius: '12px',
            background: 'rgba(var(--accent-rgb), 0.09)',
            border: '1px solid rgba(var(--accent-rgb), 0.35)',
            marginBottom: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <label
              htmlFor="settings-new-extension-name"
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--accent-text)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Sparkles size={14} />
              <span>{t.pluginsSdk.installExtensionTitle}</span>
            </label>
            <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.5)' }}>
              {t.pluginsSdk.createButtonSubtitle}
            </span>
          </div>

          {/* Nombre y Descripción */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                {t.pluginsSdk.buttonNameLabel}
              </span>
              <input
                id="settings-new-extension-name"
                type="text"
                placeholder={t.pluginsSdk.buttonNamePlaceholder}
                value={newExtensionName}
                onChange={(e) => setNewExtensionName(e.target.value)}
                className="login-text-input"
                style={{
                  width: '100%',
                  height: '34px',
                  paddingLeft: '10px',
                  background: 'rgba(5, 9, 14, 0.75)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '6px',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                {t.pluginsSdk.buttonDescLabel}
              </span>
              <input
                type="text"
                placeholder={t.pluginsSdk.buttonDescPlaceholder}
                value={newExtensionDesc}
                onChange={(e) => setNewExtensionDesc(e.target.value)}
                className="login-text-input"
                style={{
                  width: '100%',
                  height: '34px',
                  paddingLeft: '10px',
                  background: 'rgba(5, 9, 14, 0.75)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '6px',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          {/* Selector de Icono */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {t.pluginsSdk.buttonIconLabel}
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {ICON_OPTIONS.map((opt) => {
                const isSelected = newExtensionIcon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewExtensionIcon(opt.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: isSelected
                        ? '1px solid var(--accent-primary)'
                        : '1px solid rgba(255, 255, 255, 0.1)',
                      background: isSelected
                        ? 'rgba(var(--accent-rgb), 0.25)'
                        : 'rgba(255, 255, 255, 0.04)',
                      color: isSelected ? 'var(--accent-text)' : 'var(--text-secondary)',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
                    }}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Acción al pulsar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {t.pluginsSdk.actionOnClickLabel}
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              {[
                { id: 'url', label: t.pluginsSdk.actionWebUrl },
                { id: 'openDir', label: t.pluginsSdk.actionOpenDir },
                { id: 'modal', label: t.pluginsSdk.actionModal },
              ].map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    setNewExtensionActionType(act.id as 'url' | 'openDir' | 'modal');
                    if (act.id === 'openDir') setNewExtensionTarget('{modsDir}');
                    if (act.id === 'url') setNewExtensionTarget('https://');
                  }}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: '6px',
                    border:
                      newExtensionActionType === act.id
                        ? '1px solid var(--accent-primary)'
                        : '1px solid rgba(255, 255, 255, 0.1)',
                    background:
                      newExtensionActionType === act.id
                        ? 'rgba(var(--accent-rgb), 0.2)'
                        : 'rgba(255, 255, 255, 0.04)',
                    color: newExtensionActionType === act.id ? 'var(--accent-text)' : 'var(--text-secondary)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {act.label}
                </button>
              ))}
            </div>

            {/* Input según tipo de acción */}
            {newExtensionActionType === 'url' && (
              <input
                type="url"
                placeholder={t.ui.exampleLink}
                value={newExtensionTarget}
                onChange={(e) => setNewExtensionTarget(e.target.value)}
                className="login-text-input"
                style={{
                  width: '100%',
                  height: '32px',
                  paddingLeft: '10px',
                  background: 'rgba(5, 9, 14, 0.75)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '6px',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
              />
            )}

            {newExtensionActionType === 'openDir' && (
              <div style={{ display: 'flex', gap: '6px' }}>
                {[
                  { id: '{modsDir}', label: t.pluginsSdk.folderMods },
                  { id: '{instanceDir}', label: t.pluginsSdk.folderInstance },
                  { id: '{logsDir}', label: t.pluginsSdk.folderLogs },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setNewExtensionTarget(d.id)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '5px',
                      border:
                        newExtensionTarget === d.id
                          ? '1px solid var(--accent-primary)'
                          : '1px solid rgba(255, 255, 255, 0.1)',
                      background:
                        newExtensionTarget === d.id
                          ? 'rgba(var(--accent-rgb), 0.2)'
                          : 'rgba(255, 255, 255, 0.04)',
                      color: newExtensionTarget === d.id ? 'var(--accent-text)' : 'var(--text-secondary)',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Color del botón & Checkbox para abrir personalizador */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              paddingTop: '4px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                {t.pluginsSdk.buttonColorLabel}
              </span>
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setNewExtensionColor(c.value)}
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: c.value,
                    border:
                      newExtensionColor === c.value
                        ? '2px solid #ffffff'
                        : '1px solid rgba(255, 255, 255, 0.2)',
                    boxShadow: newExtensionColor === c.value ? `none` : 'none',
                    cursor: 'pointer',
                  }}
                  title={c.label}
                />
              ))}
            </div>

            <label
              htmlFor="settings-customizer-dock-checkbox"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11px',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <input
                id="settings-customizer-dock-checkbox"
                type="checkbox"
                checked={openCustomizerAfterCreate}
                onChange={(e) => setOpenCustomizerAfterCreate(e.target.checked)}
                style={{ accentColor: 'var(--accent-primary)' }}
              />
              <span>{t.pluginsSdk.customizeOnCreate}</span>
            </label>
          </div>

          <button
            type="button"
            onClick={handleCreateExtension}
            className="settings-action-btn primary"
            style={{
              alignSelf: 'flex-start',
              fontSize: '12px',
              padding: '6px 14px',
              marginTop: '4px',
              background: 'var(--accent-primary)',
              color: 'var(--on-accent)',
              fontWeight: 600,
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.35)',
            }}
          >
            {t.pluginsSdk.createInstallBtn}
          </button>
        </div>
      )}

      {/* Lista de Módulos & Extensiones */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {modules.map((mod) => {
          const enabled = enabledSet.has(mod.id);
          const modAccent = mod.accentColor ?? mod.slots.dockButton?.defaultColor ?? DEFAULT_ACCENT;
          const hasModal = Boolean(mod.slots.modal);

          return (
            <div
              key={mod.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                padding: '12px 14px',
                borderRadius: '10px',
                background: enabled ? 'rgba(255, 255, 255, 0.035)' : 'rgba(255, 255, 255, 0.015)',
                border: enabled
                  ? `1px solid ${modAccent}44`
                  : '1px solid rgba(255, 255, 255, 0.06)',
                transition: 'border-color 0.2s ease, background-color 0.2s ease',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: `${modAccent}18`,
                      border: `1px solid ${modAccent}33`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: modAccent,
                      flexShrink: 0,
                    }}
                  >
                    <Puzzle size={16} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: enabled ? 'var(--text-primary)' : 'rgba(248, 250, 252, 0.6)',
                        }}
                      >
                        {mod.name}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          background: 'rgba(255, 255, 255, 0.06)',
                          color: 'rgba(248, 250, 252, 0.5)',
                          fontWeight: 600,
                        }}
                      >
                        v{mod.version}
                      </span>
                      {mod.author && (
                        <span style={{ fontSize: '11px', color: 'rgba(248, 250, 252, 0.4)' }}>
                          {t.pluginsSdk.byAuthor.replace('{author}', mod.author)}
                        </span>
                      )}
                    </div>
                    <p
                      style={{
                        fontSize: '11px',
                        color: 'rgba(248, 250, 252, 0.55)',
                        margin: '2px 0 0 0',
                        lineHeight: 1.35,
                      }}
                    >
                      {mod.description}
                    </p>
                  </div>
                </div>

                {/* Acciones de la Extensión */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  {/* Botón Personalizar Forma/Dimensiones/FX del Botón en Dock */}
                  {mod.slots.dockButton && (
                    <button
                      type="button"
                      onClick={() => launcherActions.openButtonCustomizer(`mod:${mod.id}`)}
                      style={{
                        padding: '5px 9px',
                        borderRadius: '6px',
                        border: '1px solid rgba(var(--accent-rgb), 0.35)',
                        background: 'rgba(var(--accent-rgb), 0.1)',
                        color: 'var(--accent-text)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
                      }}
                      title={t.ui.dockCustomizeHint}
                    >
                      <Sparkles size={11} />
                      <span>{t.pluginsSdk.customizeButton}</span>
                    </button>
                  )}

                  {hasModal && enabled && (
                    <button
                      type="button"
                      onClick={() => openModuleModal(mod.id)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${modAccent}55`,
                        background: `${modAccent}15`,
                        color: modAccent,
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <span>{t.pluginsSdk.openModal}</span>
                      <ExternalLink size={11} />
                    </button>
                  )}

                  {/* Conmutador Habilitado / Deshabilitado */}
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: '6px',
                      border: enabled
                        ? `1px solid ${modAccent}66`
                        : '1px solid rgba(255, 255, 255, 0.1)',
                      background: enabled ? `${modAccent}25` : 'rgba(255, 255, 255, 0.04)',
                      color: enabled ? 'var(--text-primary)' : 'rgba(248, 250, 252, 0.5)',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    {enabled ? (
                      <>
                        <Check size={12} color={modAccent} />
                        {t.pluginsSdk.enabled}
                      </>
                    ) : (
                      t.pluginsSdk.disabled
                    )}
                  </button>

                  {/* Desinstalar si es Custom */}
                  {mod.isCustom && (
                    <button
                      type="button"
                      onClick={() => uninstallPlugin(mod.id)}
                      style={{
                        padding: '5px 8px',
                        borderRadius: '6px',
                        border: '1px solid rgba(var(--danger-rgb), 0.3)',
                        background: 'rgba(var(--danger-rgb), 0.1)',
                        color: 'var(--danger)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      title={t.ui.uninstallExtension}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Tags informativos */}
              <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
                {mod.slots.dockButton && (
                  <span
                    style={{
                      fontSize: '11px',
                      padding: '1px 5px',
                      borderRadius: '3px',
                      background: 'rgba(var(--accent-rgb), 0.14)',
                      color: 'var(--accent-text)',
                      border: '1px solid rgba(var(--accent-rgb), 0.3)',
                    }}
                  >
                    {t.ui.integratedDock}
                  </span>
                )}
                {mod.slots.modal && (
                  <span
                    style={{
                      fontSize: '11px',
                      padding: '1px 5px',
                      borderRadius: '3px',
                      background: 'rgba(168, 85, 247, 0.1)',
                      color: '#a855f7',
                      border: '1px solid rgba(168, 85, 247, 0.2)',
                    }}
                  >
                    {t.ui.modalTool}
                  </span>
                )}
                {mod.isCustom && (
                  <span
                    style={{
                      fontSize: '11px',
                      padding: '1px 5px',
                      borderRadius: '3px',
                      background: 'rgba(var(--accent-rgb), 0.1)',
                      color: 'var(--accent-text)',
                      border: '1px solid rgba(var(--accent-rgb), 0.2)',
                    }}
                  >
                    {t.ui.customKind}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
