import React, { useState, Suspense } from 'react';
import { Check, Copy, FileText, RefreshCw, X } from '../icons';
import { useT } from '../../store/launcherStore';
import type { TranslationDictionary } from '../../i18n';
import type { CrashDiagnosis } from '../../services/crashDoctorService';

const LogViewerModal = React.lazy(() =>
  import('./LogViewerModal').then((m) => ({ default: m.LogViewerModal })),
);

type CrashTexts = TranslationDictionary['crashModal'];
type TelemetryStatus = 'idle' | 'sending' | 'sent' | 'error';

interface CrashTelemetryButtonProps {
  diagnosis: CrashDiagnosis;
  exitCode: number;
  t: CrashTexts;
}

/** Envía el diagnóstico sanitizado solo cuando el usuario pulsa el botón. */
const CrashTelemetryButton: React.FC<CrashTelemetryButtonProps> = ({ diagnosis, exitCode, t }) => {
  const [status, setStatus] = useState<TelemetryStatus>('idle');
  const labels: Record<TelemetryStatus, string> = {
    idle: t.sendReport,
    sending: t.sendingReport,
    sent: t.reportSent,
    error: t.reportFailed,
  };

  const handleSend = async () => {
    setStatus('sending');
    const ok = await import('../../services/crashDoctorService')
      .then((m) => m.submitCrashTelemetry(diagnosis, exitCode))
      .catch(() => false);
    if (ok) {
      setStatus('sent');
      return;
    }
    setStatus('error');
    setTimeout(() => setStatus('idle'), 3000);
  };

  return (
    <button
      type="button"
      className="ui-btn"
      onClick={handleSend}
      disabled={status === 'sending' || status === 'sent'}
      title={t.sendReportTooltip}
    >
      {labels[status]}
    </button>
  );
};

interface CrashReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRetry: () => void;
  onOpenOomAssistant?: () => void;
  crashReason?: string;
  crashDetails?: string;
  exitCode?: number;
  gameDir?: string;
  offendingMod?: string;
  suggestedAction?: CrashDiagnosis['suggested_action'];
  crashType?: CrashDiagnosis['crash_type'];
}

/** El diagnóstico de Rust llega solo en español: aquí se cuenta en el idioma del launcher. */
const describeCrash = (
  t: CrashTexts,
  crashType: CrashDiagnosis['crash_type'],
  suggestedAction: CrashReportModalProps['suggestedAction'],
  offendingMod?: string,
) => {
  const hasBrokenOptions = crashType === 'CORRUPTED_CONFIG' && suggestedAction === 'RESET_OPTIONS';
  const { title, text } = t.diagnosis[hasBrokenOptions ? 'CORRUPTED_OPTIONS' : crashType];
  return { title, text: text.replace('{mod}', offendingMod ?? t.unknownMod) };
};

interface QuickFix {
  label: string;
  busyLabel: string;
  run: () => Promise<unknown>;
}

const resolveQuickFix = (
  t: CrashTexts,
  { gameDir, offendingMod, suggestedAction }: CrashReportModalProps,
): QuickFix | null => {
  if (!gameDir) return null;
  const loadDoctor = () => import('../../services/crashDoctorService');
  if (suggestedAction === 'DISABLE_MOD' && offendingMod) {
    return {
      label: t.disableModAction,
      busyLabel: t.disablingMod,
      run: () => loadDoctor().then((m) => m.fixOffendingMod(gameDir, offendingMod)),
    };
  }
  if (suggestedAction === 'RESET_OPTIONS') {
    return {
      label: t.resetOptionsAction,
      busyLabel: t.resettingOptions,
      run: () => loadDoctor().then((m) => m.resetOptionsTxt(gameDir)),
    };
  }
  return null;
};

const ranOutOfMemory = ({
  suggestedAction,
  exitCode,
  crashReason,
  crashDetails,
}: CrashReportModalProps): boolean =>
  suggestedAction === 'INCREASE_RAM' ||
  exitCode === 137 ||
  /out of memory|heap space|could not reserve/i.test(`${crashReason ?? ''} ${crashDetails ?? ''}`);

interface CrashActionsProps {
  modal: CrashReportModalProps;
  t: CrashTexts;
  onFeedback: (feedback: CrashFeedback) => void;
}

interface CrashFeedback {
  failed: boolean;
  text: string;
}

/** Si hay arreglo conocido es la acción principal; si no, reintentar y poder avisar del fallo. */
const CrashActions: React.FC<CrashActionsProps> = ({ modal, t, onFeedback }) => {
  const [isFixing, setIsFixing] = useState(false);
  const { onRetry, onClose, onOpenOomAssistant, crashReason, crashDetails, exitCode = 1 } = modal;
  const quickFix = resolveQuickFix(t, modal);

  const applyQuickFix = async (fix: QuickFix) => {
    setIsFixing(true);
    try {
      await fix.run();
      onFeedback({ failed: false, text: t.fixDone });
      setTimeout(onRetry, 1000);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      onFeedback({ failed: true, text: t.fixFailed.replace('{error}', reason) });
    } finally {
      setIsFixing(false);
    }
  };

  if (quickFix) {
    return (
      <>
        <button type="button" className="ui-btn" onClick={onRetry} disabled={isFixing}>
          {t.retry}
        </button>
        <button
          type="button"
          className="ui-btn primary"
          onClick={() => applyQuickFix(quickFix)}
          disabled={isFixing}
        >
          {isFixing ? quickFix.busyLabel : quickFix.label}
        </button>
      </>
    );
  }

  if (onOpenOomAssistant && ranOutOfMemory(modal)) {
    return (
      <>
        <button type="button" className="ui-btn" onClick={onRetry}>
          {t.retry}
        </button>
        <button
          type="button"
          className="ui-btn primary"
          onClick={() => {
            onClose();
            onOpenOomAssistant();
          }}
        >
          {t.fixOomAssistant}
        </button>
      </>
    );
  }

  return (
    <>
      <CrashTelemetryButton
        diagnosis={{
          crash_type: modal.crashType ?? 'GENERIC_CRASH',
          title: crashReason ?? t.title,
          explanation: crashDetails ?? '',
          offending_mod: modal.offendingMod,
          recommendation: '',
          suggested_action: modal.suggestedAction,
          log_snippet: crashDetails,
        }}
        exitCode={exitCode}
        t={t}
      />
      <button type="button" className="ui-btn primary" onClick={onRetry}>
        <RefreshCw size={18} aria-hidden="true" />
        {t.retry}
      </button>
    </>
  );
};

export const CrashReportModal: React.FC<CrashReportModalProps> = (props) => {
  const {
    isOpen,
    onClose,
    onRetry,
    onOpenOomAssistant,
    crashReason,
    crashDetails,
    exitCode = 1,
    gameDir,
    offendingMod,
    suggestedAction,
    crashType = 'GENERIC_CRASH',
  } = props;
  const t = useT().crashModal;

  const [copied, setCopied] = useState(false);
  const [isLogViewerOpen, setIsLogViewerOpen] = useState(false);
  const [feedback, setFeedback] = useState<CrashFeedback | null>(null);

  if (!isOpen) return null;

  const { title, text } = describeCrash(t, crashType, suggestedAction, offendingMod);

  const handleCopyReport = async () => {
    const report = `${t.reportHeader}\n${t.reportReason}: ${crashReason ?? title}\n${t.reportExitCode}: ${exitCode}\n${t.reportDetails}:\n${crashDetails}`;
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.warn('Could not copy crash report:', e);
    }
  };

  return (
    <>
      <div className="papyrus-modal-overlay">
        <dialog open className="ui-dialog ui-report" aria-labelledby="crash-dialog-title">
          <header className="ui-report-header">
            <div>
              <h2 id="crash-dialog-title">{t.title}</h2>
              <p className="ui-report-code">
                {t.exitCodeBadge.replace('{code}', String(exitCode))}
              </p>
            </div>
            <button
              type="button"
              className="ui-icon-btn"
              onClick={onClose}
              aria-label={t.closeAria}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="ui-report-diagnosis">
            <h3>{title}</h3>
            <p>{text}</p>
          </div>

          {crashDetails && (
            <section className="ui-report-log">
              <div className="ui-report-log-bar">
                <span>{t.stackTraceHeader}</span>
                <button
                  type="button"
                  className="ui-btn quiet"
                  onClick={handleCopyReport}
                  aria-label={copied ? t.copied : t.copyReport}
                >
                  {copied ? (
                    <Check size={18} aria-hidden="true" />
                  ) : (
                    <Copy size={18} aria-hidden="true" />
                  )}
                  {copied ? t.copied : t.copy}
                </button>
              </div>
              <pre>{crashDetails}</pre>
            </section>
          )}

          {feedback && (
            <output className={feedback.failed ? 'is-error' : 'is-success'}>
              {feedback.text}
            </output>
          )}

          <div className="ui-report-actions">
            <button
              type="button"
              className="ui-btn quiet"
              onClick={() => setIsLogViewerOpen(true)}
              title={t.viewLogsTooltip}
            >
              <FileText size={18} aria-hidden="true" />
              {t.viewLogs}
            </button>
            <CrashActions
              modal={{ ...props, onRetry, onOpenOomAssistant, gameDir }}
              t={t}
              onFeedback={setFeedback}
            />
          </div>
        </dialog>
      </div>

      {isLogViewerOpen && (
        <Suspense fallback={null}>
          <LogViewerModal
            isOpen={isLogViewerOpen}
            onClose={() => setIsLogViewerOpen(false)}
            defaultTab="minecraft"
          />
        </Suspense>
      )}
    </>
  );
};
