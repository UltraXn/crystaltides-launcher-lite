import React from 'react';
import { useT } from '../../../store/launcherStore';

export interface SettingsAdvancedSectionProps {
  keepLauncher: boolean;
  setKeepLauncher: (b: boolean) => void;
  disableBgAnim: boolean;
  setDisableBgAnim: (b: boolean) => void;
  disableAnimations: boolean;
  setDisableAnimations: (b: boolean) => void;
  disableHardwareAccel: boolean;
  onHardwareAccelToggle: (b: boolean) => void;
  t: ReturnType<typeof useT>;
}

export const SettingsAdvancedSection: React.FC<SettingsAdvancedSectionProps> = ({
  keepLauncher,
  setKeepLauncher,
  disableBgAnim,
  setDisableBgAnim,
  disableAnimations,
  setDisableAnimations,
  disableHardwareAccel,
  onHardwareAccelToggle,
  t,
}) => {
  return (
    <div className="settings-section">
      <span className="settings-label-title">{t.settings.advancedOptionsTitle}</span>
      <div className="settings-grid-checkboxes">
        <div className="settings-col-checkboxes">
          <label htmlFor="settings-keep-launcher" className="settings-checkbox-item">
            <input
              id="settings-keep-launcher"
              type="checkbox"
              checked={keepLauncher}
              onChange={(e) => setKeepLauncher(e.target.checked)}
              className="papyrus-checkbox"
            />
            <span className="checkbox-text">{t.settings.keepLauncher}</span>
          </label>

          <label htmlFor="settings-disable-bg-anim" className="settings-checkbox-item">
            <input
              id="settings-disable-bg-anim"
              type="checkbox"
              checked={disableBgAnim}
              onChange={(e) => setDisableBgAnim(e.target.checked)}
              className="papyrus-checkbox"
            />
            <span className="checkbox-text">{t.settings.disableBgAnim}</span>
          </label>
        </div>

        <div className="settings-col-checkboxes">
          <label htmlFor="settings-disable-animations" className="settings-checkbox-item">
            <input
              id="settings-disable-animations"
              type="checkbox"
              checked={disableAnimations}
              onChange={(e) => setDisableAnimations(e.target.checked)}
              className="papyrus-checkbox"
            />
            <span className="checkbox-text">{t.settings.disableAnimations}</span>
          </label>

          <label
            htmlFor="settings-disable-hw-accel"
            className="settings-checkbox-item"
            aria-label={`${t.settings.disableHwAccel} ${t.settings.requiresRestart}`}
          >
            <input
              id="settings-disable-hw-accel"
              type="checkbox"
              checked={disableHardwareAccel}
              onChange={(e) => onHardwareAccelToggle(e.target.checked)}
              className="papyrus-checkbox"
            />
            <span className="checkbox-multi-line">
              <span className="checkbox-text">{t.settings.disableHwAccel}</span>
              <span className="checkbox-subtext">{t.settings.requiresRestart}</span>
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
