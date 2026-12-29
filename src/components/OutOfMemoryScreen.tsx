import React, { useEffect, useState } from 'react';
import { Check, FileText, RefreshCw, X } from './icons';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../store/launcherStore';
import { fetchHardwareProfile } from '../services/hardwareService';

export interface OutOfMemoryScreenProps {
  onClose?: () => void;
  onRetry?: () => void;
  crashReason?: string;
  crashDetails?: string;
  exitCode?: number;
  isFatalCrash?: boolean;
}

/** El navegador recorta `deviceMemory`: solo sirve mientras Rust no da la cifra real. */
function estimateSystemRam(assignedGb: number): number {
  const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number };
  return Math.max(deviceMemory, assignedGb);
}

function useSystemRamGb(assignedGb: number): number {
  const [realGb, setRealGb] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchHardwareProfile().then((profile) => {
      if (!cancelled && profile?.total_memory_mb) {
        setRealGb(Math.round(profile.total_memory_mb / 1024));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return realGb ?? estimateSystemRam(assignedGb);
}

function calculateOptimalRam(systemRamGb: number): number {
  if (systemRamGb <= 4) return 2;
  if (systemRamGb <= 6) return 3;
  if (systemRamGb <= 8) return 4;
  if (systemRamGb <= 12) return 5;
  if (systemRamGb <= 16) return 6;
  if (systemRamGb <= 24) return 8;
  return 10;
}

const GreyCloud: React.FC = () => (
  <svg
    className="oom-cloud"
    viewBox="9.5 2.5 121 78"
    fill="none"
    stroke="var(--text-secondary)"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path
      d="M38 74 C25 74 15 65 15 52 C15 41 23 32 35 31 C38 18 51 9 68 9 C83 9 95 18 100 30 C112 30 122 39 123 50 C125 52 125 54 125 56 C125 67 115 74 104 74 Z"
      fill="#1a2332"
      stroke="#64748b"
    />
    <path d="M48 48 L55 45 L48 42" />
    <path d="M86 48 L79 45 L86 42" />
    <path d="M62 53 Q67 50 72 53" />
  </svg>
);

interface OomActionProps {
  title: string;
  description: string;
  actionLabel: string;
  doneLabel: string;
  done: boolean;
  onApply: () => void;
}

const OomAction: React.FC<OomActionProps> = ({
  title,
  description,
  actionLabel,
  doneLabel,
  done,
  onApply,
}) => (
  <li className="ui-row">
    <div className="ui-row-text">
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
    <button type="button" className="ui-btn" onClick={onApply} disabled={done}>
      {done && <Check size={18} aria-hidden="true" />}
      {done ? doneLabel : actionLabel}
    </button>
  </li>
);

export const OutOfMemoryScreen: React.FC<OutOfMemoryScreenProps> = ({
  onClose,
  onRetry,
  crashReason,
  crashDetails,
  exitCode = 137,
  isFatalCrash = false,
}) => {
  const t = useT();
  const settings = useLauncherStore((s: LauncherState) => s.settings);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const wallpaperMuted = useLauncherStore((s: LauncherState) => s.wallpaperMuted);
  const activeInstance = useLauncherStore(
    (s: LauncherState) => s.instances.find((i) => i.id === s.activeInstanceId) ?? s.instances[0],
  );
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  const assignedGb = activeInstance?.maxRamGb ?? settings.maxRamGb;
  const systemRamGb = useSystemRamGb(assignedGb);
  const optimalRamGb = calculateOptimalRam(systemRamGb);
  const assignedPct = Math.min(100, (assignedGb / systemRamGb) * 100);

  const technicalDetail = [
    t.crashModal.exitCodeBadge.replace('{code}', String(exitCode)),
    crashReason,
    crashDetails,
  ]
    .filter(Boolean)
    .join('\n');

  const handleAdjustRam = () => {
    const ram = { minRamGb: Math.max(1, Math.floor(optimalRamGb / 2)), maxRamGb: optimalRamGb };
    launcherActions.updateSettings(ram);
    if (activeInstance) launcherActions.updateInstanceData(activeInstance.id, ram);
  };

  // Suelta el fondo del dock sin borrar el archivo: vuelve al abrir otra vez el launcher
  const handleFreeLauncherMemory = () => {
    launcherActions.setDockConfig({
      dockBgType: 'default',
      dockBgImage: undefined,
      dockBgVideo: undefined,
    });
  };

  const handleLowPower = () => {
    launcherActions.setDockConfig({ dockBgBlur: 0 });
    launcherActions.setWallpaperMuted(true);
  };

  return (
    <div className="papyrus-modal-overlay">
      <dialog open className="ui-dialog ui-report" aria-labelledby="oom-title">
        <header className="ui-report-header is-centered">
          <GreyCloud />
          <div>
            <h2 id="oom-title">{t.ui.greyCloudTitle}</h2>
            <p>{t.ui.greyCloudText}</p>
          </div>
          {onClose && !isFatalCrash && (
            <button
              type="button"
              className="ui-icon-btn"
              onClick={onClose}
              aria-label={t.ui.closeScreen}
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </header>

        <div className="oom-memory">
          <span>{t.ui.assignedToMinecraft}</span>
          <strong>
            {t.ui.ramOfTotal
              .replace('{used}', String(assignedGb))
              .replace('{total}', String(systemRamGb))}
          </strong>
          <div className="oom-memory-bar">
            <span style={{ width: `${assignedPct}%` }} />
          </div>
        </div>

        <ul className="ui-row-list">
          <OomAction
            title={t.ui.giveRamToGame.replace('{gb}', String(optimalRamGb))}
            description={t.ui.ramLeftForSystem.replace(
              '{gb}',
              String(systemRamGb - optimalRamGb),
            )}
            actionLabel={t.ui.adjust}
            doneLabel={t.ui.adjusted}
            done={assignedGb === optimalRamGb}
            onApply={handleAdjustRam}
          />
          <OomAction
            title={t.ui.freeMemoryNow}
            description={t.ui.purgeMemory}
            actionLabel={t.ui.clean}
            doneLabel={t.ui.freed}
            done={(dockConfig.dockBgType ?? 'default') === 'default'}
            onApply={handleFreeLauncherMemory}
          />
          <OomAction
            title={t.ui.enableLowPower}
            description={t.ui.lowPowerDesc}
            actionLabel={t.ui.enable}
            doneLabel={t.ui.enabled}
            done={!dockConfig.dockBgBlur && wallpaperMuted}
            onApply={handleLowPower}
          />
        </ul>

        {detailsExpanded && (
          <div className="ui-report-log">
            <pre>{technicalDetail}</pre>
          </div>
        )}

        <div className="ui-report-actions">
          <button
            type="button"
            className="ui-btn quiet"
            aria-expanded={detailsExpanded}
            onClick={() => setDetailsExpanded((open) => !open)}
          >
            <FileText size={18} aria-hidden="true" />
            {detailsExpanded ? t.ui.hideRecord : t.ui.showTechnical}
          </button>
          {onClose && (
            <button type="button" className="ui-btn" onClick={onClose}>
              {t.ui.goBack}
            </button>
          )}
          <button
            type="button"
            className="ui-btn primary"
            onClick={onRetry ?? (() => window.location.reload())}
          >
            <RefreshCw size={18} aria-hidden="true" />
            {t.ui.reloadContinue}
          </button>
        </div>
      </dialog>
    </div>
  );
};
