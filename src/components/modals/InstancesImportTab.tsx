import React, { useEffect, useState } from 'react';
import { FolderDown, FolderOpen, Loader2, RefreshCw } from '../icons';
import {
  fetchExternalInstances,
  inspectCustomDirectory,
  pickInstanceFolder,
  importInstanceToLauncher,
  ImportableInstance,
} from '../../services/instanceImportService';
import { useLauncherStore, LauncherState, useT } from '../../store/launcherStore';
import { getSavedInstances } from '../../services/instanceService';
import { getLoaderImageSrc } from '../common/LoaderIcons';
import { LauncherBrandIcon } from '../icons/LauncherBrandIcon';
import { Segmented } from '../common/Segmented';

interface InstancesImportTabProps {
  onImportSuccess: () => void;
  onCancel: () => void;
}

type T = ReturnType<typeof useT>;

interface ImportRowProps {
  item: ImportableInstance;
  already: boolean;
  working: boolean;
  onImport: (item: ImportableInstance) => void;
  t: T;
}

const getImportLabel = (already: boolean, working: boolean, t: T): string => {
  if (already) return t.instances.alreadyImported;
  return working ? t.instances.importingStatus : t.instances.importBtn;
};

const describeImport = (item: ImportableInstance, t: T): string => {
  const isVanilla = item.loader_type.toLowerCase() === 'vanilla';
  const loader = isVanilla ? 'Vanilla' : getLoaderImageSrc(item.loader_type).alt;
  return [
    item.source_name,
    `Minecraft ${item.mc_version}`,
    item.loader_version ? `${loader} ${item.loader_version}` : loader,
    item.mods_count > 0 ? `${item.mods_count} mods` : t.instances.importNoMods,
    item.max_ram_gb && `${item.max_ram_gb} GB`,
    item.resolution_width &&
      item.resolution_height &&
      `${item.resolution_width}×${item.resolution_height}`,
    item.jvm_args && t.ui.jvmArgs,
  ]
    .filter(Boolean)
    .join(' · ');
};

const ImportRow: React.FC<ImportRowProps> = ({ item, already, working, onImport, t }) => (
  <li className="ui-row">
    <span className="ui-row-thumb">
      <LauncherBrandIcon source={item.source} size={20} />
    </span>
    <div className="ui-row-text">
      <h4 title={item.game_dir}>{item.name}</h4>
      <p>{describeImport(item, t)}</p>
      {item.has_omitted_jvm_args && (
        <p className="is-warning" title={t.ui.unsafeArgsOmitted}>
          {t.ui.argsFiltered}
        </p>
      )}
    </div>
    <button
      type="button"
      className="ui-btn"
      onClick={() => onImport(item)}
      disabled={already || working}
    >
      {working && <Loader2 size={18} className="spin-icon" aria-hidden="true" />}
      {getImportLabel(already, working, t)}
    </button>
  </li>
);

const SOURCE_NAMES = { curseforge: 'CurseForge', modrinth: 'Modrinth', prism: 'Prism / MultiMC' };

export const InstancesImportTab: React.FC<InstancesImportTabProps> = ({
  onImportSuccess,
  onCancel,
}) => {
  const t = useT();
  const instances = useLauncherStore((s: LauncherState) => s.instances);
  const [loading, setLoading] = useState(true);
  const [scannedInstances, setScannedInstances] = useState<ImportableInstance[]>([]);
  const [filterSource, setFilterSource] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [customPath, setCustomPath] = useState('');
  const [customScanning, setCustomScanning] = useState(false);
  const [customResult, setCustomResult] = useState<ImportableInstance | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importedIds, setImportedIds] = useState<Set<string>>(new Set());

  const loadInstances = async () => {
    setLoading(true);
    try {
      const items = await fetchExternalInstances();
      setScannedInstances(items);
    } catch (err) {
      console.warn('[InstancesImportTab] Error cargando instancias externas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstances();
  }, []);

  const handleBrowseFolder = async () => {
    const selected = await pickInstanceFolder();
    if (selected) {
      setCustomPath(selected);
      handleInspectPath(selected);
    }
  };

  const handleInspectPath = async (pathToInspect?: string) => {
    const target = (pathToInspect ?? customPath).trim();
    if (!target) return;
    setCustomScanning(true);
    setCustomError(null);
    setCustomResult(null);

    const res = await inspectCustomDirectory(target);
    setCustomScanning(false);
    if (res) {
      setCustomResult(res);
    } else {
      setCustomError(t.instances.importInvalidMinecraftDir);
    }
  };

  const handleImport = async (item: ImportableInstance) => {
    setImportingId(item.id);
    try {
      await importInstanceToLauncher(item);
      setImportedIds((prev) => new Set(prev).add(item.id));
      // Sincronizar el store de launcher
      useLauncherStore.setState({ instances: getSavedInstances() });
      setTimeout(() => {
        onImportSuccess();
      }, 700);
    } catch (err) {
      console.error('[InstancesImportTab] Error importando instancia:', err);
    } finally {
      setImportingId(null);
    }
  };

  const isAlreadyImported = (item: ImportableInstance) => {
    if (importedIds.has(item.id)) return true;
    return instances.some((inst) => {
      // 1. Coincidencia directa por ID de origen importado
      if (inst.importedSourceId && inst.importedSourceId === item.id) {
        return true;
      }

      if (!inst.gameDir || !item.game_dir) return false;

      // Normalizar rutas Windows/Unix y eliminar barras finales
      const normInstDir = inst.gameDir.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
      const normItemDir = item.game_dir.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

      if (normInstDir !== normItemDir) return false;

      // Para Minecraft Oficial (Mojang), múltiples perfiles comparten la raíz (.minecraft).
      // Por ende, una coincidencia de carpeta NO es suficiente para Mojang:
      // se requiere además que coincida el nombre exacto de la instancia.
      if (item.source === 'mojang') {
        return inst.name.trim().toLowerCase() === item.name.trim().toLowerCase();
      }

      // Para CurseForge, Modrinth, Prism o carpetas personalizadas:
      // Cada instancia reside en una subcarpeta dedicada y aislada (1 carpeta = 1 modpack).
      return true;
    });
  };

  const filteredList = scannedInstances.filter((item) => {
    if (filterSource !== 'all' && item.source !== filterSource) return false;
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.mc_version.toLowerCase().includes(q) ||
        item.loader_type.toLowerCase().includes(q) ||
        item.game_dir.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const sources = [
    { id: 'all', label: t.instances.importFilterAll },
    { id: 'mojang', label: t.instances.importFilterOfficial },
    ...Object.entries(SOURCE_NAMES).map(([id, label]) => ({ id, label })),
  ];

  const renderRow = (item: ImportableInstance) => (
    <ImportRow
      key={item.id}
      item={item}
      already={isAlreadyImported(item)}
      working={importingId === item.id}
      onImport={(target) => void handleImport(target)}
      t={t}
    />
  );

  const renderScanned = () => {
    if (loading) {
      return (
        <div className="ui-empty" role="status">
          <Loader2 size={24} className="spin-icon" aria-hidden="true" />
          <p>{t.instances.importScanningLaunchers}</p>
        </div>
      );
    }
    if (filteredList.length === 0) {
      return (
        <div className="ui-empty">
          <FolderDown size={24} aria-hidden="true" />
          <p>{t.instances.importNoInstancesFound}</p>
        </div>
      );
    }
    return <ul className="ui-row-list">{filteredList.map(renderRow)}</ul>;
  };

  return (
    <div className="screen-content">
      <header className="screen-header">
        <div className="screen-heading">
          <h2>{t.instances.importTitle}</h2>
          <p>{t.instances.importSubtitle}</p>
        </div>
        <button type="button" className="ui-btn quiet" onClick={onCancel}>
          {t.instances.formCancelBtn}
        </button>
        <button
          type="button"
          className="ui-btn"
          onClick={() => void loadInstances()}
          disabled={loading}
        >
          <RefreshCw size={18} aria-hidden="true" />
          {t.instances.rescanBtn}
        </button>
      </header>

      <form
        className="ui-inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          void handleInspectPath();
        }}
      >
        <input
          type="text"
          className="ui-input"
          value={customPath}
          onChange={(e) => setCustomPath(e.target.value)}
          aria-label={t.instances.customPathPlaceholder}
          placeholder={t.instances.customPathPlaceholder}
        />
        <button type="button" className="ui-btn" onClick={() => void handleBrowseFolder()}>
          <FolderOpen size={18} aria-hidden="true" />
          {t.instances.browseBtn}
        </button>
        <button type="submit" className="ui-btn" disabled={customScanning || !customPath.trim()}>
          {customScanning ? t.instances.importInspectingStatus : t.instances.importInspectBtn}
        </button>
      </form>

      {customError && (
        <p className="is-error" role="alert">
          {customError}
        </p>
      )}
      {customResult && <ul className="ui-row-list">{renderRow(customResult)}</ul>}

      <div className="screen-toolbar">
        <Segmented>
          {sources.map((source) => (
            <button
              key={source.id}
              type="button"
              aria-pressed={filterSource === source.id}
              onClick={() => setFilterSource(source.id)}
            >
              {source.label}
            </button>
          ))}
        </Segmented>
        <input
          type="search"
          className="ui-input"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label={t.instances.importSearchPlaceholder}
          placeholder={t.instances.importSearchPlaceholder}
        />
      </div>

      {renderScanned()}
    </div>
  );
};
