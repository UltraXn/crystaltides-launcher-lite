import React, { useState, useRef } from 'react';
import {
  X,
  Plus,
  Check,
  Trash2,
  Lock,
  Shield,
  WifiOff,
  Loader2,
  User,
  LogOut,
  Image as ImageIcon,
  AlertTriangle,
} from '../icons';
import {
  useLauncherStore,
  launcherActions,
  LauncherState,
  UserAccount,
  useT,
} from '../../store/launcherStore';
import { validateMinecraftUsername, generateOfflineUuid } from '../../services/offlineAuth';
import logoImg from '../../assets/logo.webp';
import { MicrosoftLogo } from '../common/MicrosoftLogo';
import { loginWithCrystalTides } from '../../services/crystalAuthService';

interface AccountRowItemProps {
  acc: UserAccount;
  isActive: boolean;
  totalAccounts: number;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onUploadSkin: (id: string) => void;
  t: ReturnType<typeof useT>;
}

const renderAccountAvatar = (acc: { skinUrl?: string; uuid?: string; username: string }) => {
  if (acc.skinUrl) {
    return <img src={acc.skinUrl} alt="Skin" className="skin-head-img" />;
  }
  if (acc.uuid && acc.uuid !== '00000000-0000-0000-0000-000000000000') {
    return (
      <img
        src={`https://mc-heads.net/avatar/${acc.uuid}/48`}
        alt={acc.username}
        className="skin-head-img"
      />
    );
  }
  return <User size={20} color="var(--text-secondary)" />;
};

export const AccountRowItem: React.FC<AccountRowItemProps> = ({
  acc,
  isActive,
  totalAccounts,
  onSelect,
  onRemove,
  onUploadSkin,
  t,
}) => {
  const getAccountTypeLabel = () => {
    if (acc.type === 'microsoft') return t.accounts.microsoftAuth;
    if (acc.type === 'crystaltides') return 'CrystalTides SMP';
    return t.accounts.offlineAccount;
  };

  return (
    <div className={`account-row-item ${isActive ? 'active' : ''}`}>
      <button
        type="button"
        className="account-row-left"
        onClick={() => onSelect(acc.id)}
        aria-label={`${t.accounts.select} ${acc.username}`}
      >
        <div className="account-skin-head">
          {renderAccountAvatar(acc)}
        </div>
        <div className="account-details-col">
          <div className="account-username-row">
            <span className="account-username">{acc.username}</span>
            {isActive && <span className="account-active-tag">{t.accounts.activeTag}</span>}
            {acc.requiresReauth && (
              <span className="account-reauth-tag">{t.accounts.requiresReauthTag}</span>
            )}
          </div>
          <span className="account-type-sub">{getAccountTypeLabel()}</span>
        </div>
      </button>

      <div className="account-row-actions">
        <button
          type="button"
          onClick={() => onUploadSkin(acc.id)}
          className="ui-btn"
          title={t.accounts.uploadSkinTitle}
        >
          {t.accounts.changeSkin}
        </button>

        {totalAccounts > 1 && (
          <button
            type="button"
            onClick={() => onRemove(acc.id)}
            className="ui-icon-btn danger"
            title={t.accounts.deleteProfileTitle}
            aria-label={t.accounts.deleteProfileTitle}
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>
    </div>
  );
};

interface AddAccountOptionProps {
  icon: React.ReactNode;
  label: string;
  hint: string;
  onClick?: () => void;
  busy?: boolean;
}

/** Sin `onClick`, la opción se muestra apagada: todavía no está disponible. */
const AddAccountOption: React.FC<AddAccountOptionProps> = ({ icon, label, hint, onClick, busy }) => (
  <button type="button" className="account-add-option" onClick={onClick} disabled={!onClick || busy}>
    <span className="account-add-icon">{icon}</span>
    <span className="account-add-text">
      <strong>{label}</strong>
      <span>{hint}</span>
    </span>
    {onClick && (busy ? <Loader2 size={18} className="login-btn-spinner" /> : <Plus size={18} />)}
  </button>
);

interface GuestFormProps {
  username: string;
  onChangeUsername: (u: string) => void;
  error?: string | null;
  skinUrl?: string;
  onOpenSkinUpload: () => void;
  onCancel: () => void;
  onSubmit: (e: React.SyntheticEvent<HTMLFormElement>) => void;
  t: ReturnType<typeof useT>;
}

export const GuestForm: React.FC<GuestFormProps> = ({
  username,
  onChangeUsername,
  error,
  skinUrl,
  onOpenSkinUpload,
  onCancel,
  onSubmit,
  t,
}) => (
  <form
    onSubmit={onSubmit}
    className="account-add-form"
  >
    {error && (
      <div
        className="login-error-alert"
        role="alert"
      >
        {error}
      </div>
    )}
    <div style={{ display: 'flex', gap: '8px', width: '100%', alignItems: 'center' }}>
      <input
        type="text"
        aria-label={t.accounts.usernamePlaceholder}
        placeholder={t.accounts.usernamePlaceholder}
        value={username}
        onChange={(e) => onChangeUsername(e.target.value)}
        className="ui-input"
        style={{ flex: 1 }}
      />
      <button
        type="button"
        onClick={onOpenSkinUpload}
        className="ui-btn"
        title={t.accounts.uploadSkinTitle}
      >
        {skinUrl ? (
          <Check size={18} color="var(--success)" />
        ) : (
          <ImageIcon size={18} />
        )}
        {skinUrl ? t.accounts.skinLoaded : t.accounts.uploadSkinBtn}
      </button>
    </div>

    <div style={{ display: 'flex', gap: '8px', width: '100%', justifyContent: 'flex-end' }}>
      <button type="button" onClick={onCancel} className="ui-btn quiet">
        {t.accounts.cancelBtn}
      </button>
      <button
        type="submit"
        className="ui-btn primary"
      >
        {t.accounts.saveProfileBtn}
      </button>
    </div>
  </form>
);

interface CrystalFormProps {
  email: string;
  setEmail: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  error: string | null;
  loading: boolean;
  onCancel: () => void;
  onSubmit: (e: React.SyntheticEvent<HTMLFormElement>) => void;
  t: ReturnType<typeof useT>;
}

const CrystalForm: React.FC<CrystalFormProps> = ({
  email,
  setEmail,
  password,
  setPassword,
  error,
  loading,
  onCancel,
  onSubmit,
  t,
}) => (
  <form
    onSubmit={onSubmit}
    className="account-add-form"
  >
    {error && (
      <div className="login-error-alert" role="alert">
        {error}
      </div>
    )}
    <input
      type="email"
      aria-label={t.accounts.crystalEmailPlaceholder}
      placeholder={t.accounts.crystalEmailPlaceholder}
      value={email}
      onChange={(e) => setEmail(e.target.value)}
      className="ui-input"
      required
    />
    <input
      type="password"
      aria-label={t.accounts.crystalPasswordPlaceholder}
      placeholder={t.accounts.crystalPasswordPlaceholder}
      value={password}
      onChange={(e) => setPassword(e.target.value)}
      className="ui-input"
      required
    />
    <div style={{ display: 'flex', gap: '8px', width: '100%', justifyContent: 'flex-end' }}>
      <button type="button" onClick={onCancel} className="ui-btn quiet">
        {t.accounts.cancelBtn}
      </button>
      <button
        type="submit"
        disabled={loading}
        className="ui-btn primary"
      >
        {loading ? t.accounts.connecting : t.accounts.crystalConnectBtn}
      </button>
    </div>
  </form>
);

const cropSkinToAvatarHead = (dataUrl: string): Promise<string> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.addEventListener('load', () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.imageSmoothingEnabled = false;

        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;

        // Dimensiones de skin de Minecraft: 64x64, 64x32 o proporción 1:1 / 2:1 pequeña (<= 256)
        const isSkin =
          (w === 64 && (h === 64 || h === 32)) || ((w === h || w === h * 2) && w <= 256);

        if (isSkin) {
          const scale = w / 64;
          // Región de la cara (sx=8, sy=8, sw=8, sh=8) escalada al canvas 64x64
          ctx.drawImage(img, 8 * scale, 8 * scale, 8 * scale, 8 * scale, 0, 0, 64, 64);
          // Superponer capa del sombrero (sx=40, sy=8, sw=8, sh=8)
          ctx.drawImage(img, 40 * scale, 8 * scale, 8 * scale, 8 * scale, 0, 0, 64, 64);
        } else {
          // Avatar normal grande: redimensionar a 64x64 en el canvas
          ctx.drawImage(img, 0, 0, w, h, 0, 0, 64, 64);
        }

        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    });
    img.addEventListener('error', () => resolve(dataUrl));
    img.src = dataUrl;
  });
};

export const AccountsModal: React.FC = () => {
  const t = useT();
  const activeModal = useLauncherStore((s: LauncherState) => s.activeModal);
  const accounts = useLauncherStore((s: LauncherState) => s.accounts);
  const activeAccountId = useLauncherStore((s: LauncherState) => s.activeAccountId);
  const accountPersistenceError = useLauncherStore((s: LauncherState) => s.accountPersistenceError);

  const [newUsername, setNewUsername] = useState('');
  const [newSkinUrl, setNewSkinUrl] = useState<string | undefined>(undefined);
  const [addMode, setAddMode] = useState<'none' | 'guest' | 'crystaltides'>('none');
  const [isAddingMs, setIsAddingMs] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [msError, setMsError] = useState<string | null>(null);

  // CrystalTides Web Account state in AccountsModal
  const [crystalEmail, setCrystalEmail] = useState('');
  const [crystalPassword, setCrystalPassword] = useState('');
  const [isAddingCrystal, setIsAddingCrystal] = useState(false);
  const [crystalError, setCrystalError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editingAccountIdRef = useRef<string | null>(null);
  const rowFileInputRef = useRef<HTMLInputElement>(null);

  if (activeModal !== 'accounts') return null;

  const handleCreateCrystal = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    try {
      setIsAddingCrystal(true);
      setCrystalError(null);
      const profile = await loginWithCrystalTides(crystalEmail, crystalPassword);
      await launcherActions.addAccount({
        id: profile.id,
        username: profile.username,
        uuid: profile.uuid,
        role: profile.role,
        email: profile.email,
        skinUrl: profile.skinUrl,
        type: 'crystaltides',
        accessToken: profile.accessToken,
        refreshToken: profile.refreshToken,
        lastUsed: Date.now(),
      });
      setAddMode('none');
      setCrystalEmail('');
      setCrystalPassword('');
    } catch (err) {
      setCrystalError(err instanceof Error ? err.message : t.ui.connectFailed);
    } finally {
      setIsAddingCrystal(false);
    }
  };

  const handleAddMicrosoft = async () => {
    try {
      setIsAddingMs(true);
      setMsError(null);
      const { loginMicrosoftRedirect } = await import('../../services/microsoftAuthService');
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
      }
    } catch (err) {
      console.warn('Microsoft auth error:', err);
      setMsError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsAddingMs(false);
    }
  };

  const handleCreateGuest = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setGuestError(null);
    const clean = newUsername.trim();
    const val = validateMinecraftUsername(clean);
    if (!val.valid) {
      setGuestError(val.error ?? t.login.invalidUsername);
      return;
    }

    const offlineUuid = generateOfflineUuid(clean);

    await launcherActions.addAccount({
      id: `guest_${clean.toLowerCase()}`,
      username: clean,
      uuid: offlineUuid,
      skinUrl: newSkinUrl,
      type: 'guest',
      lastUsed: Date.now(),
    });

    setNewUsername('');
    setNewSkinUrl(undefined);
    setGuestError(null);
    setAddMode('none');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, isNewAccount: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    const handleLoad = async (event: ProgressEvent<FileReader>) => {
      reader.removeEventListener('load', handleLoad);
      const rawDataUrl = event.target?.result as string;
      if (!rawDataUrl) return;

      const dataUrl = await cropSkinToAvatarHead(rawDataUrl);

      if (isNewAccount) {
        setNewSkinUrl(dataUrl);
      } else if (editingAccountIdRef.current) {
        launcherActions.updateAccount(editingAccountIdRef.current, { skinUrl: dataUrl });
        editingAccountIdRef.current = null;
      }
    };
    reader.addEventListener('load', handleLoad, { once: true });
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const triggerRowSkinUpload = (accId: string) => {
    editingAccountIdRef.current = accId;
    rowFileInputRef.current?.click();
  };

  return (
    <div className="papyrus-modal-overlay">
      <button
        type="button"
        aria-label={t.ui.closeModal}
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
        className="papyrus-accounts-card"
        aria-labelledby="accounts-modal-title"
        style={{ color: 'inherit' }}
      >
        <input
          type="file"
          ref={fileInputRef}
          accept="image/png,.png"
          style={{ display: 'none' }}
          onChange={(e) => handleFileChange(e, true)}
        />
        <input
          type="file"
          ref={rowFileInputRef}
          accept="image/png,.png"
          style={{ display: 'none' }}
          onChange={(e) => handleFileChange(e, false)}
        />

        <div className="dialog-header">
          <h2 id="accounts-modal-title">{t.accounts.title}</h2>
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

        <div className="accounts-modal-body">
          {accountPersistenceError && (
            <div className="login-error-alert warning">
              <AlertTriangle size={18} />
              <span>{t.accounts.accountPersistenceWarning}</span>
            </div>
          )}
          {accounts.some((a) => a.requiresReauth) && (
            <div className="login-error-alert">
              <Shield size={18} />
              <span>{t.accounts.vaultDecryptionWarning}</span>
            </div>
          )}

          <div className="accounts-list-container">
            {accounts.map((acc: UserAccount) => (
              <AccountRowItem
                key={acc.id}
                acc={acc}
                isActive={acc.id === activeAccountId}
                totalAccounts={accounts.length}
                onSelect={launcherActions.setActiveAccount}
                onRemove={launcherActions.removeAccount}
                onUploadSkin={triggerRowSkinUpload}
                t={t}
              />
            ))}
          </div>

          {addMode === 'guest' && (
            <GuestForm
              username={newUsername}
              onChangeUsername={(u) => {
                setNewUsername(u);
                if (guestError) setGuestError(null);
              }}
              error={guestError}
              skinUrl={newSkinUrl}
              onOpenSkinUpload={() => fileInputRef.current?.click()}
              onCancel={() => {
                setAddMode('none');
                setNewSkinUrl(undefined);
                setGuestError(null);
              }}
              onSubmit={handleCreateGuest}
              t={t}
            />
          )}

          {addMode === 'crystaltides' && (
            <CrystalForm
              email={crystalEmail}
              setEmail={setCrystalEmail}
              password={crystalPassword}
              setPassword={setCrystalPassword}
              error={crystalError}
              loading={isAddingCrystal}
              onCancel={() => {
                setAddMode('none');
                setCrystalError(null);
              }}
              onSubmit={handleCreateCrystal}
              t={t}
            />
          )}

          {msError && (
            <div
              className="login-error-alert"
              role="alert"
            >
              {msError}
            </div>
          )}

          {addMode === 'none' && (
            <section className="account-add-section" aria-labelledby="accounts-add-title">
              <h3 id="accounts-add-title">{t.accounts.addTitle}</h3>
              <AddAccountOption
                icon={<MicrosoftLogo />}
                label="Microsoft"
                hint={isAddingMs ? t.accounts.connecting : t.accounts.microsoftHint}
                onClick={handleAddMicrosoft}
                busy={isAddingMs}
              />
              <AddAccountOption
                icon={<img src={logoImg} alt="" width={20} height={20} />}
                label="CrystalTides"
                hint={t.login.crystalComingSoon}
              />
              <AddAccountOption
                icon={<WifiOff size={20} />}
                label={t.accounts.btnOffline}
                hint={t.accounts.offlineHint}
                onClick={() => {
                  setAddMode('guest');
                  setGuestError(null);
                  setMsError(null);
                }}
              />
            </section>
          )}

          <div className="accounts-footer-row">
            <div className="accounts-vault-badge">
              <Lock size={18} />
              <span>{t.accounts.vaultBadge}</span>
            </div>

            <button onClick={() => launcherActions.logout()} type="button" className="ui-btn danger">
              <LogOut size={18} />
              <span>{t.accounts.logoutBtn}</span>
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
