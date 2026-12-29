import React, { useState } from 'react';
import { X, ArrowLeft, Loader2, Globe } from './icons';
import { DiscordIcon } from './icons/DiscordIcon';
import { YoutubeIcon } from './BottomBar';
import { MicrosoftLogo } from './common/MicrosoftLogo';
import logoImg from '../assets/logo.webp';
import { launcherActions, useLauncherStore, useT } from '../store/launcherStore';
import { validateMinecraftUsername, generateOfflineUuid } from '../services/offlineAuth';
import { loginWithCrystalTides } from '../services/crystalAuthService';

type ActiveLogin = 'offline' | 'microsoft' | 'crystaltides' | null;

const executeMicrosoftLogin = async (): Promise<void> => {
  try {
    const { loginMicrosoftRedirect } = await import('../services/microsoftAuthService');
    const authResult = await loginMicrosoftRedirect();
    if (authResult?.username && authResult?.uuid) {
      await launcherActions.addAccount({
        id: `ms_${authResult.uuid}`,
        username: authResult.username,
        uuid: authResult.uuid,
        accessToken: authResult.accessToken,
        refreshToken: authResult.refreshToken,
        type: 'microsoft',
        lastUsed: Date.now(),
      });
      return;
    }
  } catch (tauriErr: unknown) {
    console.warn('[Login] Tauri Microsoft Auth:', tauriErr);
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      throw tauriErr;
    }
  }

  // Simulated OAuth login for browser preview mode only
  await new Promise((r) => setTimeout(r, 700));
  await launcherActions.addAccount({
    id: `ms_${Date.now()}`,
    username: 'UltraXn',
    uuid: '853c80ef-3c37-49fd-aa49-938b674adae6',
    type: 'microsoft',
    lastUsed: Date.now(),
  });
};

interface LoginCloseButtonProps {
  authMode: 'offline' | 'crystaltides';
  hasAccounts: boolean;
  onBackToOffline: () => void;
}

const LoginCloseButton: React.FC<LoginCloseButtonProps> = ({
  authMode,
  hasAccounts,
  onBackToOffline,
}) => {
  const t = useT();
  if (authMode === 'crystaltides') {
    return (
      <button
        type="button"
        className="ui-icon-btn login-card-close"
        title={t.ui.goBack}
        aria-label={t.ui.goBack}
        onClick={onBackToOffline}
      >
        <X size={18} />
      </button>
    );
  }

  if (hasAccounts) {
    return (
      <button
        type="button"
        className="ui-icon-btn login-card-close"
        title={t.ui.backToLauncher}
        aria-label={t.ui.backToLauncher}
        onClick={() => launcherActions.setView('home')}
      >
        <X size={18} />
      </button>
    );
  }

  return null;
};

const LoginHeading: React.FC<{ title: string; subtitle: string }> = ({ title, subtitle }) => (
  <div className="login-header-text">
    <img src={logoImg} alt="" className="login-logo" />
    <div>
      <h1 className="login-main-title">{title}</h1>
      <p className="login-sub-title">{subtitle}</p>
    </div>
  </div>
);

interface OfflineLoginSectionProps {
  t: ReturnType<typeof useT>;
  username: string;
  setUsername: (name: string) => void;
  rememberAccount: boolean;
  setRememberAccount: (remember: boolean) => void;
  activeLogin: ActiveLogin;
  handleDirectLogin: (e: React.SyntheticEvent) => void;
  handleMicrosoftLogin: () => void;
}

const OfflineLoginSection: React.FC<OfflineLoginSectionProps> = ({
  t,
  username,
  setUsername,
  rememberAccount,
  setRememberAccount,
  activeLogin,
  handleDirectLogin,
  handleMicrosoftLogin,
}) => (
  <>
    <LoginHeading title={t.login.title} subtitle={t.login.subtitle} />

    <form onSubmit={handleDirectLogin} className="login-inputs-form">
      <label className="login-field">
        <span>{t.login.nicknameLabel}</span>
        <input
          type="text"
          placeholder={t.login.nicknamePlaceholder}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="ui-input"
          maxLength={16}
        />
      </label>

      <label htmlFor="login-remember-account" className="login-checkbox-label">
        <input
          id="login-remember-account"
          type="checkbox"
          checked={rememberAccount}
          onChange={(e) => setRememberAccount(e.target.checked)}
          className="papyrus-checkbox"
        />
        <span>{t.login.rememberNickname}</span>
      </label>

      <button type="submit" disabled={Boolean(activeLogin)} className="ui-btn primary login-submit">
        {activeLogin === 'offline' ? <Loader2 size={18} className="login-btn-spinner" /> : t.login.playBtn}
      </button>
    </form>

    <div className="login-or-divider">
      <div className="login-divider-bar" />
      <span>{t.login.orDivider}</span>
      <div className="login-divider-bar" />
    </div>

    <div className="login-oauth-options">
      <button
        type="button"
        aria-label={t.ui.signInMicrosoft}
        aria-busy={activeLogin === 'microsoft'}
        onClick={handleMicrosoftLogin}
        disabled={Boolean(activeLogin)}
        className="ui-btn login-provider"
      >
        {activeLogin === 'microsoft' ? (
          <Loader2 size={18} className="login-btn-spinner" />
        ) : (
          <MicrosoftLogo />
        )}
        <span>{activeLogin === 'microsoft' ? t.login.msConnecting : t.login.microsoftTitle}</span>
      </button>

      <button
        type="button"
        title={t.login.crystalComingSoonTooltip}
        disabled
        className="ui-btn login-provider coming-soon"
      >
        <img src={logoImg} alt="" className="login-provider-logo" />
        <span>CrystalTides</span>
        <span className="login-provider-note">{t.login.crystalComingSoon}</span>
      </button>
    </div>
  </>
);

interface CrystalLoginSectionProps {
  t: ReturnType<typeof useT>;
  crystalEmail: string;
  setCrystalEmail: (email: string) => void;
  crystalPassword: string;
  setCrystalPassword: (password: string) => void;
  rememberAccount: boolean;
  setRememberAccount: (remember: boolean) => void;
  activeLogin: ActiveLogin;
  handleCrystalLogin: (e: React.SyntheticEvent) => void;
  onBackToOffline: () => void;
}

const CrystalLoginSection: React.FC<CrystalLoginSectionProps> = ({
  t,
  crystalEmail,
  setCrystalEmail,
  crystalPassword,
  setCrystalPassword,
  rememberAccount,
  setRememberAccount,
  activeLogin,
  handleCrystalLogin,
  onBackToOffline,
}) => (
  <>
    <LoginHeading title="CrystalTides SMP" subtitle={`${t.login.crystalSubTitlePrefix} crystaltidessmp.net`} />

    <form onSubmit={handleCrystalLogin} className="login-inputs-form">
      <div className="login-fields-col">
        <input
          type="email"
          placeholder={t.login.crystalEmailPlaceholder}
          aria-label={t.login.crystalEmailPlaceholder}
          value={crystalEmail}
          onChange={(e) => setCrystalEmail(e.target.value)}
          className="ui-input"
          required
        />

        <input
          type="password"
          placeholder={t.login.crystalPasswordPlaceholder}
          aria-label={t.login.crystalPasswordPlaceholder}
          value={crystalPassword}
          onChange={(e) => setCrystalPassword(e.target.value)}
          className="ui-input"
          required
        />
      </div>

      <label htmlFor="login-remember-crystal" className="login-checkbox-label">
        <input
          id="login-remember-crystal"
          type="checkbox"
          checked={rememberAccount}
          onChange={(e) => setRememberAccount(e.target.checked)}
          className="papyrus-checkbox"
        />
        <span>{t.login.rememberCrystal}</span>
      </label>

      <button type="submit" disabled={Boolean(activeLogin)} className="ui-btn primary login-submit">
        {activeLogin === 'crystaltides' ? (
          <Loader2 size={18} className="login-btn-spinner" />
        ) : (
          t.login.crystalConnectBtn
        )}
      </button>

      <button type="button" onClick={onBackToOffline} className="ui-btn quiet">
        <ArrowLeft size={18} /> {t.login.backToOffline}
      </button>
    </form>
  </>
);

const LoginFooterSocials: React.FC = () => (
  <footer className="papyrus-social-dock login-bottom-socials">
    <a
      href="https://youtube.com"
      target="_blank"
      rel="noreferrer"
      className="papyrus-social-btn"
      title="YouTube"
    >
      <YoutubeIcon style={{ width: '18px', height: '18px' }} />
    </a>
    <a
      href="https://discord.gg/TDmwYNnvyT"
      target="_blank"
      rel="noreferrer"
      className="papyrus-social-btn"
      title="Discord"
    >
      <DiscordIcon style={{ width: '18px', height: '18px' }} />
    </a>
    <a
      href="https://crystaltidessmp.net"
      target="_blank"
      rel="noreferrer"
      className="papyrus-social-btn"
      title="Website"
    >
      <Globe style={{ width: '18px', height: '18px' }} />
    </a>
  </footer>
);

export const LoginView: React.FC = () => {
  const accounts = useLauncherStore((s) => s.accounts);
  const t = useT();
  const [authMode, setAuthMode] = useState<'offline' | 'crystaltides'>('offline');
  const [username, setUsername] = useState('');
  const [rememberAccount, setRememberAccount] = useState(true);

  // CrystalTides Web Account state
  const [crystalEmail, setCrystalEmail] = useState('');
  const [crystalPassword, setCrystalPassword] = useState('');

  const [activeLogin, setActiveLogin] = useState<ActiveLogin>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Microsoft OAuth Login flow
  const handleMicrosoftLogin = async () => {
    try {
      setActiveLogin('microsoft');
      setErrorMsg(null);
      await executeMicrosoftLogin();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t.login.msLoginError);
    } finally {
      setActiveLogin(null);
    }
  };

  // Direct login / Offline username login (No-Premium)
  const handleDirectLogin = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    const val = validateMinecraftUsername(username);
    if (!val.valid) {
      setErrorMsg(val.error ?? t.login.invalidUsername);
      return;
    }

    try {
      setActiveLogin('offline');
      setErrorMsg(null);

      const cleanName = username.trim();
      const offlineUuid = generateOfflineUuid(cleanName);

      const userAccount = {
        id: `guest_${cleanName.toLowerCase()}`,
        username: cleanName,
        uuid: offlineUuid,
        type: 'guest' as const,
        lastUsed: Date.now(),
      };

      await launcherActions.addAccount(userAccount, rememberAccount);
    } catch {
      setErrorMsg(t.login.saveAccountError);
    } finally {
      setActiveLogin(null);
    }
  };

  // CrystalTides SMP Official Web Account Login
  const handleCrystalLogin = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    try {
      setActiveLogin('crystaltides');
      setErrorMsg(null);

      const profile = await loginWithCrystalTides(crystalEmail, crystalPassword);

      await launcherActions.addAccount(
        {
          id: profile.id,
          username: profile.username,
          uuid: profile.uuid,
          role: profile.role,
          email: profile.email,
          skinUrl: profile.skinUrl,
          accessToken: profile.accessToken,
          refreshToken: profile.refreshToken,
          type: 'crystaltides',
          lastUsed: Date.now(),
        },
        rememberAccount,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.login.crystalLoginError);
    } finally {
      setActiveLogin(null);
    }
  };

  const handleBackToOffline = () => {
    setAuthMode('offline');
    setErrorMsg(null);
  };

  return (
    <div className="login-screen-wrapper">
      <div className="login-card-container">
        <LoginCloseButton
          authMode={authMode}
          hasAccounts={accounts.length > 0}
          onBackToOffline={handleBackToOffline}
        />

        {errorMsg && (
          <div className="login-error-alert" role="alert">
            {errorMsg}
          </div>
        )}

        {authMode === 'offline' ? (
          <OfflineLoginSection
            t={t}
            username={username}
            setUsername={setUsername}
            rememberAccount={rememberAccount}
            setRememberAccount={setRememberAccount}
            activeLogin={activeLogin}
            handleDirectLogin={handleDirectLogin}
            handleMicrosoftLogin={handleMicrosoftLogin}
          />
        ) : (
          <CrystalLoginSection
            t={t}
            crystalEmail={crystalEmail}
            setCrystalEmail={setCrystalEmail}
            crystalPassword={crystalPassword}
            setCrystalPassword={setCrystalPassword}
            rememberAccount={rememberAccount}
            setRememberAccount={setRememberAccount}
            activeLogin={activeLogin}
            handleCrystalLogin={handleCrystalLogin}
            onBackToOffline={handleBackToOffline}
          />
        )}
      </div>

      <LoginFooterSocials />
    </div>
  );
};
