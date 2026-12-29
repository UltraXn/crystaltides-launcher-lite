import React from 'react';
import { Copy, FolderDown, FolderOpen, Pencil, Play, Plus, Trash2 } from '../../icons';
import {
  launcherActions,
  useLauncherStore,
  useT,
  WALLPAPERS,
  type LauncherState,
} from '../../../store/launcherStore';
import type { GameInstance } from '../../../services/instanceService';
import { resolveBaseMinecraftVersion } from '../../../services/minecraftMetadataService';
import { extractLoaderVersionFromCompound } from '../../../utils/settingsUtils';
import { isVideoSource } from '../../../utils/wallpaperStorage';
import { getLoaderImageSrc } from '../../common/LoaderIcons';
import { InstanceIconArt } from '../../common/InstanceIconArt';

type T = ReturnType<typeof useT>;

/** La instancia oficial ya se marca como tal en el subtítulo. */
const getDisplayName = (inst: GameInstance): string => {
  if (!inst.isOfficial) return inst.name;
  const trimmed = inst.name.trimEnd();
  const lower = trimmed.toLowerCase();
  for (const suffix of ['(oficial)', '(official)']) {
    if (lower.endsWith(suffix)) {
      return trimmed.slice(0, trimmed.length - suffix.length).trimEnd();
    }
  }
  return inst.name;
};

const describeInstance = (inst: GameInstance, t: T): string => {
  const isVanilla = inst.loaderType === 'vanilla';
  const loaderVersion =
    extractLoaderVersionFromCompound(inst.mcVersion, inst.loaderType) ?? inst.loaderVersion;
  const loaderName = isVanilla ? 'Vanilla' : getLoaderImageSrc(inst.loaderType).alt;
  const parts = [
    inst.isOfficial && t.instances.officialTag,
    `Minecraft ${resolveBaseMinecraftVersion(inst.mcVersion)}`,
    !isVanilla && loaderVersion ? `${loaderName} ${loaderVersion}` : loaderName,
    inst.fullscreen && t.ui.fullscreen,
    !inst.fullscreen &&
      inst.resolutionWidth &&
      inst.resolutionHeight &&
      `${inst.resolutionWidth}×${inst.resolutionHeight}`,
  ];
  return parts.filter(Boolean).join(' · ');
};

const HeroCover: React.FC = () => {
  const activeWallpaperId = useLauncherStore((s: LauncherState) => s.activeWallpaperId);
  const customWallpaperUrl = useLauncherStore((s: LauncherState) => s.customWallpaperUrl);
  const isVideoWallpaper = useLauncherStore((s: LauncherState) => s.isVideoWallpaper);
  const preset = WALLPAPERS.find((w) => w.id === activeWallpaperId) ?? WALLPAPERS[0];
  const url = customWallpaperUrl ?? preset.url;
  return isVideoWallpaper || isVideoSource(url) ? (
    <video className="instance-hero-media" src={url} muted playsInline preload="metadata" />
  ) : (
    <img className="instance-hero-media" src={url} alt="" />
  );
};

interface InstanceHandlers {
  onOpenFolder: (inst: GameInstance) => void;
  onEdit: (inst: GameInstance) => void;
  onDelete: (id: string, name: string) => void;
}

interface InstanceItemProps extends InstanceHandlers {
  inst: GameInstance;
  t: T;
}

const InstanceHero: React.FC<InstanceItemProps & { onPlay: () => void }> = ({
  inst,
  onOpenFolder,
  onEdit,
  onDelete,
  onPlay,
  t,
}) => (
  <article className="instance-hero">
    <div className="instance-hero-cover">
      <HeroCover />
      <div className="instance-hero-identity">
        <InstanceIconArt icon={inst.icon} size={56} />
        <div>
          <h3>{getDisplayName(inst)}</h3>
          <p>{describeInstance(inst, t)}</p>
        </div>
      </div>
    </div>
    <div className="instance-hero-actions">
      <button type="button" className="ui-btn quiet" onClick={() => onOpenFolder(inst)}>
        <FolderOpen size={18} aria-hidden="true" />
        {t.instances.folder}
      </button>
      <button type="button" className="ui-btn quiet" onClick={() => onEdit(inst)}>
        <Pencil size={18} aria-hidden="true" />
        {t.instances.edit}
      </button>
      <button
        type="button"
        className="ui-btn quiet"
        onClick={() => launcherActions.duplicateInstance(inst.id)}
      >
        <Copy size={18} aria-hidden="true" />
        {t.instances.duplicate}
      </button>
      {!inst.isOfficial && (
        <button
          type="button"
          className="ui-btn danger"
          onClick={() => onDelete(inst.id, inst.name)}
        >
          <Trash2 size={18} aria-hidden="true" />
          {t.instances.delete}
        </button>
      )}
      <button type="button" className="ui-btn primary instance-hero-play" onClick={onPlay}>
        <Play size={18} aria-hidden="true" />
        {t.instances.play}
      </button>
    </div>
  </article>
);

const InstanceRow: React.FC<InstanceItemProps> = ({ inst, onOpenFolder, onEdit, onDelete, t }) => {
  const actions = [
    { icon: FolderOpen, label: t.instances.openFolder, run: () => onOpenFolder(inst) },
    { icon: Pencil, label: t.instances.edit, run: () => onEdit(inst) },
    {
      icon: Copy,
      label: t.instances.duplicate,
      run: () => launcherActions.duplicateInstance(inst.id),
    },
  ];
  return (
    <li className="ui-row">
      <InstanceIconArt icon={inst.icon} size={40} />
      <div className="ui-row-text">
        <h4 title={inst.name}>{getDisplayName(inst)}</h4>
        <p>{describeInstance(inst, t)}</p>
      </div>
      {actions.map(({ icon: Icon, label, run }) => (
        <button
          key={label}
          type="button"
          className="ui-icon-btn"
          title={label}
          aria-label={`${label}: ${inst.name}`}
          onClick={run}
        >
          <Icon size={18} aria-hidden="true" />
        </button>
      ))}
      {!inst.isOfficial && (
        <button
          type="button"
          className="ui-icon-btn danger"
          title={t.instances.delete}
          aria-label={`${t.instances.delete}: ${inst.name}`}
          onClick={() => onDelete(inst.id, inst.name)}
        >
          <Trash2 size={18} aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        className="ui-btn"
        onClick={() => launcherActions.selectInstance(inst.id)}
      >
        {t.instances.selectInstance}
      </button>
    </li>
  );
};

interface InstancesListViewProps extends InstanceHandlers {
  instances: GameInstance[];
  activeInstanceId: string | null;
  onCreate: () => void;
  onImport: () => void;
  onPlay: () => void;
  t: T;
}

export const InstancesListView: React.FC<InstancesListViewProps> = ({
  instances,
  activeInstanceId,
  onCreate,
  onImport,
  onPlay,
  t,
  ...handlers
}) => {
  const active = instances.find((inst) => inst.id === activeInstanceId) ?? instances[0];
  const others = instances.filter((inst) => inst !== active);
  return (
    <div className="screen-content">
      <header className="screen-header">
        <h2>{t.instances.listTitle}</h2>
        <button type="button" className="ui-btn" onClick={onImport}>
          <FolderDown size={18} aria-hidden="true" />
          {t.instances.tabImport}
        </button>
        <button type="button" className="ui-btn" onClick={onCreate}>
          <Plus size={18} aria-hidden="true" />
          {t.instances.tabNew}
        </button>
      </header>
      {active ? (
        <InstanceHero inst={active} onPlay={onPlay} t={t} {...handlers} />
      ) : (
        <p className="ui-empty">{t.instances.noInstances}</p>
      )}
      {others.length > 0 && (
        <section className="ui-row-group">
          <h3>{t.instances.othersTitle}</h3>
          <ul>
            {others.map((inst) => (
              <InstanceRow key={inst.id} inst={inst} t={t} {...handlers} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
