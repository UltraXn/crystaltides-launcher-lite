import React, { useEffect, useState } from 'react';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../../store/launcherStore';
import { GameInstance, resolveInstanceGameDir } from '../../services/instanceService';
import {
  openInstanceDirectory,
  listMods,
  toggleMod,
  deleteMod,
  LocalModInfo,
  readModIcons,
} from '../../services/modService';
import {
  fetchVanillaVersions,
  fetchInstalledLocalVersions,
} from '../../services/minecraftMetadataService';
import {
  listSingleplayerSaves,
  readServersDat,
  saveServersDat,
  SingleplayerSaveInfo,
  ServerEntry,
} from '../../services/nbtService';
import { InstancesCreateTab } from './InstancesCreateTab';
import { InstancesImportTab } from './InstancesImportTab';
import { InstancesSidebar } from './instances/InstancesSidebar';
import { InstancesListView } from './instances/InstancesListView';
import {
  InstanceModsView,
  InstanceSavesView,
  InstanceServersView,
} from './instances/InstanceContentViews';

export type InstanceModalTab = 'list' | 'create' | 'saves' | 'servers' | 'mods' | 'import' | 'edit';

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
  const [modIcons, setModIcons] = useState<Record<string, string>>({});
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

  useEffect(() => {
    const activeInst = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
    if (activeModal !== 'instances' || activeTab !== 'mods' || !activeInst) return;
    let isCancelled = false;
    setModIcons({});
    resolveInstanceGameDir(activeInst)
      .then(readModIcons)
      .then((icons) => {
        if (!isCancelled) setModIcons(icons);
      })
      .catch((err) => console.warn('[InstancesModal] Error leyendo iconos de mods:', err));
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
    modIcons,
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
  <div className="papyrus-modal-overlay">
    <dialog open className="ui-dialog ui-confirm" aria-labelledby="delete-instance-title">
      <h2 id="delete-instance-title">{t.ui.deleteInstanceQ}</h2>
      <p>
        {t.ui.confirmDeleteBefore} <strong>{deletingInstance.name}</strong>
        {t.ui.confirmDeleteAfter}
      </p>
      <div className="ui-confirm-actions">
        <button type="button" className="ui-btn quiet" onClick={onCancel}>
          {t.instances.formCancelBtn}
        </button>
        <button type="button" className="ui-btn danger-solid" onClick={onConfirm}>
          {t.instances.delete}
        </button>
      </div>
    </dialog>
  </div>
);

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

  const data = useInstancesModalData(activeModal, activeTab, activeInstanceId, instances);

  useEffect(() => {
    if (activeModal !== 'instances') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') launcherActions.closeModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeModal]);

  if (activeModal !== 'instances') return null;

  const activeInstance = instances.find((i) => i.id === activeInstanceId) ?? instances[0];
  const instanceName = activeInstance?.name ?? '';

  const handleTabChange = (tab: InstanceModalTab) => {
    setEditingInstance(null);
    setActiveTab(tab);
  };
  const showList = () => handleTabChange('list');

  const handlePlay = () => {
    launcherActions.closeModal();
    if (launchStatus === 'IDLE') launcherActions.startLaunchFlow();
  };

  const views: Record<InstanceModalTab, React.ReactNode> = {
    list: (
      <InstancesListView
        instances={instances}
        activeInstanceId={activeInstanceId}
        onCreate={() => handleTabChange('create')}
        onImport={() => handleTabChange('import')}
        onPlay={handlePlay}
        onOpenFolder={(inst) => void openInstanceFolderSafely(inst)}
        onEdit={(inst) => {
          setEditingInstance(inst);
          setActiveTab('edit');
        }}
        onDelete={(id, name) => setDeletingInstance({ id, name })}
        t={t}
      />
    ),
    create: (
      <InstancesCreateTab
        availableVersions={data.availableVersions}
        onCancel={showList}
        t={t}
      />
    ),
    edit:
      editingInstance && (
        <InstancesCreateTab
          availableVersions={data.availableVersions}
          initialInstance={instances.find((i) => i.id === editingInstance.id) ?? editingInstance}
          onCancel={showList}
          onSubmitSuccess={showList}
          t={t}
        />
      ),
    import: <InstancesImportTab onImportSuccess={showList} onCancel={showList} />,
    saves: (
      <InstanceSavesView
        saves={data.localSaves}
        instanceName={instanceName}
        loading={data.loadingNbt}
        t={t}
      />
    ),
    servers: (
      <InstanceServersView
        servers={data.savedServers}
        instanceName={instanceName}
        loading={data.loadingNbt}
        newServerName={data.newServerName}
        setNewServerName={data.setNewServerName}
        newServerIp={data.newServerIp}
        setNewServerIp={data.setNewServerIp}
        saving={data.savingServers}
        copiedIp={data.copiedServerIp}
        setCopiedIp={data.setCopiedServerIp}
        onAdd={data.handleAddServer}
        onDelete={data.handleDeleteServer}
        t={t}
      />
    ),
    mods: (
      <InstanceModsView
        mods={data.localMods}
        icons={data.modIcons}
        instanceName={instanceName}
        loading={data.loadingMods}
        onOpenFolder={data.handleOpenModsFolder}
        onToggle={data.handleToggleMod}
        onDelete={data.handleDeleteMod}
        t={t}
      />
    ),
  };

  return (
    <div className="papyrus-modal-overlay settings-overlay">
      <dialog
        open
        className="papyrus-settings-card settings-modal-dialog settings-screen"
        aria-labelledby="instances-modal-title"
        style={{ margin: 0, padding: 0 }}
      >
        <InstancesSidebar activeTab={activeTab} onSelect={handleTabChange} t={t} />
        <div className="settings-main">{views[activeTab]}</div>
      </dialog>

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
    </div>
  );
};
