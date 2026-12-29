import React, { useEffect, useLayoutEffect, useState, Suspense } from 'react';
import { launcherActions, useLauncherStore, useT, type LauncherState } from './store/launcherStore';
import { AlertTriangle } from './components/icons';
import { WallpaperBackground } from './components/WallpaperBackground';
import { WindowHeader } from './components/WindowHeader';
import { BottomBar } from './components/BottomBar';
import { HomeDock } from './components/HomeDock';
import { HudEditorOverlay } from './components/HudEditorOverlay';
import { LoginView } from './components/LoginView';
import { AccountsModal } from './components/modals/AccountsModal';
import { AboutModal } from './components/modals/AboutModal';
import { UpdaterModal } from './components/modals/UpdaterModal';
import { SplashScreen } from './components/SplashScreen';
import { GameLaunchOverlay } from './components/GameLaunchOverlay';
import { ModuleModalRenderer } from './components/modals/ModuleModalRenderer';
import { GuiHintToast } from './components/GuiHintToast';
import { IS_SUPABASE_CONFIGURED } from './config/supabase';
import { useAppLifecycle } from './hooks/useAppLifecycle';

const SettingsModal = React.lazy(() =>
  import('./components/modals/SettingsModal').then((m) => ({ default: m.SettingsModal })),
);
const InstancesModal = React.lazy(() =>
  import('./components/modals/InstancesModal').then((m) => ({ default: m.InstancesModal })),
);
const CrashReportModal = React.lazy(() =>
  import('./components/modals/CrashReportModal').then((m) => ({ default: m.CrashReportModal })),
);
const OutOfMemoryScreen = React.lazy(() =>
  import('./components/OutOfMemoryScreen').then((m) => ({ default: m.OutOfMemoryScreen })),
);
const InstallerView = React.lazy(() =>
  import('./components/installer/InstallerView').then((m) => ({ default: m.InstallerView })),
);
const UninstallerView = React.lazy(() =>
  import('./components/uninstaller/UninstallerView').then((m) => ({ default: m.UninstallerView })),
);

interface AppDevPreviewsProps {
  mountedQuery: string;
}

const AppDevPreviews: React.FC<AppDevPreviewsProps> = ({ mountedQuery }) => {
  if (mountedQuery.includes('preview=splash')) {
    return <SplashScreen />;
  }

  if (mountedQuery.includes('preview=oom') || mountedQuery.includes('preview=ram')) {
    const handleReset = () => {
      window.location.href = window.location.pathname;
    };
    return (
      <Suspense fallback={null}>
        <OutOfMemoryScreen
          onRetry={handleReset}
          onClose={handleReset}
          crashReason="java.lang.OutOfMemoryError: Java heap space"
          crashDetails="Exception in thread 'main' java.lang.OutOfMemoryError: Java heap space&#10;    at net.minecraft.client.renderer.texture.TextureAtlas.load(TextureAtlas.java:142)&#10;    at net.minecraft.client.Minecraft.run(Minecraft.java:940)"
          exitCode={137}
        />
      </Suspense>
    );
  }

  if (mountedQuery.includes('preview=crash')) {
    const handleReset = () => {
      window.location.href = window.location.pathname;
    };
    return (
      <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#0a0d14' }}>
        <Suspense fallback={null}>
          <CrashReportModal
            isOpen={true}
            onClose={handleReset}
            onRetry={handleReset}
            onOpenOomAssistant={() => {
              window.location.href = `${window.location.pathname}?preview=oom`;
            }}
            exitCode={1}
            crashType="GRAPHICS_DRIVER"
            crashReason="GLFW error 65542: The driver does not appear to support OpenGL"
            crashDetails="[18:42:10] [Render thread/INFO]: Setting user: Steve&#10;[18:42:11] [Render thread/ERROR]: Minecraft has stopped running because it couldn't find a compatible graphics driver.&#10;org.lwjgl.LWJGLException: Could not find OpenGL driver.&#10;    at org.lwjgl.opengl.WindowsPeerInfo.nChoosePixelFormat(Native Method)&#10;    at net.minecraft.client.main.Main.main(Main.java:214)"
          />
        </Suspense>
      </div>
    );
  }

  if (mountedQuery.includes('preview=install')) {
    return (
      <Suspense fallback={null}>
        <InstallerView
          defaultInstallDir="C:/.crystaltides"
          onLaunchMain={() => {
            window.location.href = window.location.pathname;
          }}
        />
      </Suspense>
    );
  }

  if (mountedQuery.includes('preview=uninstall')) {
    return (
      <Suspense fallback={null}>
        <UninstallerView installDir="C:/.crystaltides" />
      </Suspense>
    );
  }

  return null;
};

export const App: React.FC = () => {
  const t = useT();
  const isDev = Boolean(import.meta.env.DEV);
  const [mountedQuery, setMountedQuery] = useState<string>('');
  const disableAnimations = useLauncherStore((s: LauncherState) => s.settings.disableAnimations);

  // Antes del primer pintado, para que tampoco se anime la entrada
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-no-animations', Boolean(disableAnimations));
  }, [disableAnimations]);

  useEffect(() => {
    if (isDev && typeof window !== 'undefined') {
      setMountedQuery(window.location.search);
    }
  }, [isDev]);

  const {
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
  } = useAppLifecycle();

  if (!IS_SUPABASE_CONFIGURED) {
    return (
      <div
        role="alert"
        aria-live="assertive"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          background: '#0a0d14',
          color: 'var(--text-primary)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          zIndex: 999999,
          padding: '24px',
          boxSizing: 'border-box',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            maxWidth: '540px',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(var(--danger-rgb), 0.3)',
            borderRadius: '16px',
            padding: '36px 32px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(16px)',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              background: 'rgba(var(--danger-rgb), 0.12)',
              border: '1px solid rgba(var(--danger-rgb), 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 20px auto',
              fontSize: '26px',
            }}
          >
            <AlertTriangle size={26} color="var(--danger)" aria-hidden />
          </div>
          <h2
            style={{
              margin: '0 0 10px 0',
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            {t.ui.envIncompleteTitle}
          </h2>
          <p
            style={{
              margin: '0 0 24px 0',
              fontSize: '14px',
              lineHeight: 1.6,
              color: 'var(--text-secondary)',
            }}
          >
            {t.ui.envMissingBefore}{' '}
            <code
              style={{
                color: 'var(--danger)',
                background: 'rgba(var(--danger-rgb), 0.1)',
                padding: '2px 6px',
                borderRadius: '4px',
              }}
            >
              .env
            </code>
            {t.ui.envMissingAfter}
          </p>
        </div>
      </div>
    );
  }

  // Previews de desarrollo (solo activos tras montaje seguro sin desfasaje de hidratación)
  if (isDev && mountedQuery) {
    const preview = <AppDevPreviews mountedQuery={mountedQuery} />;
    if (preview) return preview;
  }

  // Vista del Instalador
  if (bootContext?.mode === 'install') {
    return (
      <Suspense fallback={null}>
        <InstallerView
          defaultInstallDir={bootContext.defaultInstallDir}
          onLaunchMain={() => setBootContext({ ...bootContext, mode: 'launcher' })}
        />
      </Suspense>
    );
  }

  // Vista del Desinstalador
  if (bootContext?.mode === 'uninstall') {
    return (
      <Suspense fallback={null}>
        <UninstallerView installDir={bootContext.defaultInstallDir} />
      </Suspense>
    );
  }

  // Vista Principal del Launcher
  return (
    <div className="app-viewport">
      <WallpaperBackground />
      <WindowHeader />

      {currentView === 'login' ? (
        <LoginView />
      ) : (
        <>
          <HudEditorOverlay />
          <HomeDock />
          <BottomBar />
          <GuiHintToast />

          <Suspense fallback={null}>
            <InstancesModal />
            <SettingsModal />
            <AccountsModal />
            <AboutModal />
            <ModuleModalRenderer />
            <CrashReportModal
              isOpen={crashModalOpen}
              onClose={() => {
                setCrashModalOpen(false);
                launcherActions.cancelLaunchFlow();
              }}
              onRetry={() => {
                setCrashModalOpen(false);
                launcherActions.startLaunchFlow();
              }}
              onOpenOomAssistant={() => {
                setCrashModalOpen(false);
                setOomScreenOpen(true);
              }}
              crashReason={crashData.reason}
              crashDetails={crashData.details}
              exitCode={crashData.code}
              gameDir={crashData.gameDir}
              offendingMod={crashData.offendingMod}
              suggestedAction={crashData.suggestedAction}
              crashType={crashData.crashType}
            />

            {oomScreenOpen && (
              <OutOfMemoryScreen
                onClose={() => {
                  setOomScreenOpen(false);
                  launcherActions.cancelLaunchFlow();
                }}
                onRetry={() => {
                  setOomScreenOpen(false);
                  launcherActions.startLaunchFlow();
                }}
                crashReason={crashData.reason}
                crashDetails={crashData.details}
                exitCode={crashData.code}
              />
            )}
          </Suspense>
        </>
      )}

      <GameLaunchOverlay />

      {updateInfo?.available && (
        <UpdaterModal updateInfo={updateInfo} onClose={() => setUpdateInfo(null)} />
      )}
    </div>
  );
};
