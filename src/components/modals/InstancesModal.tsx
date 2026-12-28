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
} from '../icons';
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
import { uiText } from '../../i18n/uiText';

const TAB_CONTENT_PADDING = '18px 26px 24px 26px';
const BOX_SIZING_BORDER = 'border-box';
const JUSTIFY_SPACE_BETWEEN = 'space-between';
const BORDER_WHITE_10 = '1px solid rgba(255, 255, 255, 0.1)';

export type InstanceModalTab = 'list' | 'create' | 'saves' | 'servers' | 'mods' | 'import' | 'edit';

const getIconComponent = (iconName: string) => {
  switch (iconName) {
    case 'crystal':
      return <Sparkles style={{ width: '22px', height: '22px', color: 'var(--accent-text)' }} />;
    case 'sword':
      return <Sword style={{ width: '22px', height: '22px', color: 'var(--warning)' }} />;
    case 'feather':
      return <Feather style={{ width: '22px', height: '22px', color: '#ec4899' }} />;
    case 'flame':
      return <Flame style={{ width: '22px', height: '22px', color: 'var(--danger)' }} />;
    case 'shield':
      return <Shield style={{ width: '22px', height: '22px', color: '#8b5cf6' }} />;
    case 'cube':
    default:
      return <Box style={{ width: '22px', height: '22px', color: 'var(--success)' }} />;
  }
};

const renderScreenResolutionTag = (inst: GameInstance) => {
  if (inst.fullscreen) {
    return (
      <span
        style={{
          fontSize: '11px',
          padding: '1px 5px',
          borderRadius: '4px',
          background: 'rgba(168, 85, 247, 0.15)',
          color: '#c084fc',
          fontWeight: 600,
        }}
      >
        {uiText().fullscreen}
      </span>
    );
  }
  if (inst.resolutionWidth && inst.resolutionHeight) {
    return (
      <span
        style={{
          fontSize: '11px',
          padding: '1px 5px',
          borderRadius: '4px',
          background: 'rgba(var(--accent-rgb), 0.15)',
          color: 'var(--accent-text)',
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
    extractLoaderVersionFromCompound(inst.mcVersion, inst.loaderType) ?? inst.loaderVersion;
  const versionSuffix = lVer ? ` (${lVer})` : '';
  return `${inst.mcVersion} • ${inst.loaderType.toUpperCase()}${versionSuffix}`;
};

const formatInstanceVersionLabel = (inst: GameInstance): string => {
  const cleanMc = resolveBaseMinecraftVersion(inst.mcVersion);
  const lType = inst.loaderType.toUpperCase();
  const lVer =
    extractLoaderVersionFromCompound(inst.mcVersion, inst.loaderType) ?? inst.loaderVersion;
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

function useInstancesModalData(
  activeModal: string | null,
  activeTab: InstanceModalTab,
  activeInstanceId: string | null,
  instances: GameInstance[],
) {
  const t = useT();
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
    const activeInst = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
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
    const activeInst = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
    void executeModAction(
      activeInst,
      (dir) => toggleMod(dir, mod.filename, !mod.enabled),
      t.ui.modToggleError,
      () => void reloadMods(),
    );
  };

  const handleDeleteMod = (filename: string) => {
    const activeInst = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
    void executeModAction(
      activeInst,
      (dir) => deleteMod(dir, filename),
      t.ui.modDeleteError,
      () => void reloadMods(),
    );
  };

  const handleOpenModsFolder = () => {
    const activeInst = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
    void openInstanceFolderSafely(activeInst);
  };

  const handleAddServer = async (e?: React.SyntheticEvent<HTMLFormElement>) => {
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
    const activeInst = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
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

  return {
    availableVersions,
    localSaves,
    savedServers,
    copiedServerIp,
    setCopiedServerIp,
    loadingNbt,
    localMods,
    loadingMods,
    newServerName,
    setNewServerName,
    newServerIp,
    setNewServerIp,
    savingServers,
    handleToggleMod,
    handleDeleteMod,
    handleOpenModsFolder,
    handleAddServer,
    handleDeleteServer,
  };
}

interface InstancesListTabProps {
  instances: GameInstance[];
  activeInstanceId: string | null;
  launchStatus: string;
  t: ReturnType<typeof useT>;
  onOpenFolder: (inst: GameInstance) => void;
  onEditInstance: (inst: GameInstance) => void;
  onDeleteInstance: (id: string, name: string) => void;
  onSelectInstance: (id: string) => void;
}

const InstancesListTab: React.FC<InstancesListTabProps> = ({
  instances,
  activeInstanceId,
  launchStatus,
  t,
  onOpenFolder,
  onEditInstance,
  onDeleteInstance,
  onSelectInstance,
}) => (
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
      padding: TAB_CONTENT_PADDING,
      boxSizing: BOX_SIZING_BORDER,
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
                  justifyContent: JUSTIFY_SPACE_BETWEEN,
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
                      color: 'var(--text-primary)',
                      wordBreak: 'break-word',
                      lineHeight: '1.25',
                    }}
                    title={inst.name}
                  >
                    {inst.name}
                  </span>
                  {inst.isOfficial && (
                    <span
                      style={{
                        fontSize: '11px',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: 'rgba(var(--accent-rgb), 0.16)',
                        color: 'var(--accent-text)',
                        fontWeight: 600,
                        flexShrink: 0,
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
                      fontSize: '11px',
                      color: 'var(--accent-text)',
                      fontWeight: 600,
                      background: 'rgba(var(--accent-rgb), 0.16)',
                      border: '1px solid rgba(var(--accent-rgb), 0.35)',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      flexShrink: 0,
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
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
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
              justifyContent: JUSTIFY_SPACE_BETWEEN,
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
                onClick={() => onOpenFolder(inst)}
                title={t.instances.openFolder}
                className="instance-action-btn"
              >
                <FolderOpen style={{ width: '13px', height: '13px', flexShrink: 0 }} />
                <span>{t.instances.folder}</span>
              </button>

              <button
                type="button"
                onClick={() => onEditInstance(inst)}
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
                  onClick={() => onDeleteInstance(inst.id, inst.name)}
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
                onClick={() => onSelectInstance(inst.id)}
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
);

interface InstancesSavesTabProps {
  localSaves: SingleplayerSaveInfo[];
  loadingNbt: boolean;
  t: ReturnType<typeof useT>;
}

const InstancesSavesTab: React.FC<InstancesSavesTabProps> = ({ localSaves, loadingNbt, t }) => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '14px',
      flex: 1,
      minHeight: 0,
      padding: TAB_CONTENT_PADDING,
      boxSizing: BOX_SIZING_BORDER,
    }}
  >
    <div
      style={{
        display: 'flex',
        justifyContent: JUSTIFY_SPACE_BETWEEN,
        alignItems: 'center',
        flexShrink: 0,
      }}
    >
      <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>{t.instances.savesSubtitle}</p>
      {loadingNbt && (
        <span
          style={{
            fontSize: '12px',
            color: 'var(--accent-text)',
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
          color: 'var(--text-muted)',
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
              animation: 'instanceCardEntrance 0.22s cubic-bezier(0.16, 1, 0.3, 1) backwards',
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
                <Box size={24} color="var(--text-muted)" />
              )}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h4
                  style={{
                    margin: 0,
                    fontSize: '14px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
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
                        fontSize: '11px',
                        fontWeight: 600,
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
              <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: 'var(--text-secondary)' }}>
                {save.version_name ?? t.instances.unregisteredVersion} •{' '}
                {save.last_played
                  ? new Date(save.last_played).toLocaleDateString()
                  : t.instances.noDate}
              </p>
              <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                saves/{save.folder_name}
              </p>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

interface InstancesServersTabProps {
  savedServers: ServerEntry[];
  loadingNbt: boolean;
  newServerName: string;
  setNewServerName: (val: string) => void;
  newServerIp: string;
  setNewServerIp: (val: string) => void;
  savingServers: boolean;
  copiedServerIp: string | null;
  setCopiedServerIp: (ip: string | null) => void;
  onAddServer: (e?: React.SyntheticEvent<HTMLFormElement>) => Promise<void>;
  onDeleteServer: (idx: number) => Promise<void>;
  t: ReturnType<typeof useT>;
}

interface ServerItemCardProps {
  server: ServerEntry;
  srvIdx: number;
  copiedServerIp: string | null;
  setCopiedServerIp: (ip: string | null) => void;
  onDeleteServer: (idx: number) => Promise<void>;
  t: ReturnType<typeof useT>;
}

const ServerItemCard: React.FC<ServerItemCardProps> = ({
  server,
  srvIdx,
  copiedServerIp,
  setCopiedServerIp,
  onDeleteServer,
  t,
}) => (
  <div
    key={`${server.name}-${server.ip}-${srvIdx}`}
    className="instance-subitem-card"
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: JUSTIFY_SPACE_BETWEEN,
      gap: '12px',
      animation: 'instanceCardEntrance 0.22s cubic-bezier(0.16, 1, 0.3, 1) backwards',
      animationDelay: `${Math.min(srvIdx * 35, 210)}ms`,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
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
          border: BORDER_WHITE_10,
        }}
      >
        {server.icon ? (
          <img
            src={
              server.icon.startsWith('data:') ? server.icon : `data:image/png;base64,${server.icon}`
            }
            alt={server.name}
            className="instance-image-outline"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <Globe size={20} color="var(--accent-text)" />
        )}
      </div>

      <div style={{ minWidth: 0 }}>
        <h4
          style={{
            margin: 0,
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {server.name}
        </h4>
        <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--accent-text)' }}>{server.ip}</p>
      </div>
    </div>

    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard.writeText(server.ip);
          setCopiedServerIp(server.ip);
          setTimeout(() => setCopiedServerIp(null), 2000);
        }}
        className="instance-action-btn"
        style={{
          color: copiedServerIp === server.ip ? 'var(--success)' : 'var(--text-secondary)',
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
        onClick={() => onDeleteServer(srvIdx)}
        title={t.instances.deleteServerTitle}
        aria-label={t.ui.deleteServerNamed.replace('{name}', server.name)}
        className="instance-action-btn delete"
      >
        <Trash2 size={12} />
      </button>
    </div>
  </div>
);

interface ServerAddFormProps {
  newServerName: string;
  setNewServerName: (name: string) => void;
  newServerIp: string;
  setNewServerIp: (ip: string) => void;
  savingServers: boolean;
  onAddServer: (e?: React.SyntheticEvent<HTMLFormElement>) => Promise<void>;
  t: ReturnType<typeof useT>;
}

const ServerAddForm: React.FC<ServerAddFormProps> = ({
  newServerName,
  setNewServerName,
  newServerIp,
  setNewServerIp,
  savingServers,
  onAddServer,
  t,
}) => {
  const isInputInvalid = !newServerName.trim() || !newServerIp.trim();
  return (
    <form
      onSubmit={onAddServer}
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
          color: 'var(--text-primary)',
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
          color: 'var(--text-primary)',
          fontSize: '12px',
          outline: 'none',
        }}
      />
      <button
        type="submit"
        disabled={savingServers || isInputInvalid}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          padding: '7px 14px',
          borderRadius: '6px',
          border: isInputInvalid ? BORDER_WHITE_10 : '1px solid rgba(var(--accent-rgb), 0.45)',
          background: isInputInvalid
            ? 'rgba(255, 255, 255, 0.05)'
            : 'var(--accent-primary)',
          color: isInputInvalid ? 'var(--text-muted)' : 'var(--text-primary)',
          fontSize: '12px',
          fontWeight: 600,
          cursor: isInputInvalid ? 'not-allowed' : 'pointer',
          boxShadow: isInputInvalid ? 'none' : '0 2px 10px rgba(0, 0, 0, 0.35)',
          transition: 'background 0.15s ease, border-color 0.15s ease, color 0.15s ease',
          flexShrink: 0,
        }}
      >
        <Plus size={13} />
        {t.instances.addServerBtn}
      </button>
    </form>
  );
};

const ServerEmptyState: React.FC<{ t: ReturnType<typeof useT> }> = ({ t }) => (
  <div
    style={{
      textAlign: 'center',
      padding: '50px 20px',
      color: 'var(--text-muted)',
      background: 'rgba(255,255,255,0.02)',
      borderRadius: '12px',
      border: '1px dashed rgba(255,255,255,0.08)',
    }}
  >
    <Globe size={32} style={{ marginBottom: '10px', opacity: 0.5 }} />
    <p style={{ margin: 0, fontSize: '13px' }}>{t.instances.noServersFound}</p>
  </div>
);

const InstancesServersTab: React.FC<InstancesServersTabProps> = ({
  savedServers,
  loadingNbt,
  newServerName,
  setNewServerName,
  newServerIp,
  setNewServerIp,
  savingServers,
  copiedServerIp,
  setCopiedServerIp,
  onAddServer,
  onDeleteServer,
  t,
}) => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '14px',
      flex: 1,
      minHeight: 0,
      padding: TAB_CONTENT_PADDING,
      boxSizing: BOX_SIZING_BORDER,
    }}
  >
    <div
      style={{
        display: 'flex',
        justifyContent: JUSTIFY_SPACE_BETWEEN,
        alignItems: 'center',
        flexShrink: 0,
      }}
    >
      <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>{t.instances.serversSubtitle}</p>
      {loadingNbt && (
        <span
          style={{
            fontSize: '12px',
            color: 'var(--accent-text)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <HardDrive size={14} /> {t.instances.readingServersDat}
        </span>
      )}
    </div>

    <ServerAddForm
      newServerName={newServerName}
      setNewServerName={setNewServerName}
      newServerIp={newServerIp}
      setNewServerIp={setNewServerIp}
      savingServers={savingServers}
      onAddServer={onAddServer}
      t={t}
    />

    {savedServers.length === 0 && !loadingNbt ? (
      <ServerEmptyState t={t} />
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
          <ServerItemCard
            key={`${server.name}-${server.ip}-${srvIdx}`}
            server={server}
            srvIdx={srvIdx}
            copiedServerIp={copiedServerIp}
            setCopiedServerIp={setCopiedServerIp}
            onDeleteServer={onDeleteServer}
            t={t}
          />
        ))}
      </div>
    )}
  </div>
);

interface InstancesModsTabProps {
  localMods: LocalModInfo[];
  loadingMods: boolean;
  onOpenModsFolder: () => void;
  onToggleMod: (mod: LocalModInfo) => void;
  onDeleteMod: (filename: string) => void;
  t: ReturnType<typeof useT>;
}

const InstancesModsTab: React.FC<InstancesModsTabProps> = ({
  localMods,
  loadingMods,
  onOpenModsFolder,
  onToggleMod,
  onDeleteMod,
  t,
}) => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '14px',
      flex: 1,
      minHeight: 0,
      padding: TAB_CONTENT_PADDING,
      boxSizing: BOX_SIZING_BORDER,
    }}
  >
    <div
      style={{
        display: 'flex',
        justifyContent: JUSTIFY_SPACE_BETWEEN,
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '8px',
        flexShrink: 0,
      }}
    >
      <div>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>{t.instances.modsSubtitle}</p>
        <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
          {t.instances.modsHint}
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {loadingMods && (
          <span
            style={{
              fontSize: '12px',
              color: 'var(--accent-text)',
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
          onClick={onOpenModsFolder}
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
          color: 'var(--text-muted)',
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
                justifyContent: JUSTIFY_SPACE_BETWEEN,
                gap: '12px',
                opacity: mod.enabled ? 1 : 0.65,
                animation: 'instanceCardEntrance 0.22s cubic-bezier(0.16, 1, 0.3, 1) backwards',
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
                      color: 'var(--text-primary)',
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
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '1px 6px',
                      borderRadius: '4px',
                      background: mod.official
                        ? 'rgba(var(--accent-rgb), 0.18)'
                        : 'rgba(148, 163, 184, 0.15)',
                      color: mod.official ? 'var(--accent-text)' : 'var(--text-secondary)',
                    }}
                  >
                    {mod.official ? t.instances.modOfficial : t.instances.modCommunity}
                  </span>
                </div>
                <p style={{ margin: '3px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                  {sizeMb} {t.ui.mbDot}{' '}
                  <span style={{ color: mod.enabled ? 'var(--success)' : 'var(--warning)', fontWeight: 600 }}>
                    {mod.enabled ? t.instances.modActive : t.instances.modDisabled}
                  </span>
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => onToggleMod(mod)}
                  className="instance-action-btn"
                  style={{
                    borderColor: mod.enabled ? 'rgba(var(--warning-rgb), 0.3)' : 'rgba(var(--success-rgb), 0.3)',
                    background: mod.enabled ? 'rgba(var(--warning-rgb), 0.1)' : 'rgba(var(--success-rgb), 0.1)',
                    color: mod.enabled ? 'var(--warning)' : 'var(--success)',
                    fontWeight: 600,
                  }}
                >
                  {mod.enabled ? t.instances.modDisableBtn : t.instances.modEnableBtn}
                </button>
                {!mod.official && (
                  <button
                    type="button"
                    onClick={() => onDeleteMod(mod.filename)}
                    title={t.instances.modDeleteTitle}
                    aria-label={t.ui.deleteModNamed.replace('{name}', mod.filename)}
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
);

interface InstancesDeleteDialogProps {
  deletingInstance: { id: string; name: string };
  onCancel: () => void;
  onConfirm: () => void;
  t: ReturnType<typeof useT>;
}

const InstancesDeleteDialog: React.FC<InstancesDeleteDialogProps> = ({
  deletingInstance,
  onCancel,
  onConfirm,
  t,
}) => (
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
        border: '1px solid rgba(var(--danger-rgb), 0.4)',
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
          background: 'rgba(var(--danger-rgb), 0.15)',
          color: 'var(--danger)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 16px auto',
        }}
      >
        <Trash2 size={24} />
      </div>
      <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: 'var(--text-primary)', fontWeight: 600 }}>
        {t.ui.deleteInstanceQ}
      </h3>
      <p
        style={{
          margin: '0 0 20px 0',
          fontSize: '13px',
          color: 'var(--text-secondary)',
          lineHeight: 1.5,
        }}
      >
        {t.ui.confirmDeleteBefore}{' '}
        <strong style={{ color: 'var(--text-primary)' }}>{deletingInstance.name}</strong>{t.ui.confirmDeleteAfter}
      </p>
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={onCancel}
          className="instance-action-btn"
          style={{ height: '34px', padding: '0 18px', fontSize: '13px' }}
        >
          {t.instances.formCancelBtn}
        </button>
        <button
          type="button"
          onClick={onConfirm}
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
);

interface InstancesModalHeaderProps {
  activeTab: InstanceModalTab;
  instancesCount: number;
  onTabChange: (tab: 'list' | 'create' | 'saves' | 'servers' | 'mods' | 'import') => void;
  onClose: () => void;
  t: ReturnType<typeof useT>;
}

const InstancesModalHeader: React.FC<InstancesModalHeaderProps> = ({
  activeTab,
  instancesCount,
  onTabChange,
  onClose,
  t,
}) => (
  <div
    className="instances-header-block"
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: JUSTIFY_SPACE_BETWEEN,
      flexWrap: 'wrap',
      gap: '12px',
    }}
  >
    <div style={{ minWidth: '220px', flex: '1 1 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Layers style={{ width: '22px', height: '22px', color: 'var(--accent-text)', flexShrink: 0 }} />
        <h2 id="instances-modal-title" className="settings-main-title" style={{ margin: 0 }}>
          {t.instances.title}
        </h2>
      </div>
      <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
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
          background: 'rgba(26, 32, 42, 0.55)',
          border: '1px solid rgba(26, 32, 42, 0.4)',
          borderRadius: '10px',
          padding: '3px',
          gap: '2px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={() => onTabChange('list')}
          className={`instance-tab-btn ${activeTab === 'list' ? 'is-active' : ''}`}
        >
          {t.instances.tabInstances} ({instancesCount})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('saves')}
          className={`instance-tab-btn ${activeTab === 'saves' ? 'is-active' : ''}`}
        >
          <Compass style={{ width: '13px', height: '13px' }} />
          {t.instances.tabWorlds}
        </button>
        <button
          type="button"
          onClick={() => onTabChange('servers')}
          className={`instance-tab-btn ${activeTab === 'servers' ? 'is-active' : ''}`}
        >
          <Globe style={{ width: '13px', height: '13px' }} />
          {t.instances.tabServers}
        </button>
        <button
          type="button"
          onClick={() => onTabChange('mods')}
          className={`instance-tab-btn ${activeTab === 'mods' ? 'is-active' : ''}`}
        >
          <Box style={{ width: '13px', height: '13px' }} />
          {t.instances.tabMods}
        </button>
        <button
          type="button"
          onClick={() => onTabChange('create')}
          className={`instance-tab-btn ${activeTab === 'create' ? 'is-active' : ''}`}
        >
          <Plus style={{ width: '13px', height: '13px' }} />
          {t.instances.tabNew}
        </button>
        <button
          type="button"
          onClick={() => onTabChange('import')}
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
        onClick={onClose}
        className="settings-card-close"
        title={t.settings.close}
        aria-label={t.settings.close}
      >
        <X style={{ width: '16px', height: '16px' }} />
      </button>
    </div>
  </div>
);

interface InstancesModalBodyProps {
  activeTab: InstanceModalTab;
  instances: GameInstance[];
  activeInstanceId: string | null;
  launchStatus: LauncherState['launch']['status'];
  availableVersions: string[];
  editingInstance: GameInstance | null;
  setEditingInstance: (inst: GameInstance | null) => void;
  setActiveTab: (tab: InstanceModalTab) => void;
  localSaves: SingleplayerSaveInfo[];
  savedServers: ServerEntry[];
  copiedServerIp: string | null;
  setCopiedServerIp: (ip: string | null) => void;
  loadingNbt: boolean;
  localMods: LocalModInfo[];
  loadingMods: boolean;
  newServerName: string;
  setNewServerName: (name: string) => void;
  newServerIp: string;
  setNewServerIp: (ip: string) => void;
  savingServers: boolean;
  handleToggleMod: (mod: LocalModInfo) => void;
  handleDeleteMod: (filename: string) => void;
  handleOpenModsFolder: () => void;
  handleAddServer: (e?: React.SyntheticEvent<HTMLFormElement>) => Promise<void>;
  handleDeleteServer: (index: number) => Promise<void>;
  handleOpenFolder: (inst: GameInstance) => void;
  handleDelete: (id: string, name: string) => void;
  handleSelectInstance: (id: string) => void;
  t: ReturnType<typeof useT>;
}

const TAB_SCROLL_CONTAINER_STYLE: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  padding: TAB_CONTENT_PADDING,
  boxSizing: BOX_SIZING_BORDER,
};

const TAB_FLEX_CONTAINER_STYLE: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  padding: TAB_CONTENT_PADDING,
  boxSizing: BOX_SIZING_BORDER,
};

const InstancesModalBody: React.FC<InstancesModalBodyProps> = ({
  activeTab,
  instances,
  activeInstanceId,
  launchStatus,
  availableVersions,
  editingInstance,
  setEditingInstance,
  setActiveTab,
  localSaves,
  savedServers,
  copiedServerIp,
  setCopiedServerIp,
  loadingNbt,
  localMods,
  loadingMods,
  newServerName,
  setNewServerName,
  newServerIp,
  setNewServerIp,
  savingServers,
  handleToggleMod,
  handleDeleteMod,
  handleOpenModsFolder,
  handleAddServer,
  handleDeleteServer,
  handleOpenFolder,
  handleDelete,
  handleSelectInstance,
  t,
}) => {
  switch (activeTab) {
    case 'list':
      return (
        <InstancesListTab
          instances={instances}
          activeInstanceId={activeInstanceId}
          launchStatus={launchStatus}
          t={t}
          onOpenFolder={handleOpenFolder}
          onEditInstance={(inst) => {
            setEditingInstance(inst);
            setActiveTab('edit');
          }}
          onDeleteInstance={handleDelete}
          onSelectInstance={handleSelectInstance}
        />
      );

    case 'create':
      return (
        <div style={TAB_SCROLL_CONTAINER_STYLE}>
          <InstancesCreateTab
            availableVersions={availableVersions}
            onCancel={() => setActiveTab('list')}
            t={t}
          />
        </div>
      );

    case 'edit': {
      if (!editingInstance) return null;
      return (
        <div style={TAB_SCROLL_CONTAINER_STYLE}>
          <InstancesCreateTab
            availableVersions={availableVersions}
            initialInstance={instances.find((i) => i.id === editingInstance.id) ?? editingInstance}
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
      );
    }

    case 'import':
      return (
        <div style={TAB_FLEX_CONTAINER_STYLE}>
          <InstancesImportTab onImportSuccess={() => setActiveTab('list')} />
        </div>
      );

    case 'saves':
      return <InstancesSavesTab localSaves={localSaves} loadingNbt={loadingNbt} t={t} />;

    case 'servers':
      return (
        <InstancesServersTab
          savedServers={savedServers}
          loadingNbt={loadingNbt}
          newServerName={newServerName}
          setNewServerName={setNewServerName}
          newServerIp={newServerIp}
          setNewServerIp={setNewServerIp}
          savingServers={savingServers}
          copiedServerIp={copiedServerIp}
          setCopiedServerIp={setCopiedServerIp}
          onAddServer={handleAddServer}
          onDeleteServer={handleDeleteServer}
          t={t}
        />
      );

    case 'mods':
      return (
        <InstancesModsTab
          localMods={localMods}
          loadingMods={loadingMods}
          onOpenModsFolder={handleOpenModsFolder}
          onToggleMod={handleToggleMod}
          onDeleteMod={handleDeleteMod}
          t={t}
        />
      );

    default:
      return null;
  }
};

const OVERLAY_BACKDROP_STYLE: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  border: 'none',
  background: 'transparent',
  cursor: 'default',
};

const MODAL_DIALOG_STYLE: React.CSSProperties = {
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
  boxSizing: BOX_SIZING_BORDER,
  padding: 0,
};

export const InstancesModal: React.FC = () => {
  const t = useT();
  const activeModal = useLauncherStore((s: LauncherState) => s.activeModal);
  const instances = useLauncherStore((s: LauncherState) => s.instances);
  const activeInstanceId = useLauncherStore((s: LauncherState) => s.activeInstanceId);
  const launchStatus = useLauncherStore((s: LauncherState) => s.launch.status);

  const [activeTab, setActiveTab] = useState<InstanceModalTab>('list');
  const [editingInstance, setEditingInstance] = useState<GameInstance | null>(null);
  const [deletingInstance, setDeletingInstance] = useState<{ id: string; name: string } | null>(
    null,
  );

  const {
    availableVersions,
    localSaves,
    savedServers,
    copiedServerIp,
    setCopiedServerIp,
    loadingNbt,
    localMods,
    loadingMods,
    newServerName,
    setNewServerName,
    newServerIp,
    setNewServerIp,
    savingServers,
    handleToggleMod,
    handleDeleteMod,
    handleOpenModsFolder,
    handleAddServer,
    handleDeleteServer,
  } = useInstancesModalData(activeModal, activeTab, activeInstanceId, instances);

  if (activeModal !== 'instances') return null;

  const handleTabChange = (tab: 'list' | 'create' | 'saves' | 'servers' | 'mods' | 'import') => {
    setEditingInstance(null);
    setActiveTab(tab);
  };

  return (
    <div className="papyrus-modal-overlay">
      <button
        type="button"
        aria-label={t.settings.close}
        tabIndex={-1}
        style={OVERLAY_BACKDROP_STYLE}
        onClick={launcherActions.closeModal}
      />
      <dialog
        open
        className="papyrus-settings-card instances-modal-dialog"
        style={MODAL_DIALOG_STYLE}
        aria-labelledby="instances-modal-title"
      >
        <InstancesModalHeader
          activeTab={activeTab}
          instancesCount={instances.length}
          onTabChange={handleTabChange}
          onClose={launcherActions.closeModal}
          t={t}
        />

        <InstancesModalBody
          activeTab={activeTab}
          instances={instances}
          activeInstanceId={activeInstanceId}
          launchStatus={launchStatus}
          availableVersions={availableVersions}
          editingInstance={editingInstance}
          setEditingInstance={setEditingInstance}
          setActiveTab={setActiveTab}
          localSaves={localSaves}
          savedServers={savedServers}
          copiedServerIp={copiedServerIp}
          setCopiedServerIp={setCopiedServerIp}
          loadingNbt={loadingNbt}
          localMods={localMods}
          loadingMods={loadingMods}
          newServerName={newServerName}
          setNewServerName={setNewServerName}
          newServerIp={newServerIp}
          setNewServerIp={setNewServerIp}
          savingServers={savingServers}
          handleToggleMod={handleToggleMod}
          handleDeleteMod={handleDeleteMod}
          handleOpenModsFolder={handleOpenModsFolder}
          handleAddServer={handleAddServer}
          handleDeleteServer={handleDeleteServer}
          handleOpenFolder={(inst) => void openInstanceFolderSafely(inst)}
          handleDelete={(id, name) => setDeletingInstance({ id, name })}
          handleSelectInstance={(id) => launcherActions.selectInstance(id)}
          t={t}
        />

        {deletingInstance && (
          <InstancesDeleteDialog
            deletingInstance={deletingInstance}
            onCancel={() => setDeletingInstance(null)}
            onConfirm={() => {
              launcherActions.deleteInstance(deletingInstance.id);
              setDeletingInstance(null);
            }}
            t={t}
          />
        )}
      </dialog>
    </div>
  );
};
