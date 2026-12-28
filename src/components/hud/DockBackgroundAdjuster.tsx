import React from 'react';
import { Sliders, RotateCcw } from '../icons';
import { useLauncherStore, launcherActions, LauncherState, useT } from '../../store/launcherStore';

export const DockBackgroundAdjuster: React.FC = () => {
  const t = useT();
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const posX = dockConfig.dockBgPosX ?? 50;
  const posY = dockConfig.dockBgPosY ?? 50;
  const scale = dockConfig.dockBgScale ?? 100;
  const opacity = Math.round((dockConfig.dockBgOpacity ?? 1) * 100);

  const presetBtnStyle = (isActive: boolean): React.CSSProperties => ({
    padding: '3px 4px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 600,
    cursor: 'pointer',
    background: isActive ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.04)',
    border: isActive ? '1px solid rgba(255, 255, 255, 0.35)' : '1px solid rgba(255, 255, 255, 0.08)',
    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
    transition: 'background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease, box-shadow 0.12s ease, opacity 0.12s ease, transform 0.12s ease',
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '9px',
        padding: '8px 10px',
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '8px',
        marginTop: '2px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <Sliders size={11} /> {t.ui.fitAndFraming}
        </span>
        {(posX !== 50 || posY !== 50 || scale !== 100 || opacity !== 100) && (
          <button
            type="button"
            onClick={() => launcherActions.resetDockBackgroundTransform()}
            title={t.ui.resetBgPositionZoom}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              padding: '2px 4px',
              borderRadius: '4px',
            }}
          >
            <RotateCcw size={9} /> {t.ui.resetFraming}
          </button>
        )}
      </div>

      {/* 1. Posición Vertical (Y) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {t.ui.verticalPos}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-primary)',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {posY}%
          </span>
        </div>
        <input
          type="range"
          aria-label={t.hudEditor.posY}
          min="0"
          max="100"
          value={posY}
          onChange={(e) =>
            launcherActions.updateDockBackgroundTransform({ posY: Number(e.target.value) })
          }
          style={{ width: '100%', accentColor: '#cbd5e1', cursor: 'pointer' }}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
          <button
            type="button"
            onClick={() => launcherActions.updateDockBackgroundTransform({ posY: 15 })}
            style={presetBtnStyle(posY === 15)}
          >
            {t.ui.top15}
          </button>
          <button
            type="button"
            onClick={() => launcherActions.updateDockBackgroundTransform({ posY: 50 })}
            style={presetBtnStyle(posY === 50)}
          >
            {t.ui.center50}
          </button>
          <button
            type="button"
            onClick={() => launcherActions.updateDockBackgroundTransform({ posY: 85 })}
            style={presetBtnStyle(posY === 85)}
          >
            {t.ui.bottom85}
          </button>
        </div>
      </div>

      {/* 2. Posición Horizontal (X) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {t.ui.horizontalPos}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-primary)',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {posX}%
          </span>
        </div>
        <input
          type="range"
          aria-label={t.hudEditor.posX}
          min="0"
          max="100"
          value={posX}
          onChange={(e) =>
            launcherActions.updateDockBackgroundTransform({ posX: Number(e.target.value) })
          }
          style={{ width: '100%', accentColor: '#cbd5e1', cursor: 'pointer' }}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
          <button
            type="button"
            onClick={() => launcherActions.updateDockBackgroundTransform({ posX: 15 })}
            style={presetBtnStyle(posX === 15)}
          >
            {t.ui.left15}
          </button>
          <button
            type="button"
            onClick={() => launcherActions.updateDockBackgroundTransform({ posX: 50 })}
            style={presetBtnStyle(posX === 50)}
          >
            {t.ui.center50}
          </button>
          <button
            type="button"
            onClick={() => launcherActions.updateDockBackgroundTransform({ posX: 85 })}
            style={presetBtnStyle(posX === 85)}
          >
            {t.ui.right85}
          </button>
        </div>
      </div>

      {/* 3. Zoom / Escala */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {t.ui.zoomScale}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-primary)',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {scale}%
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <input
            type="range"
            aria-label={t.hudEditor.zoomScale}
            min="100"
            max="250"
            value={scale}
            onChange={(e) =>
              launcherActions.updateDockBackgroundTransform({ scale: Number(e.target.value) })
            }
            style={{ flex: 1, accentColor: '#cbd5e1', cursor: 'pointer' }}
          />
          {scale !== 100 && (
            <button
              type="button"
              onClick={() => launcherActions.updateDockBackgroundTransform({ scale: 100 })}
              style={{
                fontSize: '11px',
                padding: '2px 5px',
                borderRadius: '4px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              100%
            </button>
          )}
        </div>
      </div>

      {/* 4. Opacidad de Fondo */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {t.ui.bgOpacity}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-primary)',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {opacity}%
          </span>
        </div>
        <input
          type="range"
          aria-label={t.hudEditor.bgOpacity}
          min="15"
          max="100"
          value={opacity}
          onChange={(e) =>
            launcherActions.updateDockBackgroundTransform({
              opacity: Number(e.target.value) / 100,
            })
          }
          style={{ width: '100%', accentColor: '#cbd5e1', cursor: 'pointer' }}
        />
      </div>
    </div>
  );
};
