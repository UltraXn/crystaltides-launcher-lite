import React, { useState, useEffect } from 'react';
import logoImg from '../assets/logo.webp';
import { Cpu, Database, Compass, ShieldCheck } from './icons';
import { useT } from '../store/launcherStore';
import { uiText } from '../i18n/uiText';

type MvpType = '1' | '2' | '3';

const PREVIEW_STEPS = [
  { p: 18, get text() { return uiText().initNetwork; } },
  { p: 48, get text() { return uiText().checkingJava; } },
  { p: 82, get text() { return uiText().syncingProfiles; } },
  { p: 100, get text() { return uiText().readyToDive; } },
];

function useMvpSelection(): [MvpType, (mvp: MvpType) => void] {
  const [activeMvp, setActiveMvp] = useState<MvpType>('1');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const m = params.get('mvp');
    if (m === '1' || m === '2' || m === '3') {
      setActiveMvp(m);
    }
  }, []);

  const handleSelectMvp = (mvp: MvpType) => {
    setActiveMvp(mvp);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mvp', mvp);
      window.history.replaceState({}, '', url.toString());
    }
  };

  return [activeMvp, handleSelectMvp];
}

function useSplashProgress(isPreview: boolean) {
  const t = useT();
  const [progress, setProgress] = useState(15);
  const [statusText, setStatusText] = useState(t.ui.startingSubsystems);

  useEffect(() => {
    if (!isPreview) {
      const timer1 = setTimeout(() => {
        setProgress(45);
        setStatusText(t.ui.checkingRuntime);
      }, 300);

      const timer2 = setTimeout(() => {
        setProgress(80);
        setStatusText(t.ui.loadingProfiles);
      }, 700);

      const timer3 = setTimeout(() => {
        setProgress(100);
        setStatusText(t.ui.readyToDive);
      }, 1100);

      return () => {
        clearTimeout(timer1);
        clearTimeout(timer2);
        clearTimeout(timer3);
      };
    }

    let step = 0;
    const interval = setInterval(() => {
      step = (step + 1) % PREVIEW_STEPS.length;
      setProgress(PREVIEW_STEPS[step].p);
      setStatusText(PREVIEW_STEPS[step].text);
    }, 2200);

    return () => clearInterval(interval);
  }, [isPreview]);

  return { progress, statusText };
}

interface PreviewSwitcherProps {
  activeMvp: MvpType;
  onSelectMvp: (m: MvpType) => void;
}

const PreviewSwitcher: React.FC<PreviewSwitcherProps> = ({ activeMvp, onSelectMvp }) => {
  const t = useT();
  const options: { id: MvpType; label: string }[] = [
    { id: '1', label: 'MVP 1 • Abyssal Portal' },
    { id: '2', label: 'MVP 2 • Cinematic Horizon' },
    { id: '3', label: 'MVP 3 • Tactical Telemetry' },
  ];

  return (
    <div
      style={{
        position: 'absolute',
        top: '20px',
        zIndex: 9999,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 10px',
        background: 'rgba(26, 32, 42, 0.85)',
        backdropFilter: 'blur(16px)',
        border: '1px solid rgba(var(--accent-rgb), 0.25)',
        borderRadius: '9999px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)',
      }}
    >
      <span
        style={{
          fontSize: '11px',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          paddingLeft: '6px',
        }}
      >
        {t.ui.prototypes}
      </span>
      {options.map((opt) => {
        const isActive = activeMvp === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelectMvp(opt.id)}
            style={{
              background: isActive
                ? 'rgba(var(--accent-rgb), 0.3)'
                : 'transparent',
              border: isActive
                ? '1px solid rgba(var(--accent-rgb), 0.6)'
                : '1px solid transparent',
              color: isActive ? 'var(--accent-text)' : 'var(--text-muted)',
              padding: '4px 12px',
              borderRadius: '9999px',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};


interface MvpProps {
  progress: number;
  statusText: string;
}

const SplashMvp1: React.FC<MvpProps> = ({ progress, statusText }) => (
  <div className="splash">
    <img src={logoImg} alt="" />
    <h1>CrystalTides</h1>
    <div className="tide-track">
      <div className="tide-fill" style={{ transform: `scaleX(${progress / 100})` }} />
    </div>
    <p role="status">{statusText}</p>
  </div>
);

const SplashMvp2: React.FC<MvpProps> = ({ progress, statusText }) => {
  const t = useT();
  return (
  <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Bioluminescent Ocean Floor Gradient Wave */}
          <div
            style={{
              position: 'absolute',
              bottom: '-120px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '120vw',
              height: '420px',
              borderRadius: '50% 50% 0 0',
              background:
                'transparent',
              filter: 'blur(50px)',
              pointerEvents: 'none',
            }}
          />

          {/* Central Hero Composition */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              zIndex: 2,
            }}
          >
            {/* Hero Logo with Orbital Ring */}
            <div
              style={{
                position: 'relative',
                width: '130px',
                height: '130px',
                marginBottom: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Spinning Orbital Ring */}
              <div
                style={{
                  position: 'absolute',
                  inset: '-14px',
                  borderRadius: '50%',
                  border: '1px dashed rgba(var(--accent-rgb), 0.35)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: '-4px',
                  borderRadius: '50%',
                  background:
                    'transparent',
                  filter: 'blur(18px)',
                }}
              />
              <img
                src={logoImg}
                alt="CrystalTides Logo"
                style={{
                  width: '110px',
                  height: '110px',
                  objectFit: 'contain',
                  filter: 'none',
                  position: 'relative',
                  zIndex: 2,
                }}
              />
            </div>

            {/* Cinematic Spaced Typography */}
            <h1
              style={{
                fontSize: '28px',
                fontWeight: 600,
                margin: '0 0 6px 0',
                background: '#ffffff',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              CrystalTides
            </h1>

            <span
              style={{
                fontSize: '11px',
                color: 'var(--text-muted)',
                fontWeight: 600,
                marginBottom: '40px',
              }}
            >
              {t.ui.abyssalAwakening}
            </span>

            {/* Extended Slim Progress Line */}
            <div
              style={{
                width: '380px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: '3px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  borderRadius: '9999px',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${progress}%`,
                    background: 'var(--accent-primary)',
                    borderRadius: '9999px',
                    boxShadow: 'none',
                    transition: 'width 0.4s ease-out',
                  }}
                />
              </div>

              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '11px',
                  color: 'var(--text-secondary)',
                }}
              >
                <span style={{ fontFamily: 'var(--app-font-family)' }}>{statusText}</span>
                <span style={{ fontWeight: 600, color: 'var(--accent-text)', fontVariantNumeric: 'tabular-nums' }}>
                  {progress}%
                </span>
              </div>
            </div>

            {/* Rotative Lore / Discovery Tip */}
            <div
              style={{
                marginTop: '36px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                background: 'rgba(26, 32, 42, 0.55)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                fontSize: '11px',
                color: 'var(--text-secondary)',
                maxWidth: '460px',
              }}
            >
              <Compass size={14} color="var(--accent-text)" style={{ flexShrink: 0 }} />
              <span>
                <strong>{t.ui.explorationTip}</strong> {t.ui.reefTip}
              </span>
            </div>
          </div>
        </div>
);
};

const SplashMvp3: React.FC<MvpProps> = ({ progress, statusText }) => (
  <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: '460px',
            background: 'rgba(13, 18, 26, 0.92)',
            border: '1px solid rgba(var(--accent-rgb), 0.28)',
            borderRadius: '14px',
            padding: '24px 26px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
            fontFamily: 'var(--font-fira)',
          }}
        >
          {/* Header Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingBottom: '14px',
              marginBottom: '16px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <img src={logoImg} alt="Logo" style={{ width: '22px', height: '22px' }} />
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '0.5px' }}>
                CRYSTALTIDES // BOOTLOADER
              </span>
            </div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--success)',
                background: 'rgba(var(--success-rgb), 0.12)',
                padding: '2px 8px',
                borderRadius: '4px',
                border: '1px solid rgba(var(--success-rgb), 0.3)',
              }}
            >
              SYS_READY
            </span>
          </div>

          {/* Sequential Step Nodes */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              marginBottom: '20px',
              fontSize: '11px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 12px',
                background: progress >= 20 ? 'rgba(var(--accent-rgb), 0.08)' : 'rgba(255, 255, 255, 0.02)',
                border: `1px solid ${progress >= 20 ? 'rgba(var(--accent-rgb), 0.35)' : 'rgba(255, 255, 255, 0.05)'}`,
                borderRadius: '8px',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
                <Cpu size={13} color="var(--accent-text)" /> 01 // RUNTIME ENGINE
              </span>
              <span style={{ color: progress >= 20 ? 'var(--success)' : 'var(--text-muted)', fontWeight: 600 }}>
                {progress >= 20 ? '[ONLINE]' : '[INIT...]'}
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 12px',
                background: progress >= 50 ? 'rgba(var(--accent-rgb), 0.08)' : 'rgba(255, 255, 255, 0.02)',
                border: `1px solid ${progress >= 50 ? 'rgba(var(--accent-rgb), 0.35)' : 'rgba(255, 255, 255, 0.05)'}`,
                borderRadius: '8px',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
                <ShieldCheck size={13} color="var(--accent-text)" /> 02 // JAVA VIRTUAL MACHINE
              </span>
              <span style={{ color: progress >= 50 ? 'var(--success)' : 'var(--text-muted)', fontWeight: 600 }}>
                {progress >= 50 ? '[HOTSPOT 21]' : '[PENDING]'}
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 12px',
                background: progress >= 80 ? 'rgba(var(--accent-rgb), 0.08)' : 'rgba(255, 255, 255, 0.02)',
                border: `1px solid ${progress >= 80 ? 'rgba(var(--accent-rgb), 0.35)' : 'rgba(255, 255, 255, 0.05)'}`,
                borderRadius: '8px',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
                <Database size={13} color="var(--accent-text)" /> 03 // CACHE & PROFILES
              </span>
              <span style={{ color: progress >= 80 ? 'var(--success)' : 'var(--text-muted)', fontWeight: 600 }}>
                {progress >= 80 ? '[SYNCED]' : '[WAITING]'}
              </span>
            </div>
          </div>

          {/* Segmented Tactical Progress Bar */}
          <div style={{ marginBottom: '14px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '11px',
                color: 'var(--text-secondary)',
                marginBottom: '6px',
              }}
            >
              <span>{statusText}</span>
              <span style={{ color: 'var(--accent-text)', fontWeight: 600 }}>{progress}%</span>
            </div>
            <div
              style={{
                width: '100%',
                height: '8px',
                background: 'rgba(0, 0, 0, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '3px',
                padding: '1px',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${progress}%`,
                  background: 'repeating-linear-gradient(45deg, var(--accent-primary), var(--accent-primary) 6px, #0284c7 6px, #0284c7 12px)',
                  borderRadius: '2px',
                  transition: 'width 0.4s ease',
                  boxShadow: 'none',
                }}
              />
            </div>
          </div>

          {/* Hardware & Network Metrics Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '11px',
              color: 'var(--text-muted)',
              paddingTop: '10px',
              borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            }}
          >
            <span>MEM: 4096 MB</span>
            <span>SERVER: mc.crystaltidessmp.net</span>
            <span style={{ color: 'var(--success)' }}>PING: 12ms</span>
          </div>
        </div>
);

const renderMvpView = (mvp: string, progress: number, statusText: string) => {
  if (mvp === '2') return <SplashMvp2 progress={progress} statusText={statusText} />;
  if (mvp === '3') return <SplashMvp3 progress={progress} statusText={statusText} />;
  return <SplashMvp1 progress={progress} statusText={statusText} />;
};

export const SplashScreen: React.FC = () => {
  const isPreview =
    typeof window !== 'undefined' && window.location.search.includes('preview=splash');
  const [activeMvp, handleSelectMvp] = useMvpSelection();
  const { progress, statusText } = useSplashProgress(isPreview);

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: 'var(--surface-base)',
        position: 'relative',
        overflow: 'hidden',
        userSelect: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--app-font-family)',
      }}
    >
      {isPreview && <PreviewSwitcher activeMvp={activeMvp} onSelectMvp={handleSelectMvp} />}
      {renderMvpView(activeMvp, progress, statusText)}
    </div>
  );
};
