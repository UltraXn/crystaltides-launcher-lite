import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Layers,
  FolderOpen,
  Trash2,
  CheckCircle2,
  Play,
  Sparkles,
  Shield,
  Flame,
  Sword,
  Box,
  Feather,
  Compass,
  Globe,
  Copy,
  HardDrive,
  Check,
  FolderDown,
  Pencil,
} from 'lucide-react';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../../store/launcherStore';
import { GameInstance, resolveInstanceGameDir } from '../../services/instanceService';
import {
  openInstanceDirectory,
  listMods,
  toggleMod,
  deleteMod,
  LocalModInfo,
} from '../../services/modService';
import {
  fetchVanillaVersions,
  fetchInstalledLocalVersions,
  resolveBaseMinecraftVersion,
} from '../../services/minecraftMetadataService';
import { extractLoaderVersionFromCompound } from '../../utils/settingsUtils';
import {
  listSingleplayerSaves,
  readServersDat,
  saveServersDat,
  SingleplayerSaveInfo,
  ServerEntry,
} from '../../services/nbtService';
import { InstancesCreateTab } from './InstancesCreateTab';
import { InstancesImportTab } from './InstancesImportTab';
import { LoaderIconBadge, LoaderLogo } from '../common/LoaderIcons';
import { getGameTypeBadge } from '../../utils/instanceUtils';

const getIconComponent = (iconName: string) => {
  switch (iconName) {
    case 'crystal':
      return <Sparkles style={{ width: '22px', height: '22px', color: '#16A085' }} />;
    case 'sword':
      return <Sword style={{ width: '22px', height: '22px', color: '#f59e0b' }} />;
    case 'feather':
      return <Feather style={{ width: '22px', height: '22px', color: '#ec4899' }} />;
    case 'flame':
      return <Flame style={{ width: '22px', height: '22px', color: '#ef4444' }} />;
    case 'shield':
      return <Shield style={{ width: '22px', height: '22px', color: '#8b5cf6' }} />;
    case 'cube':
    default:
      return <Box style={{ width: '22px', height: '22px', color: '#22c55e' }} />;
  }
};

const renderScreenResolutionTag = (inst: GameInstance) => {
  if (inst.fullscreen) {
    return (
      <span
        style={{
          fontSize: '10px',
          padding: '1px 5px',
          borderRadius: '4px',
          background: 'rgba(168, 85, 247, 0.15)',
          color: '#c084fc',
          fontWeight: 600,
        }}
      >
        Fullscreen
      </span>
    );
  }
  if (inst.resolutionWidth && inst.resolutionHeight) {
    return (
      <span
        style={{
          fontSize: '10px',
          padding: '1px 5px',
          borderRadius: '4px',
          background: 'rgba(56, 189, 248, 0.15)',
          color: '#38bdf8',
          fontWeight: 600,
        }}
      >
        {inst.resolutionWidth}×{inst.resolutionHeight}
      </span>
    );
  }
  return null;
};

interface InstanceTabDataResult {
  saves?: SingleplayerSaveInfo[];
  servers?: ServerEntry[];
  mods?: LocalModInfo[];
}

const loadInstanceTabData = async (
  tab: 'saves' | 'servers' | 'mods',
  activeInst: GameInstance,
): Promise<InstanceTabDataResult> => {
  const dir = await resolveInstanceGameDir(activeInst);
  switch (tab) {
    case 'saves':
      return { saves: await listSingleplayerSaves(dir) };
    case 'servers':
      return { servers: await readServersDat(dir) };
    case 'mods':
      return { mods: await listMods(dir) };
  }
};

const getInstanceVersionTitle = (inst: GameInstance): string => {
  const lVer =
    extractLoaderVersionFromCompound(inst.mcVersion, inst.loaderType) ??
    inst.loaderVersion;
  const versionSuffix = lVer ? ` (${lVer})` : '';
  return `${inst.mcVersion} • ${inst.loaderType.toUpperCase()}${versionSuffix}`;
};

const formatInstanceVersionLabel = (inst: GameInstance): string => {
  const cleanMc = resolveBaseMinecraftVersion(inst.mcVersion);
  const lType = inst.loaderType.toUpperCase();
  const lVer =
    extractLoaderVersionFromCompound(inst.mcVersion, inst.loaderType) ??
    inst.loaderVersion;
  if (lVer && lType !== 'VANILLA') {
    return `${cleanMc} • ${lType} (${lVer})`;
  }
  return `${cleanMc} • ${lType}`;
};

const persistServersList = async (
  activeInst: GameInstance | undefined,
  updatedServers: ServerEntry[],
  setSaving: (saving: boolean) => void,
): Promise<void> => {
  if (!activeInst) return;
  try {
    setSaving(true);
    const dir = await resolveInstanceGameDir(activeInst);
    await saveServersDat(dir, updatedServers);
  } catch (err) {
    console.error('[InstancesModal] Error guardando servidor:', err);
  } finally {
    setSaving(false);
  }
};

const executeModAction = async (
  activeInst: GameInstance | undefined,
  action: (dir: string) => Promise<void>,
  errorMsg: string,
  onDone?: () => void,
): Promise<void> => {
  if (!activeInst) return;
  try {
    const dir = await resolveInstanceGameDir(activeInst);
    await action(dir);
    onDone?.();
  } catch (err) {
    console.warn(`[InstancesModal] ${errorMsg}:`, err);
  }
};

const openInstanceFolderSafely = async (inst: GameInstance | undefined): Promise<void> => {
  if (!inst) return;
  try {
    const dir = await resolveInstanceGameDir(inst);
    await openInstanceDirectory(dir);
  } catch (e) {
    console.warn('Error opening folder:', e);
  }
};

const loadCombinedVersions = async (): Promise<string[]> => {
  const [vanillaVers, localVers] = await Promise.all([
    fetchVanillaVersions(false),
    fetchInstalledLocalVersions(),
  ]);
  return Array.from(new Set([...localVers, ...vanillaVers]));
};

export const InstancesModal: React.FC = () => {
  const t = useT();
  const activeModal = useLauncherStore((s: LauncherState) => s.activeModal);
  const instances = useLauncherStore((s: LauncherState) => s.instances);
  const activeInstanceId = useLauncherStore((s: LauncherState) => s.activeInstanceId);
  const launchStatus = useLauncherStore((s: LauncherState) => s.launch.status);

  const [activeTab, setActiveTab] = useState<
    'list' | 'create' | 'saves' | 'servers' | 'mods' | 'import' | 'edit'
  >('list');
  const [editingInstance, setEditingInstance] = useState<GameInstance | null>(null);
  const [availableVersions, setAvailableVersions] = useState<string[]>([]);
  const [localSaves, setLocalSaves] = useState<SingleplayerSaveInfo[]>([]);
  const [savedServers, setSavedServers] = useState<ServerEntry[]>([]);
  const [copiedServerIp, setCopiedServerIp] = useState<string | null>(null);
  const [loadingNbt, setLoadingNbt] = useState(false);
  const [localMods, setLocalMods] = useState<LocalModInfo[]>([]);
  const [loadingMods, setLoadingMods] = useState(false);
  const [newServerName, setNewServerName] = useState('');
  const [newServerIp, setNewServerIp] = useState('');
  const [savingServers, setSavingServers] = useState(false);
  const [deletingInstance, setDeletingInstance] = useState<{ id: string; name: string } | null>(
    null,
  );

  // Carga reactiva de mundos locales, servidores y mods cuando se seleccionan sus pestañas
  useEffect(() => {
    let isCancelled = false;
    if (activeModal !== 'instances') return;
    if (activeTab !== 'saves' && activeTab !== 'servers' && activeTab !== 'mods') return;

    const activeInst = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
    if (!activeInst) return;

    const isModsTab = activeTab === 'mods';
    setLoadingMods(isModsTab);
    setLoadingNbt(!isModsTab);

    loadInstanceTabData(activeTab, activeInst)
      .then((res) => {
        if (isCancelled) return;
        if (res.saves) setLocalSaves(res.saves);
        if (res.servers) setSavedServers(res.servers);
        if (res.mods) setLocalMods(res.mods);
      })
      .catch((err) => {
        if (!isCancelled) console.warn('[InstancesModal] Error leyendo datos:', err);
      })
      .finally(() => {
        if (!isCancelled) {
          setLoadingNbt(false);
          setLoadingMods(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [activeModal, activeTab, activeInstanceId, instances]);

  const reloadMods = async () => {
    const activeInst = instances.find((i) => i.id === activeInstanceId) || instances[0];
    if (!activeInst) return;
    try {
      setLoadingMods(true);
      const dir = await resolveInstanceGameDir(activeInst);
      const m = await listMods(dir);
      setLocalMods(m);
    } catch (err) {
      console.warn('[InstancesModal] Error recargando mods:', err);
    } finally {
      setLoadingMods(false);
    }
  };

  const handleToggleMod = (mod: LocalModInfo) => {
    const activeInst = instances.find((i) => i.id === activeInstanceId) || instances[0];
    void executeModAction(
      activeInst,
      (dir) => toggleMod(dir, mod.filename, !mod.enabled),
      'Error cambiando estado del mod',
      () => void reloadMods(),
    );
  };

  const handleDeleteMod = (filename: string) => {
    const activeInst = instances.find((i) => i.id === activeInstanceId) || instances[0];
    void executeModAction(
      activeInst,
      (dir) => deleteMod(dir, filename),
      'Error eliminando mod',
      () => void reloadMods(),
    );
  };

  const handleOpenModsFolder = () => {
    const activeInst = instances.find((i) => i.id === activeInstanceId) || instances[0];
    void openInstanceFolderSafely(activeInst);
  };

  const handleAddServer = async (e?: React.FormEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();
    const trimmedName = newServerName.trim();
    const trimmedIp = newServerIp.trim();
    if (!trimmedName || !trimmedIp) return;

    const activeInst = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
    const updated = [...savedServers, { name: trimmedName, ip: trimmedIp }];
    setSavedServers(updated);
    setNewServerName('');
    setNewServerIp('');
    await persistServersList(activeInst, updated, setSavingServers);
  };

  const handleDeleteServer = async (indexToDelete: number) => {
    const activeInst = instances.find((i) => i.id === activeInstanceId) || instances[0];
    const updated = savedServers.filter((_, idx) => idx !== indexToDelete);
    setSavedServers(updated);
    await persistServersList(activeInst, updated, setSavingServers);
  };

  useEffect(() => {
    if (activeModal !== 'instances') return;
    loadCombinedVersions()
      .then((combined) => {
        if (combined.length > 0) {
          setAvailableVersions(combined);
        }
      })
      .catch((err) => {
        console.warn('[InstancesModal] Error cargando versiones:', err);
      });
  }, [activeModal]);

  if (activeModal !== 'instances') return null;

  const handleSelectInstance = (id: string) => {
    launcherActions.selectInstance(id);
  };

  const handleOpenFolder = (inst: GameInstance) => {
    void openInstanceFolderSafely(inst);
  };

  const handleDelete = (id: string, name: string) => {
    setDeletingInstance({ id, name });
  };

  return (
    <div className="papyrus-modal-overlay">
      <button
        type="button"
        aria-label={t.settings.close}
        tabIndex={-1}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          background: 'transparent',
          cursor: 'default',
        }}
        onClick={launcherActions.closeModal}
      />
      <dialog
        open
        className="papyrus-settings-card instances-modal-dialog"
        style={{
          width: '940px',
          maxWidth: '95vw',
          height: '88vh',
          maxHeight: '88vh',
          minHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          color: 'inherit',
          margin: 0,
          overflow: 'hidden',
          boxSizing: 'border-box',
          padding: 0,
        }}
        aria-labelledby="instances-modal-title"
      >
        {/* Header Fijo / Sticky */}
        <div
          className="instances-header-block"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ minWidth: '220px', flex: '1 1 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Layers style={{ width: '22px', height: '22px', color: '#16A085', flexShrink: 0 }} />
              <h2 id="instances-modal-title" className="settings-main-title" style={{ margin: 0 }}>
                {t.instances.title}
              </h2>
            </div>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#94a3b8' }}>
              {t.instances.subtitle}
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexShrink: 0,
              flexWrap: 'wrap',
            }}
          >
            {/* View Switcher Tabs */}
            <div
              style={{
                display: 'flex',
                background: 'rgba(20, 37, 62, 0.55)',
                border: '1px solid rgba(21, 61, 76, 0.4)',
                borderRadius: '10px',
                padding: '3px',
                gap: '2px',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setEditingInstance(null);
                  setActiveTab('list');
                }}
                className={`instance-tab-btn ${activeTab === 'list' ? 'is-active' : ''}`}
              >
                {t.instances.tabInstances} ({instances.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingInstance(null);
                  setActiveTab('saves');
                }}
                className={`instance-tab-btn ${activeTab === 'saves' ? 'is-active' : ''}`}
              >
                <Compass style={{ width: '13px', height: '13px' }} />
                {t.instances.tabWorlds}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingInstance(null);
                  setActiveTab('servers');
                }}
                className={`instance-tab-btn ${activeTab === 'servers' ? 'is-active' : ''}`}
              >
                <Globe style={{ width: '13px', height: '13px' }} />
                {t.instances.tabServers}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingInstance(null);
                  setActiveTab('mods');
                }}
                className={`instance-tab-btn ${activeTab === 'mods' ? 'is-active' : ''}`}
              >
                <Box style={{ width: '13px', height: '13px' }} />
                {t.instances.tabMods}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingInstance(null);
                  setActiveTab('create');
                }}
                className={`instance-tab-btn ${activeTab === 'create' ? 'is-active' : ''}`}
              >
                <Plus style={{ width: '13px', height: '13px' }} />
                {t.instances.tabNew}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingInstance(null);
                  setActiveTab('import');
                }}
                className={`instance-tab-btn ${activeTab === 'import' ? 'is-active' : ''}`}
              >
                <FolderDown style={{ width: '13px', height: '13px' }} />
                {t.instances.tabImport}
              </button>
              {activeTab === 'edit' && (
                <button
                  type="button"
                  className="instance-tab-btn is-active"
                  style={{ cursor: 'default' }}
                >
                  <Pencil style={{ width: '13px', height: '13px' }} />
                  {t.instances.editTitle}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={launcherActions.closeModal}
              className="settings-card-close"
              title={t.settings.close}
              aria-label={t.settings.close}
            >
              <X style={{ width: '16px', height: '16px' }} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        {activeTab === 'list' && (
          <div
            className="instances-grid-scroll"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))',
              gap: '14px',
              overflowY: 'auto',
              overflowX: 'hidden',
              flex: 1,
              minHeight: 0,
              alignContent: 'start',
              padding: '18px 26px 24px 26px',
              boxSizing: 'border-box',
              width: '100%',
            }}
          >
            {instances.map((inst, index) => {
              const isActive = inst.id === activeInstanceId;
              return (
                <div
                  key={inst.id}
                  className={`instance-card ${isActive ? 'is-active' : ''}`}
                  style={{
                    animation: 'instanceCardEntrance 0.22s cubic-bezier(0.16, 1, 0.3, 1) backwards',
                    animationDelay: `${Math.min(index * 40, 240)}ms`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                      minWidth: 0,
                      width: '100%',
                    }}
                  >
                    <div className="instance-icon-box" style={{ position: 'relative' }}>
                      {getIconComponent(inst.icon)}
                      <span
                        style={{
                          position: 'absolute',
                          bottom: '-3px',
                          right: '-3px',
                          filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))',
                        }}
                      >
                        <LoaderIconBadge type={inst.loaderType} size={15} />
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        minWidth: 0,
                        flex: 1,
                        gap: '5px',
                      }}
                    >
                      {/* Top Row: Title & Badges */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: '8px',
                          width: '100%',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            minWidth: 0,
                            flex: 1,
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 600,
                              fontSize: '14px',
                              color: '#f8fafc',
                              wordBreak: 'break-word',
                              lineHeight: '1.25',
                              letterSpacing: '-0.01em',
                            }}
                            title={inst.name}
                          >
                            {inst.name}
                          </span>
                          {inst.isOfficial && (
                            <span
                              style={{
                                fontSize: '10px',
                                textTransform: 'uppercase',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                background: 'rgba(21, 111, 105, 0.16)',
                                color: '#16A085',
                                fontWeight: 700,
                                flexShrink: 0,
                                letterSpacing: '0.04em',
                              }}
                            >
                              {t.instances.officialTag}
                            </span>
                          )}
                        </div>

                        {isActive && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              fontSize: '10.5px',
                              color: '#16A085',
                              fontWeight: 700,
                              background: 'rgba(21, 111, 105, 0.16)',
                              border: '1px solid rgba(22, 160, 133, 0.35)',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              flexShrink: 0,
                              letterSpacing: '0.04em',
                            }}
                          >
                            <LoaderLogo type={inst.loaderType} size={12} />
                            <CheckCircle2 style={{ width: '12px', height: '12px' }} />
                            {t.instances.activeTag}
                          </span>
                        )}
                      </div>

                      {/* Bottom Row: Subtitle across the entire remaining width */}
                      <div
                        style={{
                          fontSize: '11.5px',
                          color: '#94a3b8',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          minWidth: 0,
                          width: '100%',
                          flexWrap: 'wrap',
                        }}
                        title={getInstanceVersionTitle(inst)}
                      >
                        <span>{formatInstanceVersionLabel(inst)}</span>
                        {renderScreenResolutionTag(inst)}
                      </div>
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: '10px',
                      borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                      gap: '8px',
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        minWidth: 0,
                        flexShrink: 0,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenFolder(inst)}
                        title={t.instances.openFolder}
                        className="instance-action-btn"
                      >
                        <FolderOpen style={{ width: '13px', height: '13px', flexShrink: 0 }} />
                        <span>{t.instances.folder}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingInstance(inst);
                          setActiveTab('edit');
                        }}
                        title={t.instances.edit}
                        className="instance-action-btn edit"
                      >
                        <Pencil style={{ width: '12px', height: '12px', flexShrink: 0 }} />
                        <span>{t.instances.edit}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => launcherActions.duplicateInstance(inst.id)}
                        title={t.instances.duplicate}
                        className="instance-action-btn"
                      >
                        <Copy style={{ width: '12px', height: '12px', flexShrink: 0 }} />
                        <span>{t.instances.duplicate}</span>
                      </button>

                      {!inst.isOfficial && (
                        <button
                          type="button"
                          onClick={() => handleDelete(inst.id, inst.name)}
                          title={t.instances.delete}
                          className="instance-action-btn delete"
                        >
                          <Trash2 style={{ width: '13px', height: '13px' }} />
                        </button>
                      )}
                    </div>

                    {!isActive ? (
                      <button
                        type="button"
                        onClick={() => handleSelectInstance(inst.id)}
                        className="instance-select-btn"
                      >
                        {t.instances.selectInstance}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          launcherActions.closeModal();
                          if (launchStatus === 'IDLE') {
                            launcherActions.startLaunchFlow();
                          }
                        }}
                        className="instance-play-btn"
                      >
                        <Play style={{ width: '11px', height: '11px', fill: '#ffffff' }} />
                        {t.instances.play}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab: Crear Instancia */}
        {activeTab === 'create' && (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              padding: '18px 26px 24px 26px',
              boxSizing: 'border-box',
            }}
          >
            <InstancesCreateTab
              availableVersions={availableVersions}
              onCancel={() => setActiveTab('list')}
              t={t}
            />
          </div>
        )}

        {/* Tab: Editar Instancia */}
        {activeTab === 'edit' && editingInstance && (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              padding: '18px 26px 24px 26px',
              boxSizing: 'border-box',
            }}
          >
            <InstancesCreateTab
              availableVersions={availableVersions}
              initialInstance={
                instances.find((i) => i.id === editingInstance.id) ?? editingInstance
              }
              onCancel={() => {
                setEditingInstance(null);
                setActiveTab('list');
              }}
              onSubmitSuccess={() => {
                setEditingInstance(null);
                setActiveTab('list');
              }}
              t={t}
            />
          </div>
        )}

        {/* Tab: Importar Instancia */}
        {activeTab === 'import' && (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              padding: '18px 26px 24px 26px',
              boxSizing: 'border-box',
            }}
          >
            <InstancesImportTab onImportSuccess={() => setActiveTab('list')} />
          </div>
        )}

        {/* Tab: Mundos Locales (Rust NBT Level.dat Engine) */}
        {activeTab === 'saves' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              flex: 1,
              minHeight: 0,
              padding: '18px 26px 24px 26px',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                {t.instances.savesSubtitle}
              </p>
              {loadingNbt && (
                <span
                  style={{
                    fontSize: '12px',
                    color: '#16A085',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <HardDrive size={14} /> {t.instances.parsingLevelDat}
                </span>
              )}
            </div>

            {localSaves.length === 0 && !loadingNbt ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '50px 20px',
                  color: '#64748b',
                  background: 'rgba(255,255,255,0.02)',
                  borderRadius: '12px',
                  border: '1px dashed rgba(255,255,255,0.08)',
                }}
              >
                <Compass size={32} style={{ marginBottom: '10px', opacity: 0.5 }} />
                <p style={{ margin: 0, fontSize: '13px' }}>{t.instances.noSavesFound}</p>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
                  gap: '12px',
                  overflowY: 'auto',
                  flex: 1,
                  minHeight: 0,
                  alignContent: 'start',
                  paddingRight: '6px',
                }}
              >
                {localSaves.map((save, idx) => (
                  <div
                    key={save.folder_name}
                    className="instance-subitem-card"
                    style={{
                      display: 'flex',
                      gap: '12px',
                      alignItems: 'center',
                      animation:
                        'instanceCardEntrance 0.22s cubic-bezier(0.16, 1, 0.3, 1) backwards',
                      animationDelay: `${Math.min(idx * 35, 210)}ms`,
                    }}
                  >
                    <div
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        background: '#1a1f2c',
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid rgba(255,255,255,0.1)',
                      }}
                    >
                      {save.icon_base64 ? (
                        <img
                          src={save.icon_base64}
                          alt={save.level_name}
                          className="instance-image-outline"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <Box size={24} color="#64748b" />
                      )}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h4
                          style={{
                            margin: 0,
                            fontSize: '14px',
                            fontWeight: 600,
                            color: '#f8fafc',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {save.level_name}
                        </h4>
                        {(() => {
                          const badge = getGameTypeBadge(save.hardcore, save.game_type, {
                            hardcore: t.instances.gameTypeHardcore,
                            creative: t.instances.gameTypeCreative,
                            survival: t.instances.gameTypeSurvival,
                          });
                          return (
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: '4px',
                                background: badge.background,
                                color: badge.color,
                              }}
                            >
                              {badge.label}
                            </span>
                          );
                        })()}
                      </div>
                      <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#94a3b8' }}>
                        {save.version_name ?? t.instances.unregisteredVersion} •{' '}
                        {save.last_played
                          ? new Date(save.last_played).toLocaleDateString()
                          : t.instances.noDate}
                      </p>
                      <p style={{ margin: '2px 0 0 0', fontSize: '10px', color: '#64748b' }}>
                        saves/{save.folder_name}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Servidores Guardados (Rust NBT Servers.dat Engine) */}
        {activeTab === 'servers' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              flex: 1,
              minHeight: 0,
              padding: '18px 26px 24px 26px',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                {t.instances.serversSubtitle}
              </p>
              {loadingNbt && (
                <span
                  style={{
                    fontSize: '12px',
                    color: '#16A085',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <HardDrive size={14} /> {t.instances.readingServersDat}
                </span>
              )}
            </div>

            {/* Top form: Añadir Servidor */}
            <form
              onSubmit={handleAddServer}
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
                flexWrap: 'wrap',
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
                padding: '10px 12px',
                flexShrink: 0,
              }}
            >
              <input
                type="text"
                placeholder={t.instances.serverNamePlaceholder}
                value={newServerName}
                onChange={(e) => setNewServerName(e.target.value)}
                style={{
                  flex: '1 1 180px',
                  background: 'rgba(0, 0, 0, 0.3)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  borderRadius: '6px',
                  padding: '7px 10px',
                  color: '#f8fafc',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
              <input
                type="text"
                placeholder={t.instances.serverIpPlaceholder}
                value={newServerIp}
                onChange={(e) => setNewServerIp(e.target.value)}
                style={{
                  flex: '1 1 180px',
                  background: 'rgba(0, 0, 0, 0.3)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  borderRadius: '6px',
                  padding: '7px 10px',
                  color: '#f8fafc',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                disabled={savingServers || !newServerName.trim() || !newServerIp.trim()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border:
                    !newServerName.trim() || !newServerIp.trim()
                      ? '1px solid rgba(255, 255, 255, 0.1)'
                      : '1px solid rgba(22, 160, 133, 0.45)',
                  background:
                    !newServerName.trim() || !newServerIp.trim()
                      ? 'rgba(255, 255, 255, 0.05)'
                      : 'linear-gradient(135deg, #16A085 0%, #156F69 100%)',
                  color: !newServerName.trim() || !newServerIp.trim() ? '#64748b' : '#ffffff',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: !newServerName.trim() || !newServerIp.trim() ? 'not-allowed' : 'pointer',
                  boxShadow:
                    !newServerName.trim() || !newServerIp.trim()
                      ? 'none'
                      : '0 2px 10px rgba(22, 160, 133, 0.28)',
                  transition: 'all 0.15s ease',
                  flexShrink: 0,
                }}
              >
                <Plus size={13} />
                {t.instances.addServerBtn}
              </button>
            </form>

            {savedServers.length === 0 && !loadingNbt ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '50px 20px',
                  color: '#64748b',
                  background: 'rgba(255,255,255,0.02)',
                  borderRadius: '12px',
                  border: '1px dashed rgba(255,255,255,0.08)',
                }}
              >
                <Globe size={32} style={{ marginBottom: '10px', opacity: 0.5 }} />
                <p style={{ margin: 0, fontSize: '13px' }}>{t.instances.noServersFound}</p>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
                  gap: '12px',
                  overflowY: 'auto',
                  flex: 1,
                  minHeight: 0,
                  alignContent: 'start',
                  paddingRight: '6px',
                }}
              >
                {savedServers.map((server, srvIdx) => (
                  <div
                    key={`${server.name}-${server.ip}-${srvIdx}`}
                    className="instance-subitem-card"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      animation:
                        'instanceCardEntrance 0.22s cubic-bezier(0.16, 1, 0.3, 1) backwards',
                      animationDelay: `${Math.min(srvIdx * 35, 210)}ms`,
                    }}
                  >
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}
                    >
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          background: '#1a1f2c',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '1px solid rgba(255,255,255,0.1)',
                        }}
                      >
                        {server.icon ? (
                          <img
                            src={
                              server.icon.startsWith('data:')
                                ? server.icon
                                : `data:image/png;base64,${server.icon}`
                            }
                            alt={server.name}
                            className="instance-image-outline"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <Globe size={20} color="#16A085" />
                        )}
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <h4
                          style={{
                            margin: 0,
                            fontSize: '13px',
                            fontWeight: 600,
                            color: '#f8fafc',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {server.name}
                        </h4>
                        <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: '#16A085' }}>
                          {server.ip}
                        </p>
                      </div>
                    </div>

                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(server.ip);
                          setCopiedServerIp(server.ip);
                          setTimeout(() => setCopiedServerIp(null), 2000);
                        }}
                        className="instance-action-btn"
                        style={{
                          color: copiedServerIp === server.ip ? '#22c55e' : '#cbd5e1',
                        }}
                      >
                        {copiedServerIp === server.ip ? (
                          <>
                            <Check size={12} /> {t.instances.ipCopied}
                          </>
                        ) : (
                          <>
                            <Copy size={12} /> {t.instances.copyIp}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteServer(srvIdx)}
                        title={t.instances.deleteServerTitle}
                        aria-label={`Eliminar servidor ${server.name}`}
                        className="instance-action-btn delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Mods de la Instancia */}
        {activeTab === 'mods' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              flex: 1,
              minHeight: 0,
              padding: '18px 26px 24px 26px',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                flexShrink: 0,
              }}
            >
              <div>
                <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                  {t.instances.modsSubtitle}
                </p>
                <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: '#64748b' }}>
                  {t.instances.modsHint}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {loadingMods && (
                  <span
                    style={{
                      fontSize: '12px',
                      color: '#16A085',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <HardDrive size={14} /> {t.instances.scanningMods}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleOpenModsFolder}
                  className="instance-action-btn edit"
                  style={{ height: '30px', padding: '6px 12px' }}
                >
                  <FolderOpen size={14} />
                  {t.instances.openModsFolder}
                </button>
              </div>
            </div>

            {localMods.length === 0 && !loadingMods ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '50px 20px',
                  color: '#64748b',
                  background: 'rgba(255,255,255,0.02)',
                  borderRadius: '12px',
                  border: '1px dashed rgba(255,255,255,0.08)',
                }}
              >
                <Box size={32} style={{ marginBottom: '10px', opacity: 0.5 }} />
                <p style={{ margin: 0, fontSize: '13px' }}>{t.instances.noModsFound}</p>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
                  gap: '12px',
                  overflowY: 'auto',
                  flex: 1,
                  minHeight: 0,
                  alignContent: 'start',
                  paddingRight: '6px',
                }}
              >
                {localMods.map((mod, modIdx) => {
                  const sizeMb = (mod.size_bytes / (1024 * 1024)).toFixed(2);
                  return (
                    <div
                      key={mod.filename}
                      className="instance-subitem-card"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        opacity: mod.enabled ? 1 : 0.65,
                        animation:
                          'instanceCardEntrance 0.22s cubic-bezier(0.16, 1, 0.3, 1) backwards',
                        animationDelay: `${Math.min(modIdx * 25, 200)}ms`,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <h4
                            style={{
                              margin: 0,
                              fontSize: '13px',
                              fontWeight: 600,
                              color: '#f8fafc',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              maxWidth: '220px',
                            }}
                            title={mod.filename}
                          >
                            {mod.filename.replace(/\.disabled$/, '')}
                          </h4>
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '4px',
                              background: mod.official
                                ? 'rgba(21, 111, 105, 0.18)'
                                : 'rgba(148, 163, 184, 0.15)',
                              color: mod.official ? '#16A085' : '#94a3b8',
                            }}
                          >
                            {mod.official ? t.instances.modOfficial : t.instances.modCommunity}
                          </span>
                        </div>
                        <p style={{ margin: '3px 0 0 0', fontSize: '11px', color: '#64748b' }}>
                          {sizeMb} MB •{' '}
                          <span
                            style={{ color: mod.enabled ? '#22c55e' : '#f59e0b', fontWeight: 600 }}
                          >
                            {mod.enabled ? t.instances.modActive : t.instances.modDisabled}
                          </span>
                        </p>
                      </div>

                      <div
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleMod(mod)}
                          className="instance-action-btn"
                          style={{
                            borderColor: mod.enabled
                              ? 'rgba(245, 158, 11, 0.3)'
                              : 'rgba(34, 197, 94, 0.3)',
                            background: mod.enabled
                              ? 'rgba(245, 158, 11, 0.1)'
                              : 'rgba(34, 197, 94, 0.1)',
                            color: mod.enabled ? '#f59e0b' : '#22c55e',
                            fontWeight: 600,
                          }}
                        >
                          {mod.enabled ? t.instances.modDisableBtn : t.instances.modEnableBtn}
                        </button>
                        {!mod.official && (
                          <button
                            type="button"
                            onClick={() => handleDeleteMod(mod.filename)}
                            title={t.instances.modDeleteTitle}
                            aria-label={`Eliminar mod ${mod.filename}`}
                            className="instance-action-btn delete"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* In-app confirmation modal for instance deletion */}
        {deletingInstance && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(5, 7, 15, 0.85)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 50,
              padding: '20px',
              borderRadius: '16px',
            }}
          >
            <div
              style={{
                background: '#0f172a',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.7)',
                borderRadius: '12px',
                padding: '24px',
                maxWidth: '420px',
                width: '100%',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px auto',
                }}
              >
                <Trash2 size={24} />
              </div>
              <h3
                style={{ margin: '0 0 8px 0', fontSize: '17px', color: '#f8fafc', fontWeight: 600 }}
              >
                ¿Eliminar instancia?
              </h3>
              <p
                style={{
                  margin: '0 0 20px 0',
                  fontSize: '13px',
                  color: '#94a3b8',
                  lineHeight: 1.5,
                }}
              >
                ¿Estás seguro de que deseas eliminar permanentemente{' '}
                <strong style={{ color: '#f8fafc' }}>{deletingInstance.name}</strong>? Se perderán
                sus mundos y mods aislados.
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={() => setDeletingInstance(null)}
                  className="instance-action-btn"
                  style={{ height: '34px', padding: '0 18px', fontSize: '13px' }}
                >
                  {t.instances.formCancelBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = deletingInstance.id;
                    setDeletingInstance(null);
                    launcherActions.deleteInstance(id);
                  }}
                  className="instance-action-btn delete"
                  style={{
                    height: '34px',
                    padding: '0 20px',
                    fontSize: '13px',
                    fontWeight: 600,
                    width: 'auto',
                  }}
                >
                  {t.instances.delete}
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
};
