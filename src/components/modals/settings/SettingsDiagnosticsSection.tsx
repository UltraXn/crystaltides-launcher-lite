import React from 'react';
import { FileText, FolderOpen } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { useT } from '../../../store/launcherStore';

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
}) => {
  return (
    <>
      {/* Section 4: Directorio del Launcher */}
      <div className="settings-section">
        <span className="settings-label-title">{t.settings.launcherDirTitle}</span>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            type="text"
            value={launcherDir}
            readOnly
            aria-label={t.settings.launcherDirAria}
            className="settings-dir-input"
            style={{ flex: 1 }}
          />
        </div>
      </div>

      {/* Section 5: Motor de Ejecución Java */}
      <div
        className="settings-section"
        style={{ borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '14px' }}
      >
        <span className="settings-label-title" style={{ color: '#16A085' }}>
          {t.settings.javaRuntimeSectionTitle}
        </span>
        <p
          style={{
            fontSize: '11px',
            color: 'rgba(248, 250, 252, 0.5)',
            margin: '4px 0 10px 0',
          }}
        >
          {t.settings.javaRuntimeSectionDesc}
        </p>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setJavaDistribution('graalvm')}
            className={`dock-preset-pill ${javaDistribution === 'graalvm' ? 'active' : ''}`}
            style={{ fontSize: '11px', padding: '6px 12px' }}
          >
            {t.settings.graalvmLabel}
          </button>
          <button
            type="button"
            onClick={() => setJavaDistribution('adoptium')}
            className={`dock-preset-pill ${javaDistribution === 'adoptium' ? 'active' : ''}`}
            style={{ fontSize: '11px', padding: '6px 12px' }}
          >
            {t.settings.adoptiumLabel}
          </button>
        </div>
      </div>

      {/* Section 6: Diagnóstico y Registros (Logs) */}
      <div
        className="settings-section"
        style={{ borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '14px' }}
      >
        <span className="settings-label-title" style={{ color: '#16A085' }}>
          {t.settings.diagnosticsTitle}
        </span>
        <p
          style={{
            fontSize: '11px',
            color: 'rgba(248, 250, 252, 0.5)',
            margin: '4px 0 10px 0',
          }}
        >
          {t.settings.diagnosticsDesc}
        </p>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button
            type="button"
            onClick={onOpenLogViewer}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(22, 160, 133, 0.14)',
              border: '1px solid rgba(22, 160, 133, 0.35)',
              borderRadius: '8px',
              color: '#16A085',
              fontSize: '12px',
              fontWeight: 600,
              padding: '8px 14px',
              cursor: 'pointer',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
            }}
          >
            <FileText size={14} />
            {t.settings.viewLogsBtn}
          </button>

          <button
            type="button"
            onClick={() => invoke('open_logs_folder').catch(() => {})}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: '8px',
              color: '#e2e8f0',
              fontSize: '12px',
              fontWeight: 600,
              padding: '8px 14px',
              cursor: 'pointer',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
            }}
          >
            <FolderOpen size={14} />
            {t.settings.openLogsFolderBtn}
          </button>
        </div>
      </div>
    </>
  );
};
