import React from 'react';
import { ArrowLeft, Layers } from 'lucide-react';
import { launcherActions, useT } from '../../../store/launcherStore';

export const SETTINGS_CATEGORIES = ['appearance', 'dock', 'extensions', 'system'] as const;

export type SettingsCategory = (typeof SETTINGS_CATEGORIES)[number];

export const getCategoryLabel = (
  category: SettingsCategory,
  t: ReturnType<typeof useT>,
): string =>
  ({
    appearance: t.settings.navAppearance,
    dock: t.settings.navDock,
    extensions: t.settings.navExtensions,
    system: t.settings.navSystem,
  })[category];

export interface SettingsSidebarProps {
  category: SettingsCategory;
  onSelect: (category: SettingsCategory) => void;
  t: ReturnType<typeof useT>;
}

export const SettingsSidebar: React.FC<SettingsSidebarProps> = ({ category, onSelect, t }) => (
  <nav className="settings-sidebar" aria-label={t.settings.title}>
    <span className="settings-sidebar-title">{t.settings.navTitle}</span>
    {SETTINGS_CATEGORIES.map((id) => (
      <button
        key={id}
        type="button"
        className={`settings-nav-item ${id === category ? 'active' : ''}`}
        aria-current={id === category ? 'page' : undefined}
        onClick={() => onSelect(id)}
      >
        {getCategoryLabel(id, t)}
      </button>
    ))}
    <button
      type="button"
      className="settings-nav-item settings-nav-bottom"
      onClick={() => launcherActions.openModal('instances')}
    >
      <Layers size={15} aria-hidden="true" />
      {t.settings.goToInstancesBtn}
    </button>
    <button type="button" className="settings-nav-item" onClick={launcherActions.closeModal}>
      <ArrowLeft size={15} aria-hidden="true" />
      {t.settings.backToHome}
    </button>
  </nav>
);
