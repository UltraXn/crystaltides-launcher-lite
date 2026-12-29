import React from 'react';
import { Box, Check, Compass, Copy, FolderOpen, Globe, Loader2, Plus, Trash2 } from '../../icons';
import type { useT } from '../../../store/launcherStore';
import type { LocalModInfo } from '../../../services/modService';
import type { ServerEntry, SingleplayerSaveInfo } from '../../../services/nbtService';
import { getGameTypeBadge } from '../../../utils/instanceUtils';

type T = ReturnType<typeof useT>;

interface ContentViewProps {
  title: string;
  subtitle: string;
  loading: boolean;
  loadingLabel: string;
  emptyIcon: typeof Box;
  emptyLabel: string;
  isEmpty: boolean;
  action?: React.ReactNode;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
}

/** Cabecera, estado de carga y estado vacío comunes a mundos, servidores y mods. */
const ContentView: React.FC<ContentViewProps> = ({
  title,
  subtitle,
  loading,
  loadingLabel,
  emptyIcon: EmptyIcon,
  emptyLabel,
  isEmpty,
  action,
  toolbar,
  children,
}) => (
  <div className="screen-content">
    <header className="screen-header">
      <div className="screen-heading">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {loading && (
        <span className="ui-loading" role="status">
          <Loader2 size={18} className="spin-icon" aria-hidden="true" />
          {loadingLabel}
        </span>
      )}
      {action}
    </header>
    {toolbar}
    {isEmpty && !loading ? (
      <div className="ui-empty">
        <EmptyIcon size={24} aria-hidden="true" />
        <p>{emptyLabel}</p>
      </div>
    ) : (
      <ul className="ui-row-list">{children}</ul>
    )}
  </div>
);

interface InstanceSavesViewProps {
  saves: SingleplayerSaveInfo[];
  instanceName: string;
  loading: boolean;
  t: T;
}

export const InstanceSavesView: React.FC<InstanceSavesViewProps> = ({
  saves,
  instanceName,
  loading,
  t,
}) => (
  <ContentView
    title={t.instances.tabWorlds}
    subtitle={t.instances.savesSubtitle.replace('{name}', instanceName)}
    loading={loading}
    loadingLabel={t.instances.parsingLevelDat}
    emptyIcon={Compass}
    emptyLabel={t.instances.noSavesFound}
    isEmpty={saves.length === 0}
  >
    {saves.map((save) => {
      const details = [
        getGameTypeBadge(save.hardcore, save.game_type, {
          hardcore: t.instances.gameTypeHardcore,
          creative: t.instances.gameTypeCreative,
          survival: t.instances.gameTypeSurvival,
        }).label,
        save.version_name ?? t.instances.unregisteredVersion,
        save.last_played ? new Date(save.last_played).toLocaleDateString() : t.instances.noDate,
      ];
      return (
        <li key={save.folder_name} className="ui-row">
          <span className="ui-row-thumb">
            {save.icon_base64 ? (
              <img src={save.icon_base64} alt="" />
            ) : (
              <Compass size={18} aria-hidden="true" />
            )}
          </span>
          <div className="ui-row-text">
            <h4 title={save.level_name}>{save.level_name}</h4>
            <p>{details.join(' · ')}</p>
          </div>
          <span className="ui-row-meta">saves/{save.folder_name}</span>
        </li>
      );
    })}
  </ContentView>
);

interface InstanceServersViewProps {
  servers: ServerEntry[];
  instanceName: string;
  loading: boolean;
  newServerName: string;
  setNewServerName: (name: string) => void;
  newServerIp: string;
  setNewServerIp: (ip: string) => void;
  saving: boolean;
  copiedIp: string | null;
  setCopiedIp: (ip: string | null) => void;
  onAdd: (e?: React.SyntheticEvent<HTMLFormElement>) => Promise<void>;
  onDelete: (index: number) => Promise<void>;
  t: T;
}

export const InstanceServersView: React.FC<InstanceServersViewProps> = ({
  servers,
  instanceName,
  loading,
  newServerName,
  setNewServerName,
  newServerIp,
  setNewServerIp,
  saving,
  copiedIp,
  setCopiedIp,
  onAdd,
  onDelete,
  t,
}) => {
  const copyIp = (ip: string) => {
    void navigator.clipboard.writeText(ip);
    setCopiedIp(ip);
    setTimeout(() => setCopiedIp(null), 2000);
  };
  return (
    <ContentView
      title={t.instances.tabServers}
      subtitle={t.instances.serversSubtitle.replace('{name}', instanceName)}
      loading={loading}
      loadingLabel={t.instances.readingServersDat}
      emptyIcon={Globe}
      emptyLabel={t.instances.noServersFound}
      isEmpty={servers.length === 0}
      toolbar={
        <form className="ui-inline-form" onSubmit={onAdd}>
          <input
            type="text"
            className="ui-input"
            aria-label={t.instances.serverNamePlaceholder}
            placeholder={t.instances.serverNamePlaceholder}
            value={newServerName}
            onChange={(e) => setNewServerName(e.target.value)}
          />
          <input
            type="text"
            className="ui-input"
            aria-label={t.instances.serverIpPlaceholder}
            placeholder={t.instances.serverIpPlaceholder}
            value={newServerIp}
            onChange={(e) => setNewServerIp(e.target.value)}
          />
          <button
            type="submit"
            className="ui-btn"
            disabled={saving || !newServerName.trim() || !newServerIp.trim()}
          >
            <Plus size={18} aria-hidden="true" />
            {t.instances.addServerBtn}
          </button>
        </form>
      }
    >
      {servers.map((server, index) => (
        <li key={`${server.name}-${server.ip}-${index}`} className="ui-row">
          <span className="ui-row-thumb">
            <Globe size={18} aria-hidden="true" />
          </span>
          <div className="ui-row-text">
            <h4 title={server.name}>{server.name}</h4>
            <p>{server.ip}</p>
          </div>
          <button type="button" className="ui-btn quiet" onClick={() => copyIp(server.ip)}>
            {copiedIp === server.ip ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <Copy size={18} aria-hidden="true" />
            )}
            {copiedIp === server.ip ? t.instances.ipCopied : t.instances.copyIp}
          </button>
          <button
            type="button"
            className="ui-icon-btn danger"
            title={t.instances.deleteServerTitle}
            aria-label={t.ui.deleteServerNamed.replace('{name}', server.name)}
            onClick={() => void onDelete(index)}
          >
            <Trash2 size={18} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ContentView>
  );
};

/** Los jars desactivados terminan en `.disabled`; el mod es el mismo. */
const getModName = (filename: string) => filename.replace(/\.disabled$/, '');

interface InstanceModsViewProps {
  mods: LocalModInfo[];
  icons: Record<string, string>;
  instanceName: string;
  loading: boolean;
  onOpenFolder: () => void;
  onToggle: (mod: LocalModInfo) => void;
  onDelete: (filename: string) => void;
  t: T;
}

export const InstanceModsView: React.FC<InstanceModsViewProps> = ({
  mods,
  icons,
  instanceName,
  loading,
  onOpenFolder,
  onToggle,
  onDelete,
  t,
}) => (
  <ContentView
    title={t.instances.tabMods}
    subtitle={t.instances.modsSubtitle.replace('{name}', instanceName)}
    loading={loading}
    loadingLabel={t.instances.scanningMods}
    emptyIcon={Box}
    emptyLabel={t.instances.noModsFound}
    isEmpty={mods.length === 0}
    action={
      <button type="button" className="ui-btn" onClick={onOpenFolder}>
        <FolderOpen size={18} aria-hidden="true" />
        {t.instances.openModsFolder}
      </button>
    }
  >
    {mods.map((mod) => (
      <li key={mod.filename} className={`ui-row ${mod.enabled ? '' : 'is-disabled'}`}>
        <span className="ui-row-thumb is-mod">
          {icons[getModName(mod.filename)] ? (
            <img src={icons[getModName(mod.filename)]} alt="" loading="lazy" decoding="async" />
          ) : (
            <Box size={18} aria-hidden="true" />
          )}
        </span>
        <div className="ui-row-text">
          <h4 title={mod.filename}>{getModName(mod.filename)}</h4>
          <p>
            {[
              mod.official ? t.instances.modOfficial : t.instances.modCommunity,
              `${(mod.size_bytes / (1024 * 1024)).toFixed(2)} MB`,
              mod.enabled ? t.instances.modActive : t.instances.modDisabled,
            ].join(' · ')}
          </p>
        </div>
        <button type="button" className="ui-btn quiet" onClick={() => onToggle(mod)}>
          {mod.enabled ? t.instances.modDisableBtn : t.instances.modEnableBtn}
        </button>
        {!mod.official && (
          <button
            type="button"
            className="ui-icon-btn danger"
            title={t.instances.modDeleteTitle}
            aria-label={t.ui.deleteModNamed.replace('{name}', mod.filename)}
            onClick={() => onDelete(mod.filename)}
          >
            <Trash2 size={18} aria-hidden="true" />
          </button>
        )}
      </li>
    ))}
  </ContentView>
);
