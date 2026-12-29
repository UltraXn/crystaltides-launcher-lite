import React from 'react';
import { useT } from '../../../store/launcherStore';
import { SettingsBlock } from './SettingsControls';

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

interface CheckOptionProps {
  label: string;
  checked: boolean;
  onChange: (b: boolean) => void;
}

const CheckOption: React.FC<CheckOptionProps> = ({ label, checked, onChange }) => (
  <label className="ui-check">
    <input
      type="checkbox"
      className="papyrus-checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
    />
    {label}
  </label>
);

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
}) => (
  <SettingsBlock title={t.settings.advancedOptionsTitle}>
    <CheckOption
      label={t.settings.keepLauncher}
      checked={keepLauncher}
      onChange={setKeepLauncher}
    />
    <CheckOption
      label={t.settings.disableBgAnim}
      checked={disableBgAnim}
      onChange={setDisableBgAnim}
    />
    <CheckOption
      label={t.settings.disableAnimations}
      checked={disableAnimations}
      onChange={setDisableAnimations}
    />
    <CheckOption
      label={`${t.settings.disableHwAccel} ${t.settings.requiresRestart}`}
      checked={disableHardwareAccel}
      onChange={onHardwareAccelToggle}
    />
  </SettingsBlock>
);
