import React, { useState, useEffect } from 'react';
import { X, Globe } from '../icons';
import logoImg from '../../assets/logo.webp';
import { DiscordIcon } from '../icons/DiscordIcon';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../../store/launcherStore';
import { checkForAppUpdates } from '../../services/updateService';
import { APP_VERSION } from '../../config/version';

function getOperatingSystem(): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (ua.includes('Mac')) return 'macOS';
  if (ua.includes('Linux')) return 'Linux · x64';
  return 'Windows · x64';
}

export const AboutModal: React.FC = () => {
  const t = useT();
  const activeModal = useLauncherStore((s: LauncherState) => s.activeModal);
  const [appVersion, setAppVersion] = useState<string>(APP_VERSION);

  useEffect(() => {
    let isMounted = true;
    checkForAppUpdates()
      .then((info) => {
        if (!isMounted) return;
        setAppVersion(info.currentVersion || APP_VERSION);
      })
      .catch(() => {
        if (!isMounted) return;
        setAppVersion(APP_VERSION);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const specs: [string, string][] = [
    [t.about.system, getOperatingSystem()],
    [t.about.engineLabel, 'Tauri 2 (Rust)'],
    [t.about.runtimeLabel, 'Edge WebView2'],
    [t.about.interfaceLabel, 'Papyrus 1.2.0'],
  ];

  if (activeModal !== 'about') return null;

  return (
    <div className="papyrus-modal-overlay">
      <button
        type="button"
        aria-label={t.settings.close}
        tabIndex={-1}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          background: 'transparent',
          cursor: 'default',
        }}
        onClick={launcherActions.closeModal}
      />
      <dialog
        open
        className="papyrus-about-card"
        aria-labelledby="about-modal-title"
      >
        <div className="dialog-header">
          <h2 id="about-modal-title">{t.about.title}</h2>
          <button
            type="button"
            onClick={launcherActions.closeModal}
            className="ui-icon-btn"
            title={t.settings.close}
            aria-label={t.settings.close}
          >
            <X size={18} />
          </button>
        </div>

        <div className="about-identity">
          <img src={logoImg} alt="" />
          <div>
            <strong>CrystalTides Launcher Lite</strong>
            <span>{t.about.launcherVersion.replace('{version}', appVersion)}</span>
          </div>
        </div>

        <dl className="about-specs">
          {specs.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <p className="about-legal">{t.about.disclaimer}</p>

        <div className="dialog-footer">
          <a
            href="https://crystaltidessmp.net/support"
            target="_blank"
            rel="noreferrer"
            className="ui-btn"
            style={{ marginRight: 'auto', textDecoration: 'none' }}
          >
            {t.about.reportBug}
          </a>
          <a
            href="https://discord.gg/TDmwYNnvyT"
            target="_blank"
            rel="noreferrer"
            className="ui-icon-btn"
            title={t.about.openDiscord}
            aria-label={t.about.openDiscord}
          >
            <DiscordIcon style={{ width: '18px', height: '18px' }} />
          </a>
          <a
            href="https://crystaltidessmp.net"
            target="_blank"
            rel="noreferrer"
            className="ui-icon-btn"
            title={t.about.openWebsite}
            aria-label={t.about.openWebsite}
          >
            <Globe size={18} />
          </a>
        </div>
      </dialog>
    </div>
  );
};
