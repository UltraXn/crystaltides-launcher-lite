import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import {
  useLauncherStore,
  launcherActions,
  LauncherState,
  DockButtonId,
} from '../store/launcherStore';
import { initializeBuiltinModules, useModuleStore } from '../modules';
import {
  loadActiveWallpaper,
  loadAllButtonMedia,
  loadDockPanorama,
} from '../utils/wallpaperStorage';
import { resolveInstanceGameDir } from '../services/instanceService';
import { checkForAppUpdates, AppUpdateInfo } from '../services/updateService';
import type { CrashDiagnosis } from '../services/crashDoctorService';
import { uiText } from '../i18n/uiText';

export interface BootContext {
  mode: 'install' | 'uninstall' | 'launcher';
  defaultInstallDir: string;
  currentExe: string;
  isInstalled: boolean;
  os: string;
  deepLink?: {
    action: string;
    server?: string | null;
    profile?: string | null;
    rawUri: string;
  } | null;
}

export interface CrashPayload {
  data: {
    reason: string;
    details: string;
    code?: number;
    gameDir?: string;
    offendingMod?: string;
    suggestedAction?: CrashDiagnosis['suggested_action'];
    crashType?: CrashDiagnosis['crash_type'];
  };
  isOom: boolean;
}

const formatCrashDetails = (diagnosis: CrashDiagnosis, isOom: boolean): string => {
  const snippet = diagnosis.log_snippet;
  if (isOom) {
    return snippet ? uiText().diagnosisWithAdvice.replace('{0}', String(diagnosis.explanation)).replace('{1}', String(snippet)) : diagnosis.explanation;
  }
  const base = uiText().diagnosisWithAdvice.replace('{0}', String(diagnosis.explanation)).replace('{1}', String(diagnosis.recommendation));
  return snippet ? `${base}\n\n[Detalle Forense]:\n${snippet}` : base;
};

const buildCrashPayload = async (
  exitCode: number,
  defaultInstallDir?: string,
): Promise<CrashPayload> => {
  const { analyzeLatestCrash } = await import('../services/crashDoctorService');
  const storeState = useLauncherStore.getState();
  const instances = storeState.instances;
  const activeInst = instances.find((i) => i.id === storeState.activeInstanceId) ?? instances[0];
  const gameDir = activeInst
    ? await resolveInstanceGameDir(activeInst)
    : (defaultInstallDir ?? 'C:/.crystaltides');

  const diagnosis = await analyzeLatestCrash(gameDir, exitCode);
  const isOom = diagnosis.crash_type === 'OUT_OF_MEMORY';
  const details = formatCrashDetails(diagnosis, isOom);

  return {
    isOom,
    data: {
      reason: diagnosis.title,
      details,
      code: exitCode,
      gameDir,
      offendingMod: diagnosis.offending_mod,
      suggestedAction: diagnosis.suggested_action,
      crashType: diagnosis.crash_type,
    },
  };
};

export const useAppLifecycle = () => {
  const [bootContext, setBootContext] = useState<BootContext | null>(null);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [crashModalOpen, setCrashModalOpen] = useState(false);
  const [oomScreenOpen, setOomScreenOpen] = useState(false);
  const [crashData, setCrashData] = useState<{
    reason: string;
    details: string;
    code?: number;
    gameDir?: string;
    offendingMod?: string;
    suggestedAction?: CrashDiagnosis['suggested_action'];
    crashType?: CrashDiagnosis['crash_type'];
  }>({
    reason: 'Incompatibilidad de mods o fallo de memoria de Java',
    details: 'java.lang.OutOfMemoryError: Java heap space',
    code: 1,
    crashType: 'GENERIC_CRASH',
  });

  const currentView = useLauncherStore((s: LauncherState) => s.currentView);
  const activeModal = useLauncherStore((s: LauncherState) => s.activeModal);
  const customizingButtonId = useLauncherStore((s: LauncherState) => s.customizingButtonId);

  // 1. Revelar la ventana de forma fluida una vez montado el DOM
  useEffect(() => {
    initializeBuiltinModules();
    const revealWindow = async () => {
      try {
        const win = getCurrentWebviewWindow();
        await win.show();
        await win.setFocus();
      } catch {
        // Modo navegador / dev preview
      }
    };
    revealWindow();
  }, []);

  // 2. Cargar activos persistentes desde IndexedDB
  useEffect(() => {
    loadActiveWallpaper()
      .then((meta) => {
        if (meta) {
          launcherActions.setCustomWallpaper(meta.url, meta.isVideo);
        }
      })
      .catch((err: unknown) => console.warn('[App] Failed loading active wallpaper:', err));

    loadDockPanorama()
      .then((meta) => {
        if (meta) {
          launcherActions.setDockBackground(meta.isVideo ? 'video' : 'image', meta.url);
        }
      })
      .catch((err: unknown) => console.warn('[App] Failed loading dock panorama:', err));

    loadAllButtonMedia()
      .then(({ backgrounds, icons }: { backgrounds: Record<string, { url: string; isVideo: boolean }>; icons: Record<string, string> }) => {
        Object.entries(backgrounds).forEach(([btnId, meta]) => {
          launcherActions.setDockButtonCustomization(btnId as DockButtonId, {
            bgType: meta.isVideo ? 'video' : 'image',
            bgVideo: meta.isVideo ? meta.url : undefined,
            bgImage: !meta.isVideo ? meta.url : undefined,
          });
        });
        Object.entries(icons).forEach(([btnId, url]) => {
          launcherActions.setDockButtonCustomization(btnId as DockButtonId, {
            iconType: 'custom_image',
            customIconUrl: url,
          });
        });
      })
      .catch((err: unknown) => console.warn('[App] Failed loading button media:', err));
  }, []);

  // 3. Detección inicial de modo (Bootstrapping)
  useEffect(() => {
    const initBoot = async () => {
      try {
        const ctx = await invoke<BootContext>('get_boot_context');
        setBootContext(ctx);
      } catch (e: unknown) {
        console.warn('Could not retrieve boot context, defaulting to launcher:', e);
        setBootContext({
          mode: 'launcher',
          defaultInstallDir: 'C:/.crystaltides',
          currentExe: '',
          isInstalled: true,
          os: 'windows',
        });
      }
    };
    initBoot();
  }, []);

  // 4. Manejo de Deep Linking
  const deepLinkHandledRef = useRef(false);
  useEffect(() => {
    const deepLink = bootContext?.mode === 'launcher' ? bootContext.deepLink : null;
    if (!deepLink || deepLinkHandledRef.current || currentView !== 'home') return;
    deepLinkHandledRef.current = true;

    const { server, profile, action } = deepLink;
    if (server) {
      launcherActions.setServerHost(server);
    }
    if (profile && useLauncherStore.getState().instances.some((i) => i.id === profile)) {
      launcherActions.selectInstance(profile);
    }
    if (action === 'join' || action === 'launch') {
      void launcherActions.startLaunchFlow();
    }
  }, [bootContext, currentView]);

  // 5. Cuentas, listeners y auto-updater en modo launcher
  useEffect(() => {
    if (bootContext?.mode === 'launcher') {
      let cancelled = false;
      launcherActions.loadAccountsFromVault();
      const setupPromise = launcherActions.setupTauriListeners();

      checkForAppUpdates()
        .then((info: AppUpdateInfo) => {
          if (cancelled) return;
          if (info.available) {
            console.log('[App] Auto-updater found update:', info.version);
            setUpdateInfo(info);
          }
        })
        .catch((err: unknown) => {
          console.warn('[App] Auto-updater background check error:', err);
        });

      return () => {
        cancelled = true;
        void setupPromise.then((unlisten: (() => void) | void) => {
          if (typeof unlisten === 'function') {
            unlisten();
          }
        });
      };
    }
  }, [bootContext?.mode]);

  // 6. Desactivar modo edición de HUD si surge notificación de actualización
  useEffect(() => {
    if (updateInfo?.available && useLauncherStore.getState().isEditingHud) {
      launcherActions.setEditingHud(false);
    }
  }, [updateInfo?.available]);

  // 7. Listener de crashes del juego
  useEffect(() => {
    let cancelled = false;
    let unlistenFn: (() => void) | undefined;

    import('@tauri-apps/api/event')
      .then(({ listen }) => {
        if (cancelled) return;
        return listen<{ exit_code: number | null; success: boolean }>(
          'game-stopped',
          async (event) => {
            if (cancelled) return;
            const exitCode = event.payload.exit_code;
            if (!event.payload.success && exitCode && exitCode !== 0) {
              const crash = await buildCrashPayload(exitCode, bootContext?.defaultInstallDir);
              if (cancelled) return;
              setCrashData(crash.data);
              if (crash.isOom) {
                setOomScreenOpen(true);
              } else {
                setCrashModalOpen(true);
              }
            }
          },
        );
      })
      .then((fn) => {
        if (!fn) return;
        if (cancelled) {
          fn();
        } else {
          unlistenFn = fn;
        }
      })
      .catch(() => {
        // Dev mode
      });

    return () => {
      cancelled = true;
      if (unlistenFn) unlistenFn();
    };
  }, [bootContext?.defaultInstallDir]);

  // 8. Listener global de teclado (F8 y Escape) con dependencias completas
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isF8 = e.key === 'F8' || e.key === 'f8' || e.code === 'F8';
      if (isF8) {
        if (e.repeat) return;
        if (
          updateInfo?.available ||
          activeModal !== 'none' ||
          crashModalOpen ||
          oomScreenOpen ||
          customizingButtonId ||
          useModuleStore.getState().activeModalModuleId
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        useModuleStore.getState().closeModal();
        launcherActions.closeModal();
        const currentEditing = useLauncherStore.getState().isEditingHud;
        launcherActions.setEditingHud(!currentEditing);
        return;
      }
      if (e.key === 'Escape') {
        if (typeof document !== 'undefined' && document.querySelector('.log-viewer-overlay, .log-viewer-dialog')) {
          return;
        }
        if (updateInfo?.available) {
          setUpdateInfo(null);
        } else if (customizingButtonId) {
          launcherActions.closeButtonCustomizer();
        } else if (useModuleStore.getState().activeModalModuleId) {
          useModuleStore.getState().closeModal();
        } else if (activeModal !== 'none') {
          launcherActions.closeModal();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activeModal, customizingButtonId, updateInfo, crashModalOpen, oomScreenOpen]);

  return {
    bootContext,
    setBootContext,
    updateInfo,
    setUpdateInfo,
    crashModalOpen,
    setCrashModalOpen,
    oomScreenOpen,
    setOomScreenOpen,
    crashData,
    currentView,
  };
};
