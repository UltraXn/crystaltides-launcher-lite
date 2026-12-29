import React from 'react';
import { ArrowLeft, Box, Compass, Globe, Layers, Settings } from '../../icons';
import { launcherActions, useT } from '../../../store/launcherStore';
import type { InstanceModalTab } from '../InstancesModal';

const SECTIONS = [
  { id: 'list', icon: Layers, label: 'tabInstances' },
  { id: 'saves', icon: Compass, label: 'tabWorlds' },
  { id: 'servers', icon: Globe, label: 'tabServers' },
  { id: 'mods', icon: Box, label: 'tabMods' },
] as const;

const OWN_SECTIONS: InstanceModalTab[] = ['saves', 'servers', 'mods'];

interface InstancesSidebarProps {
  activeTab: InstanceModalTab;
  onSelect: (tab: InstanceModalTab) => void;
  t: ReturnType<typeof useT>;
}

export const InstancesSidebar: React.FC<InstancesSidebarProps> = ({ activeTab, onSelect, t }) => {
  // Crear, editar e importar pertenecen a la sección de instancias
  const current = OWN_SECTIONS.includes(activeTab) ? activeTab : 'list';
  return (
    <nav className="settings-sidebar" aria-label={t.instances.title}>
      <span id="instances-modal-title" className="settings-sidebar-title">
        {t.instances.title}
      </span>
      {SECTIONS.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          type="button"
          className={`settings-nav-item ${id === current ? 'active' : ''}`}
          aria-current={id === current ? 'page' : undefined}
          onClick={() => onSelect(id)}
        >
          <Icon size={18} aria-hidden="true" />
          {t.instances[label]}
        </button>
      ))}
      <button
        type="button"
        className="settings-nav-item settings-nav-bottom"
        onClick={() => launcherActions.openModal('settings')}
      >
        <Settings size={18} aria-hidden="true" />
        {t.settings.navTitle}
      </button>
      <button type="button" className="settings-nav-item" onClick={launcherActions.closeModal}>
        <ArrowLeft size={18} aria-hidden="true" />
        {t.settings.backToHome}
      </button>
    </nav>
  );
};
