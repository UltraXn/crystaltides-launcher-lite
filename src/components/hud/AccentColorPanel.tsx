import React from 'react';
import { X } from '../icons';
import { launcherActions, useT } from '../../store/launcherStore';
import { DEFAULT_ACCENT } from '../../config/accent';
import { AccentPicker } from '../common/AccentPicker';

interface AccentColorPanelProps {
  placement: React.CSSProperties;
  onClose: () => void;
}

export const AccentColorPanel: React.FC<AccentColorPanelProps> = ({ placement, onClose }) => {
  const t = useT();
  return (
    <dialog
      open
      className="hud-panel"
      data-inspector="true"
      aria-label={t.ui.accentTitle}
      style={placement}
    >
      <div className="hud-panel-head compact">
        <span className="hud-panel-title">{t.ui.accentTitle}</span>
        <button
          type="button"
          className="ui-link"
          onClick={() => launcherActions.setAccentColor(DEFAULT_ACCENT)}
        >
          {t.ui.backToAquamarine}
        </button>
        <button
          type="button"
          className="ui-icon-btn"
          onClick={onClose}
          title={t.ui.closeColorPanel}
          aria-label={t.ui.closeColorPanel}
        >
          <X size={18} />
        </button>
      </div>
      <AccentPicker />
    </dialog>
  );
};
