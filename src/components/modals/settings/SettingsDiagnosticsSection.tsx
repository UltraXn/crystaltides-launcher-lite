import React from 'react';
import { FileText, FolderOpen } from '../../icons';
import { invoke } from '@tauri-apps/api/core';
import { useT } from '../../../store/launcherStore';
import { ChoiceGroup } from '../../common/ChoiceGroup';
import { SettingsBlock } from './SettingsControls';

export interface SettingsDiagnosticsSectionProps {
  launcherDir: string;
  javaDistribution: 'adoptium' | 'graalvm';
  setJavaDistribution: (v: 'adoptium' | 'graalvm') => void;
  onOpenLogViewer: () => void;
  t: ReturnType<typeof useT>;
}

export const SettingsDiagnosticsSection: React.FC<SettingsDiagnosticsSectionProps> = ({
  launcherDir,
  javaDistribution,
  setJavaDistribution,
  onOpenLogViewer,
  t,
}) => (
  <>
    <SettingsBlock title={t.settings.launcherDirTitle}>
      <input
        type="text"
        className="ui-input mono"
        value={launcherDir}
        readOnly
        aria-label={t.settings.launcherDirAria}
      />
    </SettingsBlock>

    <SettingsBlock
      title={t.settings.javaRuntimeSectionTitle}
      description={t.settings.javaRuntimeSectionDesc}
    >
      <ChoiceGroup
        label={t.settings.javaRuntimeSectionTitle}
        value={javaDistribution}
        options={[
          { value: 'graalvm', label: t.settings.graalvmLabel },
          { value: 'adoptium', label: t.settings.adoptiumLabel },
        ]}
        onChange={setJavaDistribution}
      />
    </SettingsBlock>

    <SettingsBlock title={t.settings.diagnosticsTitle} description={t.settings.diagnosticsDesc}>
      <div className="settings-options">
        <button type="button" className="ui-btn" onClick={onOpenLogViewer}>
          <FileText size={18} />
          {t.settings.viewLogsBtn}
        </button>
        <button
          type="button"
          className="ui-btn quiet"
          onClick={() => invoke('open_logs_folder').catch(() => {})}
        >
          <FolderOpen size={18} />
          {t.settings.openLogsFolderBtn}
        </button>
      </div>
    </SettingsBlock>
  </>
);
