import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import {
  Terminal,
  Copy,
  Check,
  RefreshCw,
  FolderOpen,
  X,
  Search,
  FileText,
  ArrowDownToLine,
  AlertCircle,
  AlertTriangle,
  Info,
  Download,
  WrapText,
} from '../icons';
import { useT } from '../../store/launcherStore';
import { uiText } from '../../i18n/uiText';

interface LogViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'launcher' | 'minecraft';
}

const resolveBadgeStyle = (
  isError: boolean,
  isWarn: boolean,
  isInfo: boolean,
): React.CSSProperties => {
  const base: React.CSSProperties = {
    display: 'inline-block',
    padding: '1px 5px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 600,
    marginRight: '6px',
    lineHeight: '1.2',
  };

  if (isError) {
    return {
      ...base,
      background: 'rgba(var(--danger-rgb), 0.18)',
      color: 'var(--danger)',
      border: '1px solid rgba(var(--danger-rgb), 0.35)',
    };
  }
  if (isWarn) {
    return {
      ...base,
      background: 'rgba(var(--warning-rgb), 0.18)',
      color: 'var(--warning)',
      border: '1px solid rgba(var(--warning-rgb), 0.35)',
    };
  }
  if (isInfo) {
    return {
      ...base,
      background: 'rgba(var(--accent-rgb), 0.18)',
      color: 'var(--accent-text)',
      border: '1px solid rgba(var(--accent-rgb), 0.35)',
    };
  }
  return {
    ...base,
    background: 'rgba(255, 255, 255, 0.08)',
    color: 'var(--text-secondary)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
  };
};

const getRestTextColor = (isError: boolean, isWarn: boolean): string => {
  if (isError) return '#fca5a5';
  if (isWarn) return '#fde047';
  return '#e2e8f0';
};

const getFallbackTextColor = (text: string): string => {
  if (/error|fatal|crash|failed/i.test(text)) return '#fca5a5';
  if (/warn/i.test(text)) return '#fde047';
  return '#cbd5e1';
};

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

const renderFormattedLogLine = (text: string) => {
  // 1. Java stack trace frame
  if (/^\s*at\s+/.test(text)) {
    return (
      <span style={{ color: 'var(--text-secondary)', paddingLeft: '14px' }}>
        <span style={{ color: 'var(--danger)', opacity: 0.7, marginRight: '6px' }}>↳</span>
        {text.trim()}
      </span>
    );
  }

  // 2. Exception / Error headlines
  if (/Exception in thread|Caused by:|java\.[\w.]+(?:Exception|Error):/i.test(text)) {
    return <span style={{ color: 'var(--danger)', fontWeight: 600 }}>{text}</span>;
  }

  // 3. Match timestamps: [YYYY-MM-DD HH:mm:ss.SSS] or [HH:mm:ss] or [HH:mm:ss.SSS]
  const match = /^(\[[^\]]+\])(?:\s*\[([^\]]+)\])?(?:\s*\[([^\]]+)\])?\s*(.*)$/.exec(text);

  if (match) {
    const [, timestamp, bracket1, bracket2, rawRest] = match;
    const { thread, level, source, rest } = parseMinecraftBrackets(bracket1, bracket2, rawRest);
    const isError = /error|fatal/i.test(level) || /error|fatal|exception|crash|failed/i.test(text);
    const isWarn = /warn/i.test(level);
    const isInfo = /info/i.test(level);
    const badgeStyle = resolveBadgeStyle(isError, isWarn, isInfo);

    return (
      <span
        style={{ display: 'inline-flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '5px' }}
      >
        <span style={{ color: 'var(--text-muted)', fontSize: '11px', userSelect: 'none' }}>{timestamp}</span>
        {thread && (
          <span style={{ color: 'var(--text-secondary)', fontSize: '11px', opacity: 0.85 }}>[{thread}]</span>
        )}
        {level && <span style={badgeStyle}>{level.toUpperCase()}</span>}
        {source && (
          <span style={{ color: 'var(--accent-text)', opacity: 0.95, fontWeight: 600, fontSize: '11px' }}>
            [{source}]
          </span>
        )}
        <span style={{ color: getRestTextColor(isError, isWarn) }}>{rest}</span>
      </span>
    );
  }

  return <span style={{ color: getFallbackTextColor(text) }}>{text}</span>;
};

const LogLineItem: React.FC<{
  item: { id: string; lineNumber: number; text: string };
  wrapLines: boolean;
}> = React.memo(({ item, wrapLines }) => (
  <div
    className="log-line-row"
    style={{
      whiteSpace: wrapLines ? 'pre-wrap' : 'pre',
      wordBreak: wrapLines ? 'break-word' : 'normal',
    }}
  >
    <span
      style={{
        width: '38px',
        textAlign: 'right',
        color: 'var(--text-muted)',
        fontSize: '11px',
        userSelect: 'none',
        flexShrink: 0,
        fontVariantNumeric: 'tabular-nums',
        borderRight: '1px solid rgba(255, 255, 255, 0.06)',
        paddingRight: '6px',
        marginRight: '2px',
      }}
    >
      {item.lineNumber}
    </span>
    <div style={{ flex: 1, minWidth: 0 }}>{renderFormattedLogLine(item.text)}</div>
  </div>
));

export type LogSeverityFilter = 'all' | 'error' | 'warn' | 'info';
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
      const fallback =
        activeTab === 'launcher'
          ? t.ui.noLauncherLog
          : t.ui.noMinecraftLogYet;
      const data = await invoke<string>(cmd, { maxLines: 2000 });
      const cleanData = typeof data === 'string' ? data.trim() : '';
      const textToParse = cleanData ? data : fallback;
      const lines = textToParse.split('\n');
      const capped = lines.length > MAX_LOG_LINES ? lines.slice(-MAX_LOG_LINES) : lines;
      const parsed: ParsedLogLine[] = capped.map((line, idx) => ({
        id: `init-${idx}-${line.slice(0, 16)}`,
        lineNumber: idx + 1,
        text: line,
        severity: getLineSeverity(line),
      }));
      setParsedLines(parsed);
    } catch (e) {
      const errText = `Error al obtener registros: ${e}`;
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
        const base =
          prev.length === 1 && prev[0].text.startsWith(t.ui.noGameLog)
            ? []
            : prev;

        const nextLineNum = base.length > 0 ? base[base.length - 1].lineNumber : 0;
        const newEntries = mapIncomingLogEntries(incoming, nextLineNum);

        const combined = [...base, ...newEntries];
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
    let infos = 0;
    for (const item of parsedLines) {
      if (item.severity === 'error') errors++;
      else if (item.severity === 'warn') warns++;
      else if (item.severity === 'info') infos++;
    }
    return { errors, warns, infos, total: parsedLines.length };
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
  <div
    style={{
      padding: '13px 18px',
      borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      background: 'rgba(10, 16, 27, 0.85)',
      flexShrink: 0,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
      <div
        style={{
          width: '34px',
          height: '34px',
          borderRadius: '9px',
          background: 'rgba(var(--accent-rgb), 0.2)',
          border: '1px solid rgba(var(--accent-rgb), 0.35)',
          boxShadow: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Terminal size={17} color="var(--accent-text)" />
      </div>
      <div style={{ minWidth: 0 }}>
        <h2
          style={{
            fontSize: '14px',
            fontWeight: 600,
            margin: 0,
            color: 'var(--text-primary)',
            lineHeight: 1.2,
          }}
        >
          {t.ui.logsAndDiagnostics}
        </h2>
        <span
          style={{
            fontSize: '11px',
            color: 'var(--text-secondary)',
            display: 'block',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            marginTop: '2px',
          }}
        >
          {t.ui.logsSubtitle}
        </span>
      </div>
    </div>

    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
      <button
        type="button"
        onClick={onOpenFolder}
        title={t.ui.openInExplorer}
        className="log-header-btn"
      >
        <FolderOpen size={13} />
        <span>{t.ui.openFolder}</span>
      </button>

      <button
        type="button"
        onClick={onDownload}
        title={t.ui.downloadLogFile}
        className="log-header-btn"
      >
        <Download size={13} />
        <span>{t.ui.download}</span>
      </button>

      <button
        type="button"
        onClick={onCopy}
        title={t.ui.copyToClipboard}
        className="log-header-btn"
        style={
          copied
            ? {
                background: 'rgba(var(--success-rgb), 0.18)',
                borderColor: 'rgba(var(--success-rgb), 0.4)',
                color: 'var(--success)',
              }
            : undefined
        }
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        <span>{copied ? t.ui.copied : t.ui.copy}</span>
      </button>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        title={t.ui.refreshLogs}
        className="log-refresh-btn"
      >
        <RefreshCw size={13} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
        <span>{t.ui.refresh}</span>
      </button>

      <button
        type="button"
        onClick={onClose}
        aria-label={t.ui.closeLogViewer}
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
          padding: '6px',
          borderRadius: '7px',
          marginLeft: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(var(--danger-rgb), 0.18)';
          e.currentTarget.style.color = 'var(--danger)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = 'var(--text-secondary)';
        }}
      >
        <X size={17} />
      </button>
    </div>
  </div>
);
};

interface LogViewerToolbarProps {
  activeTab: LogActiveTab;
  setActiveTab: (tab: LogActiveTab) => void;
  severityFilter: LogSeverityFilter;
  setSeverityFilter: (filter: LogSeverityFilter) => void;
  counts: { errors: number; warns: number; infos: number; total: number };
  searchFilter: string;
  setSearchFilter: (query: string) => void;
  autoScroll: boolean;
  setAutoScroll: React.Dispatch<React.SetStateAction<boolean>>;
  wrapLines: boolean;
  setWrapLines: React.Dispatch<React.SetStateAction<boolean>>;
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
  const getSeverityStyle = (s: 'all' | 'error' | 'warn' | 'info') => {
    const isSelected = severityFilter === s;
    const palettes: Record<
      'all' | 'error' | 'warn' | 'info',
      {
        selected: { bg: string; color: string; borderColor: string; shadow?: string };
        unselected: { bg: string; color: string; borderColor: string; shadow?: string };
      }
    > = {
      error: {
        selected: {
          bg: 'rgba(var(--danger-rgb), 0.22)',
          color: 'var(--danger)',
          borderColor: 'rgba(var(--danger-rgb), 0.45)',
          shadow: 'none',
        },
        unselected: {
          bg: 'rgba(255, 255, 255, 0.04)',
          color: 'var(--danger)',
          borderColor: 'rgba(255, 255, 255, 0.08)',
        },
      },
      warn: {
        selected: {
          bg: 'rgba(var(--warning-rgb), 0.22)',
          color: 'var(--warning)',
          borderColor: 'rgba(var(--warning-rgb), 0.45)',
          shadow: 'none',
        },
        unselected: {
          bg: 'rgba(255, 255, 255, 0.04)',
          color: 'var(--warning)',
          borderColor: 'rgba(255, 255, 255, 0.08)',
        },
      },
      info: {
        selected: {
          bg: 'rgba(var(--accent-rgb), 0.22)',
          color: 'var(--accent-text)',
          borderColor: 'rgba(var(--accent-rgb), 0.45)',
          shadow: 'none',
        },
        unselected: {
          bg: 'rgba(255, 255, 255, 0.04)',
          color: 'var(--text-secondary)',
          borderColor: 'rgba(255, 255, 255, 0.08)',
        },
      },
      all: {
        selected: {
          bg: 'rgba(255, 255, 255, 0.12)',
          color: 'var(--text-primary)',
          borderColor: 'rgba(255, 255, 255, 0.25)',
          shadow: '0 0 10px rgba(255, 255, 255, 0.08)',
        },
        unselected: {
          bg: 'rgba(255, 255, 255, 0.04)',
          color: 'var(--text-secondary)',
          borderColor: 'rgba(255, 255, 255, 0.08)',
        },
      },
    };

    const palette = palettes[s];
    const theme = isSelected ? palette.selected : palette.unselected;

    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px',
      background: theme.bg,
      border: `1px solid ${theme.borderColor}`,
      borderRadius: '6px',
      color: theme.color,
      fontSize: '11px',
      fontWeight: 600,
      padding: '3.5px 8px',
      cursor: 'pointer',
      boxShadow: isSelected && theme.shadow ? theme.shadow : 'none',
      transition: 'background-color 0.15s cubic-bezier(0.2, 0, 0, 1), border-color 0.15s cubic-bezier(0.2, 0, 0, 1), color 0.15s cubic-bezier(0.2, 0, 0, 1), box-shadow 0.15s cubic-bezier(0.2, 0, 0, 1), opacity 0.15s cubic-bezier(0.2, 0, 0, 1), transform 0.15s cubic-bezier(0.2, 0, 0, 1)',
    };
  };

  return (
    <div
      style={{
        padding: '8px 18px',
        backgroundColor: 'rgba(8, 14, 24, 0.88)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '8px',
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {/* Tab switch */}
        <div
          style={{
            display: 'flex',
            background: 'rgba(26, 32, 42, 0.45)',
            border: '1px solid rgba(26, 32, 42, 0.35)',
            borderRadius: '8px',
            padding: '2px',
            gap: '2px',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('launcher')}
            className={`log-tab-btn ${activeTab === 'launcher' ? 'is-active' : ''}`}
          >
            <FileText size={12} />
            <span>{t.ui.launcherLog}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('minecraft')}
            className={`log-tab-btn ${activeTab === 'minecraft' ? 'is-active' : ''}`}
          >
            <FileText size={12} />
            <span>{t.ui.minecraftLog}</span>
          </button>
        </div>

        {/* Severity quick filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            onClick={() => setSeverityFilter('all')}
            style={getSeverityStyle('all')}
          >
            {t.ui.all}
          </button>
          {counts.errors > 0 && (
            <button
              type="button"
              onClick={() => setSeverityFilter('error')}
              style={getSeverityStyle('error')}
            >
              <AlertCircle size={11} />
              <span>{t.ui.errorsOpen}{counts.errors})</span>
            </button>
          )}
          {counts.warns > 0 && (
            <button
              type="button"
              onClick={() => setSeverityFilter('warn')}
              style={getSeverityStyle('warn')}
            >
              <AlertTriangle size={11} />
              <span>{t.ui.warningsOpen}{counts.warns})</span>
            </button>
          )}
          {counts.infos > 0 && (
            <button
              type="button"
              onClick={() => setSeverityFilter('info')}
              style={getSeverityStyle('info')}
            >
              <Info size={11} />
              <span>Info</span>
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {/* Search */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: 'rgba(5, 9, 16, 0.65)',
            border: '1px solid rgba(26, 32, 42, 0.45)',
            borderRadius: '7px',
            padding: '4px 9px',
            transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
          }}
        >
          <Search size={12} color="var(--accent-text)" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder={t.ui.filterByText}
            aria-label={t.ui.filterLogsByText}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '11px',
              width: '130px',
            }}
          />
          {searchFilter && (
            <button
              type="button"
              onClick={() => setSearchFilter('')}
              aria-label={t.ui.clearSearch}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: 0,
                lineHeight: 1,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <X size={11} />
            </button>
          )}
        </div>

        {/* Wrap lines */}
        <button
          type="button"
          onClick={() => setWrapLines((prev) => !prev)}
          role="switch"
          aria-checked={wrapLines}
          title={
            wrapLines
              ? t.ui.disableWrap
              : t.ui.wrapHint
          }
          className={`log-toggle-btn ${wrapLines ? 'is-active' : ''}`}
        >
          <WrapText size={12} />
          <span>{t.ui.wrapLines}</span>
        </button>

        {/* Auto-scroll */}
        <button
          type="button"
          onClick={() => setAutoScroll((prev) => !prev)}
          role="switch"
          aria-checked={autoScroll}
          title={
            autoScroll
              ? t.ui.disableAutoscroll
              : t.ui.enableAutoscroll
          }
          className={`log-toggle-btn ${autoScroll ? 'is-active' : ''}`}
        >
          <ArrowDownToLine size={12} />
          <span>{t.ui.autoScroll}</span>
        </button>
      </div>
    </div>
  );
};

interface LogViewerBodyProps {
  logContainerRef: React.RefObject<HTMLDivElement | null>;
  loading: boolean;
  totalParsedCount: number;
  searchFilter: string;
  filteredCount: number;
  displayedLines: ParsedLogLine[];
  wrapLines: boolean;
}

const renderLogLinesContent = (
  loading: boolean,
  totalParsedCount: number,
  displayedLines: ParsedLogLine[],
  filteredCount: number,
  searchFilter: string,
  wrapLines: boolean,
) => {
  if (loading && totalParsedCount === 0) {
    return (
      <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '50px' }}>{uiText().loadingLogs}</div>
    );
  }
  if (filteredCount === 0) {
    return (
      <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '50px' }}>
        {uiText().noMatchesFor}{searchFilter}".
      </div>
    );
  }
  return (
    <>
      {filteredCount > displayedLines.length && (
        <div
          style={{
            padding: '4px 8px',
            marginBottom: '8px',
            fontSize: '11px',
            color: 'var(--text-secondary)',
            background: 'rgba(255, 255, 255, 0.04)',
            borderRadius: '4px',
            border: '1px dashed rgba(255, 255, 255, 0.1)',
            textAlign: 'center',
          }}
        >
          {uiText().showingLast} {displayedLines.length} {uiText().linesOf} {filteredCount} {uiText().matchesEnd}
        </div>
      )}
      {displayedLines.map((item) => (
        <LogLineItem key={item.id} item={item} wrapLines={wrapLines} />
      ))}
    </>
  );
};

const LogViewerBody: React.FC<LogViewerBodyProps> = ({
  logContainerRef,
  loading,
  totalParsedCount,
  searchFilter,
  filteredCount,
  displayedLines,
  wrapLines,
}) => (
  <div
    ref={logContainerRef}
    style={{
      flex: 1,
      width: '100%',
      backgroundColor: '#050811',
      padding: '10px 14px',
      fontFamily: 'var(--font-fira)',
      fontSize: '11px',
      overflowY: 'auto',
      overflowX: wrapLines ? 'hidden' : 'auto',
      boxSizing: 'border-box',
      scrollbarWidth: 'thin',
      scrollbarColor: 'rgba(var(--accent-rgb), 0.35) rgba(5, 8, 17, 0.6)',
    }}
  >
    {renderLogLinesContent(
      loading,
      totalParsedCount,
      displayedLines,
      filteredCount,
      searchFilter,
      wrapLines,
    )}
  </div>
);

interface LogViewerFooterProps {
  filteredCount: number;
  totalLines: number;
  searchFilter: string;
  activeTab: 'launcher' | 'minecraft';
}

const LogViewerFooter: React.FC<LogViewerFooterProps> = ({
  filteredCount,
  totalLines,
  searchFilter,
  activeTab,
}) => {
  const t = useT();
  return (
  <div
    style={{
      padding: '8px 18px',
      borderTop: '1px solid rgba(255, 255, 255, 0.06)',
      backgroundColor: 'rgba(8, 14, 24, 0.92)',
      fontSize: '11px',
      color: 'var(--text-muted)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexShrink: 0,
    }}
  >
    <span>
      {t.ui.linesShownColon} <strong style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{filteredCount}</strong>{' '}
      {searchFilter && t.ui.filteredFrom.replace('{total}', String(totalLines))}
    </span>
    <span
      style={{
        fontFamily: 'var(--font-fira)',
        color: 'var(--accent-text)',
        fontSize: '11px',
        background: 'rgba(var(--accent-rgb), 0.1)',
        border: '1px solid rgba(var(--accent-rgb), 0.25)',
        padding: '2px 8px',
        borderRadius: '5px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
      }}
    >
      <span>{t.ui.pathColon}</span>
      <span style={{ color: 'var(--text-primary)' }}>
        ~/.crystaltides/logs/{activeTab === 'launcher' ? 'launcher.log' : 'minecraft.log'}
      </span>
    </span>
  </div>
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
    <div
      className="log-viewer-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(2, 4, 10, 0.85)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100000,
        padding: '20px',
      }}
    >
      <button
        type="button"
        aria-label={t.ui.closeLogs}
        tabIndex={-1}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          background: 'transparent',
          cursor: 'default',
        }}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />
      <dialog
        open
        aria-label={t.ui.logViewer}
        className="log-viewer-dialog"
      >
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
          searchFilter={searchFilter}
          activeTab={activeTab}
        />
      </dialog>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
