import React, { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import logoImg from '../../assets/logo.webp';
import { Minus, X, Trash2, CheckCircle2 } from '../icons';
import { AmbientBubbles } from '../common/AmbientBubbles';
import { useT } from '../../store/launcherStore';

interface UninstallerViewProps {
  installDir: string;
}

export const UninstallerView: React.FC<UninstallerViewProps> = ({ installDir }) => {
  const t = useT();
  const [step, setStep] = useState<'confirm' | 'uninstalling' | 'finish'>('confirm');
  const [keepUserData, setKeepUserData] = useState(true);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState(t.ui.startingUninstall);

  // Redimensionar ventana de Tauri a tamaño discreto estilo Lunar (600x400)
  useEffect(() => {
    const setupDiscreteWindow = async () => {
      try {
        const { getCurrentWebviewWindow } = await import('@tauri-apps/api/webviewWindow');
        const { LogicalSize } = await import('@tauri-apps/api/dpi');
        const win = getCurrentWebviewWindow();
        await win.setSize(new LogicalSize(600, 400));
        await win.setResizable(false);
        await win.center();
      } catch {
        // En navegador / dev preview
      }
    };
    setupDiscreteWindow();
  }, []);

  const handleStartUninstall = async () => {
    setStep('uninstalling');
    setProgress(0.2);
    setStatusText(t.ui.closingProcesses);

    try {
      await new Promise((r) => setTimeout(r, 600));
      setProgress(0.5);
      setStatusText(t.ui.removingRegistry);

      await invoke('perform_self_uninstall', {
        targetDir: installDir,
        removeUserData: !keepUserData,
      });

      setProgress(0.85);
      setStatusText(t.ui.cleaningFiles);

      await invoke('schedule_self_deletion', {
        targetDir: installDir,
      });

      await new Promise((r) => setTimeout(r, 600));
      setProgress(1.0);
      setStatusText(t.ui.uninstallDone);
      setStep('finish');
    } catch (err) {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        console.error('Error durante la desinstalación en Tauri:', err);
        setStatusText(t.ui.uninstallError.replace('{error}', String(err)));
        setStep('confirm');
        return;
      }
      console.warn('Simulación suave de desinstalación en navegador:', err);
      setProgress(0.5);
      setStatusText(t.ui.removingRegistry);
      await new Promise((r) => setTimeout(r, 1200));
      setProgress(0.85);
      setStatusText(t.ui.cleaningFiles);
      await new Promise((r) => setTimeout(r, 1000));
      setProgress(1.0);
      setStatusText(t.ui.uninstallDone);
      setStep('finish');
    }
  };

  const handleMinimize = async () => {
    try {
      const { getCurrentWebviewWindow } = await import('@tauri-apps/api/webviewWindow');
      await getCurrentWebviewWindow().minimize();
    } catch {}
  };

  const handleClose = async () => {
    try {
      await invoke('close_app');
    } catch {
      if (typeof window !== 'undefined') window.close();
    }
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: '#0a0b0e',
        color: 'var(--text-primary)',
        display: 'flex',
        flexDirection: 'column',
        userSelect: 'none',
        overflow: 'hidden',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        position: 'relative',
        boxSizing: 'border-box',
      }}
    >
      {/* Burbujas Ambientales Pixel Art Estilo Web */}
      <AmbientBubbles />

      {/* BARRA SUPERIOR DISCRETA */}
      <div
        data-tauri-drag-region
        style={{
          height: '36px',
          minHeight: '36px',
          padding: '0 10px 0 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'transparent',
          zIndex: 50,
        }}
      >
        <div
          data-tauri-drag-region
          style={{ display: 'flex', alignItems: 'center', gap: '8px', pointerEvents: 'none' }}
        >
          <img
            src={logoImg}
            alt="Logo"
            style={{ width: '16px', height: '16px', objectFit: 'contain' }}
          />
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            {t.ui.uninstallerTitle}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
          <button
            type="button"
            onClick={handleMinimize}
            aria-label={t.ui.minimize}
            style={{
              width: '32px',
              height: '28px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              borderRadius: '4px',
              transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.ui.close}
            style={{
              width: '32px',
              height: '28px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              borderRadius: '4px',
              transition: 'background-color 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s, opacity 0.15s, transform 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--danger)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--text-secondary)';
            }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* CONTENIDO PRINCIPAL */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          padding: '0 28px',
          justifyContent: 'center',
        }}
      >
        {/* PASO 1: CONFIRMAR */}
        {step === 'confirm' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              animation: 'fadeIn 0.25s ease',
            }}
          >
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: 'rgba(var(--danger-rgb), 0.12)',
                border: '1px solid rgba(var(--danger-rgb), 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '16px',
                boxShadow: 'none',
              }}
            >
              <Trash2 size={26} color="var(--danger)" />
            </div>

            <div
              style={{
                fontSize: '16px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                marginBottom: '6px',
              }}
            >
              {t.ui.uninstallQuestion}
            </div>

            <div
              style={{
                fontSize: '12px',
                color: 'var(--text-secondary)',
                maxWidth: '420px',
                lineHeight: '1.45',
                marginBottom: '18px',
              }}
            >
              {t.ui.uninstallWarning}
            </div>

            {/* Caja de Ubicación */}
            <div
              style={{
                width: '100%',
                maxWidth: '420px',
                background: '#13151b',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '6px',
                padding: '9px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
                fontSize: '12px',
              }}
            >
              <span style={{ color: 'var(--text-muted)' }}>{t.ui.locationColon}</span>
              <span style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-fira)' }}>{installDir}</span>
            </div>

            {/* Checkbox Conservar Datos */}
            <label
              htmlFor="keep-user-data-checkbox"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
                fontSize: '12px',
                color: 'var(--text-secondary)',
                maxWidth: '420px',
                textAlign: 'left',
                width: '100%',
              }}
            >
              <input
                id="keep-user-data-checkbox"
                type="checkbox"
                checked={keepUserData}
                onChange={(e) => setKeepUserData(e.target.checked)}
                style={{
                  accentColor: 'var(--accent-primary)',
                  width: '15px',
                  height: '15px',
                  cursor: 'pointer',
                }}
              />
              <span>{t.ui.keepSaves}</span>
            </label>
          </div>
        )}

        {/* PASO 2: DESINSTALANDO */}
        {step === 'uninstalling' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              animation: 'fadeIn 0.25s ease',
            }}
          >
            <div
              style={{
                fontSize: '15px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                marginBottom: '24px',
              }}
            >
              {t.ui.uninstalling}
            </div>

            <div
              style={{
                width: '100%',
                height: '3px',
                background: 'rgba(255, 255, 255, 0.1)',
                borderRadius: '2px',
                overflow: 'hidden',
                marginBottom: '14px',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${Math.round(progress * 100)}%`,
                  background: 'var(--danger)',
                  boxShadow: 'none',
                  transition: 'width 0.35s ease',
                }}
              />
            </div>

            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{statusText}</div>
          </div>
        )}

        {/* PASO 3: COMPLETADO */}
        {step === 'finish' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              animation: 'fadeIn 0.25s ease',
            }}
          >
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: 'rgba(var(--accent-rgb), 0.12)',
                border: '1px solid rgba(var(--accent-rgb), 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '16px',
                boxShadow: 'none',
              }}
            >
              <CheckCircle2 size={30} color="var(--accent-text)" />
            </div>

            <div
              style={{
                fontSize: '16px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                marginBottom: '6px',
              }}
            >
              {t.ui.uninstallComplete}
            </div>
            <div
              style={{
                fontSize: '12px',
                color: 'var(--text-secondary)',
                maxWidth: '380px',
                lineHeight: '1.4',
              }}
            >
              {t.ui.goodbye}
            </div>
          </div>
        )}
      </div>

      {/* SEPARADOR INFERIOR DISCRETO */}
      <div
        style={{
          width: '100%',
          height: '1px',
          background: 'rgba(255, 255, 255, 0.08)',
        }}
      />

      {/* BARRA INFERIOR DE ACCIÓN */}
      <div
        style={{
          height: '54px',
          minHeight: '54px',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'transparent',
        }}
      >
        {step === 'confirm' && (
          <button
            type="button"
            onClick={handleClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '13px',
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '4px',
              transition: 'color 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-primary)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
          >
            {t.ui.cancel}
          </button>
        )}

        {step !== 'confirm' && <div />}

        <div>
          {step === 'confirm' && (
            <button
              type="button"
              onClick={handleStartUninstall}
              style={{
                background: 'var(--danger)',
                border: 'none',
                borderRadius: '4px',
                padding: '8px 24px',
                color: 'var(--text-primary)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#be123c')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--danger)')}
            >
              {t.ui.uninstall}
            </button>
          )}

          {step === 'finish' && (
            <button
              type="button"
              onClick={handleClose}
              style={{
                background: 'var(--accent-primary)',
                border: 'none',
                borderRadius: '4px',
                padding: '8px 24px',
                color: 'var(--on-accent)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--accent-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--accent-primary)')}
            >
              {t.ui.close}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
