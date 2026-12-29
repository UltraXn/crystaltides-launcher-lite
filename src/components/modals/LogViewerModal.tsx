import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { Copy, Check, Download, FolderOpen, Loader2, RefreshCw, Search, X } from '../icons';
import { useT } from '../../store/launcherStore';
import { Segmented } from '../common/Segmented';

interface LogViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'launcher' | 'minecraft';
}

const parseMinecraftBrackets = (
  bracket1?: string,
  bracket2?: string,
  rawRest?: string,
): { thread: string; level: string; source: string; rest: string } => {
  let thread = '';
  let level = '';
  let source = '';
  let rest = rawRest ?? '';

  if (bracket1) {
    if (bracket1.includes('/')) {
      const parts = bracket1.split('/');
      thread = parts[0];
      level = parts[1];
    } else if (/^(?:INFO|WARN|WARNING|ERROR|FATAL|DEBUG|TRACE)$/i.test(bracket1)) {
      level = bracket1;
    } else {
      thread = bracket1;
    }
  }

  if (bracket2) {
    if (/^(?:INFO|WARN|WARNING|ERROR|FATAL|DEBUG|TRACE)$/i.test(bracket2)) {
      level = bracket2;
    } else {
      source = bracket2;
    }
  }

  if (rest.startsWith(':')) {
    rest = rest.slice(1).trimStart();
  }

  return { thread, level, source, rest };
};

interface LogColumns {
  time: string;
  level: string;
  message: string;
}

/** Lee un bloque `[...]` al inicio y devuelve su contenido y el resto. */
const takeLeadingBracket = (input: string): [string, string] | null => {
  const trimmed = input.trimStart();
  if (!trimmed.startsWith('[')) return null;
  const closeIdx = trimmed.indexOf(']');
  if (closeIdx <= 1) return null;
  return [trimmed.slice(1, closeIdx), trimmed.slice(closeIdx + 1)];
};

/** Separa hora, nivel y mensaje; las líneas sin cabecera (trazas de Java) van enteras. */
const splitLogLine = (text: string): LogColumns => {
  if (!text.startsWith('[')) return { time: '', level: '', message: text };
  const first = takeLeadingBracket(text);
  if (!first) return { time: '', level: '', message: text };
  const [timestamp, afterFirst] = first;
  const second = takeLeadingBracket(afterFirst);
  const bracket1 = second ? second[0] : undefined;
  const afterSecond = second ? second[1] : afterFirst;
  const third = second ? takeLeadingBracket(afterSecond) : null;
  const bracket2 = third ? third[0] : undefined;
  const rawRest = (third ? third[1] : afterSecond).trimStart();
  const { level, rest } = parseMinecraftBrackets(bracket1, bracket2, rawRest);
  const time = /\d{2}:\d{2}:\d{2}/.exec(timestamp)?.[0];
  if (!time) return { time: '', level: '', message: text };
  return { time, level: level.toUpperCase().replace('WARNING', 'WARN'), message: rest };
};

const LogLineItem: React.FC<{ item: ParsedLogLine }> = React.memo(({ item }) => {
  const { time, level, message } = splitLogLine(item.text);
  return (
    <div className={`log-line is-${item.severity}`} title={time ? item.text : undefined}>
      <span className="log-line-number">{item.lineNumber}</span>
      <span className="log-line-time">{time}</span>
      <span className="log-line-level">{level}</span>
      <span className="log-line-message">{message}</span>
    </div>
  );
});

export type LogSeverityFilter = 'all' | 'error' | 'warn';
export type LogActiveTab = 'launcher' | 'minecraft';

export type LogSeverity = 'error' | 'warn' | 'info' | 'other';

export const getLineSeverity = (line: string): LogSeverity => {
  if (/error|fatal|exception|crash|failed/i.test(line)) return 'error';
  if (/warn/i.test(line)) return 'warn';
  if (/info/i.test(line)) return 'info';
  return 'other';
};

export const resolveStreamLogSeverity = (level?: string, line?: string): LogSeverity => {
  if (!level) return getLineSeverity(line ?? '');
  if (/error|fatal/i.test(level)) return 'error';
  if (/warn/i.test(level)) return 'warn';
  if (/info/i.test(level)) return 'info';
  return 'other';
};

export const MAX_LOG_LINES = 5000;
export const MAX_RENDERED_LINES = 1000;

export interface ParsedLogLine {
  id: string;
  lineNumber: number;
  text: string;
  severity: 'error' | 'warn' | 'info' | 'other';
}

const mapIncomingLogEntries = (
  incoming: Array<{ line: string; level?: string }>,
  startLineNum: number,
): ParsedLogLine[] => {
  let lineNum = startLineNum;
  const now = Date.now();
  const entries: ParsedLogLine[] = [];
  for (let idx = 0; idx < incoming.length; idx++) {
    lineNum++;
    const item = incoming[idx];
    entries.push({
      id: `stream-${now}-${idx}-${lineNum}`,
      lineNumber: lineNum,
      text: item.line,
      severity: resolveStreamLogSeverity(item.level, item.line),
    });
  }
  return entries;
};

/** Carpeta real de los registros; el valor inicial solo se ve en el navegador. */
const useLogsDirectory = (isOpen: boolean): string => {
  const [directory, setDirectory] = useState('C:/.crystaltides/logs');
  useEffect(() => {
    if (!isOpen) return;
    invoke<string | null>('get_home_dir')
      .then((home) => {
        if (home) setDirectory(`${home.replace(/\\/g, '/')}/.crystaltides/logs`);
      })
      .catch(() => {});
  }, [isOpen]);
  return directory;
};

function useLogViewer(isOpen: boolean, defaultTab: LogActiveTab) {
  const t = useT();
  const [activeTab, setActiveTab] = useState<LogActiveTab>(defaultTab);
  const [severityFilter, setSeverityFilter] = useState<LogSeverityFilter>('all');
  const [parsedLines, setParsedLines] = useState<ParsedLogLine[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [wrapLines, setWrapLines] = useState<boolean>(true);
  const logContainerRef = useRef<HTMLDivElement>(null);
  const pendingBufferRef = useRef<Array<{ line: string; level?: string }>>([]);

  const fullLogsText = useMemo(() => {
    return parsedLines.map((l) => l.text).join('\n');
  }, [parsedLines]);

  const handleDownload = () => {
    try {
      const blob = new Blob([fullLogsText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeTab === 'launcher' ? 'launcher.log' : 'minecraft.log';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.warn('Error al descargar registros:', err);
    }
  };

  const fetchLogs = React.useCallback(async () => {
    setLoading(true);
    try {
      const cmd = activeTab === 'launcher' ? 'get_launcher_logs' : 'get_minecraft_logs';
      const data = await invoke<string>(cmd, { maxLines: 2000 });
      const lines = typeof data === 'string' && data.trim() ? data.split('\n') : [];
      const capped = lines.length > MAX_LOG_LINES ? lines.slice(-MAX_LOG_LINES) : lines;
      const parsed: ParsedLogLine[] = capped.map((line, idx) => ({
        id: `init-${idx}-${line.slice(0, 16)}`,
        lineNumber: idx + 1,
        text: line,
        severity: getLineSeverity(line),
      }));
      setParsedLines(parsed);
    } catch (e) {
      const errText = `${t.ui.logsReadError}: ${e}`;
      setParsedLines([
        {
          id: 'error-0',
          lineNumber: 1,
          text: errText,
          severity: 'error',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, t.ui]);

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen, fetchLogs]);

  // Streaming en vivo y acumulador de eventos con volcado periódico cada ~100 ms
  useEffect(() => {
    if (!isOpen || activeTab !== 'minecraft') return;

    let cancelled = false;
    let unlistenLog: (() => void) | undefined;
    let unlistenBatch: (() => void) | undefined;

    const timer = setInterval(() => {
      if (pendingBufferRef.current.length === 0) return;
      const incoming = pendingBufferRef.current;
      pendingBufferRef.current = [];

      setParsedLines((prev) => {
        const nextLineNum = prev.length > 0 ? prev[prev.length - 1].lineNumber : 0;
        const newEntries = mapIncomingLogEntries(incoming, nextLineNum);

        const combined = [...prev, ...newEntries];
        return combined.length > MAX_LOG_LINES ? combined.slice(-MAX_LOG_LINES) : combined;
      });
    }, 100);

    import('@tauri-apps/api/event')
      .then(async ({ listen }) => {
        if (cancelled) return;

        // 1. Evento individual game-log y 2. Evento por lotes game-log-batch en paralelo
        const [unLog, unBatch] = await Promise.all([
          listen<{ line: string; level?: string }>('game-log', (event) => {
            if (cancelled || !event.payload?.line) return;
            pendingBufferRef.current.push({
              line: event.payload.line,
              level: event.payload.level,
            });
          }),
          listen<{ lines: Array<{ line: string; level?: string }> }>('game-log-batch', (event) => {
            if (cancelled || !Array.isArray(event.payload?.lines)) return;
            for (const item of event.payload.lines) {
              if (item?.line) {
                pendingBufferRef.current.push(item);
              }
            }
          }),
        ]);

        if (cancelled) {
          unLog();
          unBatch();
        } else {
          unlistenLog = unLog;
          unlistenBatch = unBatch;
        }
      })
      .catch((err) => {
        console.warn('[LogViewer] Error al suscribir eventos de log:', err);
      });

    return () => {
      cancelled = true;
      clearInterval(timer);
      pendingBufferRef.current = [];
      if (unlistenLog) unlistenLog();
      if (unlistenBatch) unlistenBatch();
    };
  }, [isOpen, activeTab]);

  useEffect(() => {
    if (autoScroll && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [parsedLines, autoScroll]);

  const counts = useMemo(() => {
    let errors = 0;
    let warns = 0;
    for (const item of parsedLines) {
      if (item.severity === 'error') errors++;
      else if (item.severity === 'warn') warns++;
    }
    return { errors, warns };
  }, [parsedLines]);

  const filteredLines = useMemo(() => {
    const filter = searchFilter.trim().toLowerCase();
    return parsedLines.filter((item) => {
      if (severityFilter !== 'all' && item.severity !== severityFilter) {
        return false;
      }
      if (filter && !item.text.toLowerCase().includes(filter)) {
        return false;
      }
      return true;
    });
  }, [parsedLines, searchFilter, severityFilter]);

  const displayedLines = useMemo(() => {
    if (filteredLines.length <= MAX_RENDERED_LINES) {
      return filteredLines;
    }
    return filteredLines.slice(-MAX_RENDERED_LINES);
  }, [filteredLines]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullLogsText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Error al copiar registros:', err);
    }
  };

  const handleOpenFolder = async () => {
    try {
      await invoke('open_logs_folder');
    } catch (err) {
      console.warn('Error abriendo carpeta de logs:', err);
    }
  };

  return {
    activeTab,
    setActiveTab,
    severityFilter,
    setSeverityFilter,
    counts,
    logs: fullLogsText,
    parsedLines,
    totalLines: parsedLines.length,
    loading,
    copied,
    searchFilter,
    setSearchFilter,
    autoScroll,
    setAutoScroll,
    logContainerRef,
    filteredLines,
    displayedLines,
    fetchLogs,
    handleCopy,
    wrapLines,
    setWrapLines,
    handleDownload,
    handleOpenFolder,
  };
}

interface LogViewerHeaderProps {
  onOpenFolder: () => void;
  onCopy: () => void;
  copied: boolean;
  onDownload: () => void;
  onRefresh: () => void;
  loading: boolean;
  onClose: () => void;
}

const LogViewerHeader: React.FC<LogViewerHeaderProps> = ({
  onOpenFolder,
  onCopy,
  copied,
  onDownload,
  onRefresh,
  loading,
  onClose,
}) => {
  const t = useT();
  return (
    <header className="log-viewer-header">
      <h2>{t.ui.logsAndDiagnostics}</h2>
      <button type="button" className="ui-btn quiet" onClick={onOpenFolder}>
        <FolderOpen size={18} aria-hidden="true" />
        {t.ui.openFolder}
      </button>
      <button type="button" className="ui-btn quiet" onClick={onDownload}>
        <Download size={18} aria-hidden="true" />
        {t.ui.download}
      </button>
      <button type="button" className="ui-btn quiet" onClick={onCopy}>
        {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
        {copied ? t.ui.copied : t.ui.copy}
      </button>
      <button type="button" className="ui-btn" onClick={onRefresh} disabled={loading}>
        <RefreshCw size={18} className={loading ? 'spin-icon' : ''} aria-hidden="true" />
        {t.ui.refresh}
      </button>
      <button
        type="button"
        className="ui-icon-btn"
        onClick={onClose}
        aria-label={t.ui.closeLogViewer}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </header>
  );
};

interface LogViewerToolbarProps {
  activeTab: LogActiveTab;
  setActiveTab: (tab: LogActiveTab) => void;
  severityFilter: LogSeverityFilter;
  setSeverityFilter: (filter: LogSeverityFilter) => void;
  counts: { errors: number; warns: number };
  searchFilter: string;
  setSearchFilter: (query: string) => void;
  autoScroll: boolean;
  setAutoScroll: (value: boolean) => void;
  wrapLines: boolean;
  setWrapLines: (value: boolean) => void;
}

const LogViewerToolbar: React.FC<LogViewerToolbarProps> = ({
  activeTab,
  setActiveTab,
  severityFilter,
  setSeverityFilter,
  counts,
  searchFilter,
  setSearchFilter,
  autoScroll,
  setAutoScroll,
  wrapLines,
  setWrapLines,
}) => {
  const t = useT();
  const files: Array<{ id: LogActiveTab; label: string }> = [
    { id: 'minecraft', label: 'Minecraft' },
    { id: 'launcher', label: 'Launcher' },
  ];
  const severities: Array<{ id: LogSeverityFilter; label: string }> = [
    { id: 'all', label: t.ui.all },
    { id: 'warn', label: `${t.ui.logWarnings} ${counts.warns}` },
    { id: 'error', label: `${t.ui.logErrors} ${counts.errors}` },
  ];
  return (
    <div className="log-viewer-filters">
      <Segmented>
        {files.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={activeTab === id}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </Segmented>
      <Segmented>
        {severities.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={severityFilter === id}
            onClick={() => setSeverityFilter(id)}
          >
            {label}
          </button>
        ))}
      </Segmented>
      <div className="log-viewer-search">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          className="ui-input"
          value={searchFilter}
          onChange={(e) => setSearchFilter(e.target.value)}
          placeholder={t.ui.filterByText}
          aria-label={t.ui.filterLogsByText}
        />
      </div>
      <label className="ui-check">
        <input
          type="checkbox"
          className="papyrus-checkbox"
          checked={wrapLines}
          onChange={(e) => setWrapLines(e.target.checked)}
        />
        {t.ui.wrapLines}
      </label>
      <label className="ui-check">
        <input
          type="checkbox"
          className="papyrus-checkbox"
          checked={autoScroll}
          onChange={(e) => setAutoScroll(e.target.checked)}
        />
        {t.ui.autoScroll}
      </label>
    </div>
  );
};

interface LogViewerBodyProps {
  logContainerRef: React.RefObject<HTMLDivElement | null>;
  activeTab: LogActiveTab;
  loading: boolean;
  totalParsedCount: number;
  searchFilter: string;
  filteredCount: number;
  displayedLines: ParsedLogLine[];
  wrapLines: boolean;
}

const LogViewerBody: React.FC<LogViewerBodyProps> = ({
  logContainerRef,
  activeTab,
  loading,
  totalParsedCount,
  searchFilter,
  filteredCount,
  displayedLines,
  wrapLines,
}) => {
  const t = useT();
  const renderNote = () => {
    if (loading && totalParsedCount === 0) {
      return (
        <output className="log-note">
          <Loader2 size={18} className="spin-icon" aria-hidden="true" />
          {t.ui.loadingLogs}
        </output>
      );
    }
    if (totalParsedCount === 0) {
      return (
        <p className="log-note">
          {activeTab === 'launcher' ? t.ui.noLauncherLog : t.ui.noMinecraftLogYet}
        </p>
      );
    }
    if (filteredCount === 0) {
      const query = searchFilter.trim();
      return (
        <p className="log-note">
          {query ? t.ui.noMatchesFor.replace('{query}', query) : t.ui.noMatches}
        </p>
      );
    }
    if (filteredCount > displayedLines.length) {
      return (
        <p className="log-note">
          {t.ui.showingLast
            .replace('{shown}', String(displayedLines.length))
            .replace('{total}', String(filteredCount))}
        </p>
      );
    }
    return null;
  };
  return (
    <div ref={logContainerRef} className={`log-lines ${wrapLines ? 'is-wrapped' : ''}`}>
      {renderNote()}
      {displayedLines.map((item) => (
        <LogLineItem key={item.id} item={item} />
      ))}
    </div>
  );
};

interface LogViewerFooterProps {
  filteredCount: number;
  totalLines: number;
  path: string;
}

const LogViewerFooter: React.FC<LogViewerFooterProps> = ({
  filteredCount,
  totalLines,
  path,
}) => {
  const t = useT();
  const allLines = totalLines === 1 ? t.ui.oneLine : t.ui.lineCount;
  const pattern = filteredCount === totalLines ? allLines : t.ui.filteredLineCount;
  return (
    <footer className="log-viewer-footer">
      <span>
        {pattern.replace('{count}', String(filteredCount)).replace('{total}', String(totalLines))}
      </span>
      <span className="mono">{path}</span>
    </footer>
  );
};

export const LogViewerModal: React.FC<LogViewerModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'launcher',
}) => {
  const t = useT();
  const {
    activeTab,
    setActiveTab,
    severityFilter,
    setSeverityFilter,
    counts,
    loading,
    copied,
    searchFilter,
    setSearchFilter,
    autoScroll,
    setAutoScroll,
    wrapLines,
    setWrapLines,
    handleDownload,
    logContainerRef,
    filteredLines,
    displayedLines,
    totalLines,
    fetchLogs,
    handleCopy,
    handleOpenFolder,
  } = useLogViewer(isOpen, defaultTab);
  const logsDirectory = useLogsDirectory(isOpen);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen]);

  if (!isOpen) return null;

  const modalContent = (
    <div className="papyrus-modal-overlay log-viewer-overlay">
      <button
        type="button"
        aria-label={t.ui.closeLogViewer}
        tabIndex={-1}
        className="ui-scrim-close"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />
      <dialog open aria-label={t.ui.logViewer} className="ui-dialog log-viewer-dialog">
        <LogViewerHeader
          onOpenFolder={handleOpenFolder}
          onCopy={handleCopy}
          copied={copied}
          onDownload={handleDownload}
          onRefresh={fetchLogs}
          loading={loading}
          onClose={onClose}
        />
        <LogViewerToolbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          severityFilter={severityFilter}
          setSeverityFilter={setSeverityFilter}
          counts={counts}
          searchFilter={searchFilter}
          setSearchFilter={setSearchFilter}
          autoScroll={autoScroll}
          setAutoScroll={setAutoScroll}
          wrapLines={wrapLines}
          setWrapLines={setWrapLines}
        />
        <LogViewerBody
          logContainerRef={logContainerRef}
          activeTab={activeTab}
          loading={loading}
          totalParsedCount={totalLines}
          searchFilter={searchFilter}
          filteredCount={filteredLines.length}
          displayedLines={displayedLines}
          wrapLines={wrapLines}
        />
        <LogViewerFooter
          filteredCount={filteredLines.length}
          totalLines={totalLines}
          path={`${logsDirectory}/${activeTab}.log`}
        />
      </dialog>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
