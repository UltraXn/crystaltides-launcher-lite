import React from 'react';
import logoImg from '../../assets/logo.webp';
import { useT } from '../../store/launcherStore';
import { Minus, X } from '../icons';
import { closeSetup } from './setup';

interface SetupWindowProps {
  /** Nombre del programa en la barra superior. */
  name: string;
  title: string;
  subtitle: string;
  /** Alto de la escena: el panel de debajo sube o baja según lo que tenga que mostrar. */
  scene: number;
  /** El desinstalador le va quitando el color a la escena. */
  fade?: 'half' | 'full';
  /** Avance de la línea de marea, de 0 a 1. */
  progress?: number;
  failed?: boolean;
  /** Control junto a los botones de la ventana. */
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}

const minimizeWindow = async () => {
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().minimize();
  } catch {
    // Vista previa en el navegador
  }
};

/** Ventana fija de 720×440 que comparten el instalador y el desinstalador. */
export const SetupWindow: React.FC<SetupWindowProps> = ({
  name,
  title,
  subtitle,
  scene,
  fade,
  progress = 0,
  failed = false,
  headerExtra,
  children,
}) => {
  const t = useT();
  return (
    <main
      className="setup-window"
      data-fade={fade}
      style={{ '--setup-scene': `${scene}px` } as React.CSSProperties}
    >
      <div className="setup-scene" />

      <header className="setup-header" data-tauri-drag-region>
        <span>{name}</span>
        {headerExtra}
        <button
          type="button"
          className="ui-icon-btn"
          onClick={minimizeWindow}
          aria-label={t.window.minimize}
        >
          <Minus size={18} />
        </button>
        <button
          type="button"
          className="ui-icon-btn danger"
          onClick={closeSetup}
          aria-label={t.window.close}
        >
          <X size={18} />
        </button>
      </header>

      <div className="setup-sheet">
        <div className="setup-identity">
          <img src={logoImg} alt="" />
          <div>
            <h1>{title}</h1>
            <p title={subtitle}>{subtitle}</p>
          </div>
        </div>
        <div className="tide-track">
          <div
            className={`tide-fill ${failed ? 'failed' : ''}`}
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
        <div className="setup-body">{children}</div>
      </div>
    </main>
  );
};
