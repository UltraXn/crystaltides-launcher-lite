import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Check, Move } from './icons';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../store/launcherStore';
import { uiText } from '../i18n/uiText';

export type ToastMode = 'hint' | 'editing_active' | 'editing_saved';

/**
 * Duraciones de auto-desaparición investigadas según estándares de UX/HCI:
 * - WCAG 2.2 (SC 2.2.1: Timing Adjustable & SC 2.2.4: Postponements)
 * - Tasa media de lectura cognitiva para adultos (~260-280ms por palabra/token)
 * - Latencia de fijación y percepción periférica (~1000-1200ms)
 * - Ley de Fitts / Hick: Buffer de decisión y acción motora para atajos (F8, Esc)
 */
export function getToastDuration(mode: ToastMode): number {
  switch (mode) {
    case 'editing_saved':
      // 4 palabras, confirmación pasiva: 1000ms base + 1200ms lectura + 800ms buffer = 3000ms
      return 3000;
    case 'editing_active':
      // 8 palabras/tokens interactivos (F8, Esc): 1200ms base + 2300ms lectura + 1500ms decisión motora = 5000ms
      return 5000;
    case 'hint':
    default:
      // Hint inicial en Home: 1200ms base + 2100ms lectura + 1700ms descubrimiento = 5000ms
      return 5000;
  }
}

function getToastInfo(mode: ToastMode) {
  if (mode === 'editing_saved') {
    return { get title() {
      return uiText().layoutSaved;
    }, get subtitle() {
      return uiText().changesApplied;
    } };
  }
  if (mode === 'editing_active') {
    return { get title() {
      return uiText().editMode;
    }, get subtitle() {
      return uiText().dragFreely;
    } };
  }
  return { get title() {
      return uiText().customizeGui;
    }, get subtitle() {
      return uiText().moveAndScale;
    } };
}

function useGuiHintToast() {
  const currentView = useLauncherStore((s: LauncherState) => s.currentView);
  const isEditingHud = useLauncherStore((s: LauncherState) => s.isEditingHud);

  const [toastMode, setToastMode] = useState<ToastMode | null>(null);
  const [isDismissing, setIsDismissing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const prevEditingRef = useRef<boolean>(isEditingHud);
  const initialMountedRef = useRef(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remainingMsRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const isHoveredRef = useRef(false);

  useEffect(() => {
    isHoveredRef.current = isHovered;
  }, [isHovered]);

  const triggerDismiss = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setIsDismissing(true);
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    dismissTimerRef.current = setTimeout(() => {
      setToastMode(null);
      setIsDismissing(false);
    }, 240);
  }, []);

  useEffect(() => {
    if (currentView !== 'home' || initialMountedRef.current) return;
    initialMountedRef.current = true;
    const timer = setTimeout(() => {
      setToastMode((prev) => prev ?? 'hint');
    }, 1000);
    return () => clearTimeout(timer);
  }, [currentView]);

  useEffect(() => {
    if (prevEditingRef.current !== isEditingHud) {
      setIsDismissing(false);
      if (!isEditingHud && prevEditingRef.current) {
        setToastMode('editing_saved');
      } else {
        setToastMode(null);
      }
      prevEditingRef.current = isEditingHud;
    }
  }, [isEditingHud]);

  useEffect(() => {
    if (!toastMode || isDismissing) {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      return;
    }

    const duration = getToastDuration(toastMode);
    remainingMsRef.current = duration;
    startTimeRef.current = Date.now();

    if (!isHoveredRef.current) {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(triggerDismiss, duration);
    }

    return () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [toastMode, isDismissing, triggerDismiss]);

  const handleMouseEnter = useCallback(() => {
    if (isDismissing) return;
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    const elapsed = Date.now() - startTimeRef.current;
    remainingMsRef.current = Math.max(1200, remainingMsRef.current - elapsed);
    setIsHovered(true);
  }, [isDismissing]);

  const handleMouseLeave = useCallback(() => {
    if (isDismissing) return;
    setIsHovered(false);
    startTimeRef.current = Date.now();
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(triggerDismiss, remainingMsRef.current);
  }, [isDismissing, triggerDismiss]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    };
  }, []);

  return {
    toastMode,
    isDismissing,
    isHovered,
    currentView,
    triggerDismiss,
    handleMouseEnter,
    handleMouseLeave,
  };
}

const ToastActionButton: React.FC<{
  mode: ToastMode;
  onDismiss: () => void;
}> = ({ mode, onDismiss }) => {
  const t = useT();
  if (mode === 'editing_saved') return null;

  if (mode === 'editing_active') {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          launcherActions.setEditingHud(false);
        }}
        className="ui-btn quiet"
        title={t.ui.saveAndExit}
      >
        <kbd className="ui-keycap">F8</kbd>
        <kbd className="ui-keycap">Esc</kbd>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        launcherActions.setEditingHud(true);
        onDismiss();
      }}
      className="ui-btn quiet"
      title={t.ui.openButtonEditor}
    >
      <kbd className="ui-keycap">F8</kbd>
    </button>
  );
};

export const GuiHintToast: React.FC = () => {
  const t = useT();
  const {
    toastMode,
    isDismissing,
    isHovered,
    currentView,
    triggerDismiss,
    handleMouseEnter,
    handleMouseLeave,
  } = useGuiHintToast();

  if (!toastMode || currentView !== 'home') return null;

  const info = getToastInfo(toastMode);
  const duration = getToastDuration(toastMode);

  return (
    <output
      aria-live="polite"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`dynamic-capsule-toast ${isDismissing ? 'dismissing' : ''}`}
    >
      {toastMode === 'editing_saved' ? <Check size={18} /> : <Move size={18} />}
      <span className="capsule-title">{info.title}</span>
      <span>{info.subtitle}</span>

      <ToastActionButton mode={toastMode} onDismiss={triggerDismiss} />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerDismiss();
        }}
        className="ui-icon-btn"
        title={t.ui.closeNotification}
        aria-label={t.ui.closeNotification}
      >
        <X size={18} />
      </button>

      {/* Barra de progreso de auto-desaparición (feedback visual UX / WCAG 2.2) */}
      <div
        key={toastMode}
        className="capsule-timer-bar"
        style={{
          animationDuration: `${duration}ms`,
          animationPlayState: isHovered ? 'paused' : 'running',
        }}
      />
    </output>
  );
};
