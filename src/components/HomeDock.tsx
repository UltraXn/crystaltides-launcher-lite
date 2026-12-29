import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { createPortal } from 'react-dom';
import DOMPurify from 'dompurify';
import {
  Info,
  Settings,
  Play,
  X,
  FileText,
  CheckCircle2,
  User,
  Layers,
  Move,
  Square,
} from './icons';
import { DockLayoutTransition } from './DockLayoutTransition';
import { LoopVideo } from './common/LoopVideo';
import {
  useLauncherStore,
  launcherActions,
  LauncherState,
  DockButtonId,
  DockButtonCustomization,
  useT,
} from '../store/launcherStore';
import { useModuleStore, getModuleContext, type LauncherModule } from '../modules';
import {
  calculateDefaultButtonPositions,
  getElementDimensions,
  getEffectiveDockPosition,
  getEffectiveHudSide,
} from '../utils/collisionSystem';
import { useDockDrag, useDockResize } from '../hooks/useDockInteractions';
import type { InspectorTab } from './DockButtonInspector';
import { InspectorPopup } from './hud/InspectorPopup';
import { CoordBadge } from './common/CoordBadge';
import {
  resolveButtonBg,
  resolveDockBackground,
  resolveDockBorder,
  resolveDockCursor,
  resolveStatusClass,
  resolveButtonCursor,
  resolveButtonZIndex,
  resolveButtonColor,
  resolveOwnButtonColor,
  getEffectClassName,
  resolveFreeButtonBorder,
  clampCoordinates,
  shouldUpdateClampedPos,
  resolveStartButtonColors,
  computeDockDimensions,
  isDockButtonLabelVisible,
} from '../utils/homeDockUtils';

export type DraggingTargetId = 'dock' | DockButtonId | null;
export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface ResizeState {
  btnId: DockButtonId | 'dock';
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  direction: ResizeDirection;
}

const LogViewerModal = React.lazy(() =>
  import('./modals/LogViewerModal').then((m) => ({ default: m.LogViewerModal })),
);

const resolveLaunchInk = (isRunning: boolean, isLaunching: boolean, startInk: string): string => {
  if (isRunning) return 'var(--success)';
  return isLaunching ? 'var(--text-primary)' : startInk;
};

interface FreeButtonElementProps {
  pos: { x: number; y: number };
  isDraggingThis: boolean;
  isColliding: boolean;
  isEditingHud: boolean;
  scale: number;
  rotation: number;
  btnW: string;
  btnH: string;
  radius: string;
  effectClass: string;
  btnCustom: DockButtonCustomization | null | undefined;
  isLaunch: boolean;
  isRunning: boolean;
  isLaunching: boolean;
  startHoverBg: string;
  startSubtleBg: string;
  customBtnColor?: string | null;
  startColor: string;
  dockConfig: LauncherState['dockConfig'];
  t: ReturnType<typeof useT>;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onMouseDown: (e: React.MouseEvent) => void;
  buttonContent: React.ReactNode;
  resizeHandles: React.ReactNode;
  isSelected: boolean;
  isResizing?: boolean;
  isLaunchHovered?: boolean;
  onLaunchHover?: (h: boolean) => void;
}

interface AnimatedDockLabelProps {
  show: boolean;
  children: React.ReactNode;
  fontSize: string;
  color?: string;
  fontWeight?: number | string;
  transition?: string;
}

export const AnimatedDockLabel: React.FC<AnimatedDockLabelProps> = ({
  show,
  children,
  fontSize,
  color,
  fontWeight,
  transition,
}) => {
  const [shouldRender, setShouldRender] = useState(show);
  const [isVisible, setIsVisible] = useState(show);

  useEffect(() => {
    setIsVisible(show);
    if (show) {
      setShouldRender(true);
      return;
    }
    const timer = setTimeout(() => setShouldRender(false), 330);
    return () => clearTimeout(timer);
  }, [show]);

  if (!shouldRender) return null;

  return (
    <div
      className={`dock-label-wrapper ${isVisible ? 'label-visible' : 'label-hidden'}`}
      aria-hidden={!isVisible}
    >
      <span className="dock-label" style={{ fontSize, color, fontWeight, transition }}>
        {children}
      </span>
    </div>
  );
};

const resolveFreeButtonClasses = (
  isLaunch: boolean,
  isRunning: boolean,
  isLaunching: boolean,
  effectClass: string,
): string => {
  const launchClass = isLaunch ? 'start-game' : '';
  const statusClass = resolveStatusClass(isRunning, isLaunching);
  return `dock-segment ${launchClass} ${statusClass} ${effectClass}`.trim();
};

interface FreeButtonBackgroundVideoProps {
  btnCustom?: DockButtonCustomization | null;
}

const FreeButtonBackgroundVideo: React.FC<FreeButtonBackgroundVideoProps> = ({ btnCustom }) => {
  if (btnCustom?.bgType !== 'video' || !btnCustom.bgVideo) return null;
  return (
    <LoopVideo
      src={btnCustom.bgVideo}
      className="dock-button-video-bg"
      style={{ opacity: btnCustom.bgVideoOpacity ?? 0.85 }}
    />
  );
};

const getLaunchColors = (
  isLaunch: boolean,
  isRunning: boolean,
  isLaunchHovered: boolean | undefined,
  startHoverBg: string,
  startColor: string,
) => {
  if (isLaunch && isRunning && isLaunchHovered) {
    return { hoverBg: 'rgba(var(--danger-rgb), 0.16)', contentColor: 'var(--danger)' };
  }
  return { hoverBg: startHoverBg, contentColor: startColor };
};

const FreeButtonElement: React.FC<FreeButtonElementProps> = ({
  pos,
  isDraggingThis,
  isColliding,
  isEditingHud,
  scale,
  rotation,
  btnW,
  btnH,
  radius,
  effectClass,
  btnCustom,
  isLaunch,
  isRunning,
  isLaunching,
  startHoverBg,
  startSubtleBg,
  customBtnColor,
  startColor,
  dockConfig,
  t,
  buttonRef,
  onClick,
  onDoubleClick,
  onContextMenu,
  onMouseDown,
  buttonContent,
  resizeHandles,
  isSelected,
  isResizing,
  isLaunchHovered,
  onLaunchHover,
}) => {
  const isBlocked = isDraggingThis && isColliding;
  const buttonClasses = resolveFreeButtonClasses(isLaunch, isRunning, isLaunching, effectClass);
  const borderStyle = resolveFreeButtonBorder(
    { isEditing: isEditingHud, isSelected, isColliding: isBlocked },
    btnCustom,
    customBtnColor,
    dockConfig.dockBorderColorMode,
  );
  const cursorStyle = resolveButtonCursor(isEditingHud, isDraggingThis);
  const launchColors = getLaunchColors(
    isLaunch,
    isRunning,
    isLaunchHovered,
    startHoverBg,
    startColor,
  );

  return (
    <div
      className={`dock-free-button ${isResizing ? 'is-resizing' : ''}`}
      style={{
        position: 'absolute',
        left: `${pos.x}%`,
        top: `${pos.y}%`,
        transform: `translate(-50%, -50%) scale(${scale}) rotate(${rotation}deg)`,
        transformOrigin: 'center center',
        zIndex: resolveButtonZIndex(isDraggingThis, isEditingHud, isSelected, Boolean(isResizing)),
        transition: isDraggingThis
          ? 'none'
          : 'top 0.35s cubic-bezier(0.16, 1, 0.3, 1), left 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, transform 0.2s ease',
      }}
    >
      {isDraggingThis && <CoordBadge pos={pos} isColliding={isBlocked} />}

      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
        onMouseDown={onMouseDown}
        onMouseEnter={() => {
          if (isLaunch) onLaunchHover?.(true);
        }}
        onMouseLeave={() => {
          if (isLaunch) onLaunchHover?.(false);
        }}
        title={isLaunch && isRunning ? t.dock.runningTooltip : undefined}
        className={buttonClasses}
        style={{
          width: btnW,
          height: btnH,
          borderRadius: radius,
          background: resolveButtonBg({
            btnCustom,
            isLaunch,
            isRunning,
            isLaunching,
            startHoverBg: launchColors.hoverBg,
            startSubtleBg,
            customBtnColor,
            fallbackBg: resolveDockBackground(dockConfig.bgOpacity),
          }),
          color: resolveButtonColor(btnCustom, isLaunch, launchColors.contentColor, customBtnColor),
          border: borderStyle,
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
          cursor: cursorStyle,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <FreeButtonBackgroundVideo btnCustom={btnCustom} />

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            width: '100%',
            height: '100%',
            pointerEvents: isEditingHud ? 'auto' : 'none',
          }}
        >
          {buttonContent}
        </div>
      </button>

      {isEditingHud && <MoveGrip />}
      {resizeHandles}
    </div>
  );
};

interface FreeButtonsLayoutProps {
  activeButtons: DockButtonId[];
  activeModuleButtons?: Array<{
    module: LauncherModule;
    slot: NonNullable<LauncherModule['slots']['dockButton']>;
  }>;
  dockConfig: LauncherState['dockConfig'];
  draggingTarget: DraggingTargetId;
  tempPos: { x: number; y: number } | null;
  isEditingHud: boolean;
  isColliding: boolean;
  t: ReturnType<typeof useT>;
  buttonRefs: React.RefObject<Record<string, HTMLButtonElement | null>>;
  onButtonClick: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  onButtonDoubleClick?: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  onButtonContextMenu?: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  onButtonMouseDown: (e: React.MouseEvent, btnId: DockButtonId) => void;
  renderButtonContent: (btnId: DockButtonId) => React.ReactNode;
  renderResizeHandles: (btnId: DockButtonId) => React.ReactNode;
  selectedDockButtonId: DockButtonId | null;
  resizing?: ResizeState | null;
  liveResizeDims?: { width: number; height: number } | null;
  isRunning: boolean;
  isLaunching: boolean;
  startSegmentWidth: string;
  segmentWidth: string;
  segmentHeight: string;
  startHoverBg: string;
  startSubtleBg: string;
  startColor: string;
  getButtonCustomColor: (btnId: DockButtonId) => string | null | undefined;
  isLaunchHovered?: boolean;
  onLaunchHover?: (h: boolean) => void;
}

const resolveDimensionString = (
  liveDim?: number,
  customDim?: number,
  defaultDim?: string,
): string => {
  if (liveDim !== undefined && liveDim !== null) return `${liveDim}px`;
  if (customDim !== undefined && customDim !== null) return `${customDim}px`;
  return defaultDim ?? 'auto';
};

const FreeButtonsLayout: React.FC<FreeButtonsLayoutProps> = ({
  activeButtons,
  activeModuleButtons,
  dockConfig,
  draggingTarget,
  tempPos,
  isEditingHud,
  isColliding,
  t,
  buttonRefs,
  onButtonClick,
  onButtonDoubleClick,
  onButtonContextMenu,
  onButtonMouseDown,
  renderButtonContent,
  renderResizeHandles,
  selectedDockButtonId,
  resizing,
  liveResizeDims,
  isRunning,
  isLaunching,
  startSegmentWidth,
  segmentWidth,
  segmentHeight,
  startHoverBg,
  startSubtleBg,
  startColor,
  getButtonCustomColor,
  isLaunchHovered,
  onLaunchHover,
}) => {
  const allFreeButtons = useMemo(() => {
    const modButtonIds = (activeModuleButtons || []).map(
      ({ module: mod }) => `mod:${mod.id}` as DockButtonId,
    );
    return [...activeButtons, ...modButtonIds];
  }, [activeButtons, activeModuleButtons]);

  // Un módulo recién activado aún no tiene sitio: va a una segunda fila para no tapar a otro.
  useEffect(() => {
    const unplaced = allFreeButtons.filter((id) => !dockConfig.buttonPositions?.[id]);
    if (unplaced.length === 0) return;
    const row = calculateDefaultButtonPositions(unplaced);
    const placed = Object.fromEntries(unplaced.map((id) => [id, { x: row[id].x, y: 72 }]));
    launcherActions.setDockConfig({
      buttonPositions: { ...dockConfig.buttonPositions, ...placed },
    });
    launcherActions.sanitizePositions();
  }, [allFreeButtons, dockConfig.buttonPositions]);

  return (
    <>
      {allFreeButtons.map((btnId) => {
        const isDraggingThis = draggingTarget === btnId;
        const pos =
          isDraggingThis && tempPos
            ? tempPos
            : dockConfig.buttonPositions?.[btnId] || { x: 50, y: 50 };

        const isLaunch = btnId === 'launch';
        const btnCustom = dockConfig.buttonCustomizations?.[btnId];
        const customBtnColor = getButtonCustomColor(btnId);

        const defaultBtnW = isLaunch ? startSegmentWidth : segmentWidth;
        const defaultBtnH = segmentHeight;
        const isCurrentResizing = resizing?.btnId === btnId;
        const liveDims = isCurrentResizing && liveResizeDims ? liveResizeDims : null;
        const btnW = resolveDimensionString(liveDims?.width, btnCustom?.customWidth, defaultBtnW);
        const btnH = resolveDimensionString(liveDims?.height, btnCustom?.customHeight, defaultBtnH);
        const scale = btnCustom?.scale ?? 1;
        const rotation = btnCustom?.rotation ?? 0;
        const radius =
          btnCustom?.borderRadius !== undefined
            ? `${btnCustom.borderRadius}px`
            : `${dockConfig.borderRadius}px`;
        const effectClass = getEffectClassName(btnCustom?.specialEffect);

        return (
          <FreeButtonElement
            key={btnId}
            pos={pos}
            isDraggingThis={isDraggingThis}
            isColliding={isColliding}
            isEditingHud={isEditingHud}
            scale={scale}
            rotation={rotation}
            btnW={btnW}
            btnH={btnH}
            radius={radius}
            effectClass={effectClass}
            btnCustom={btnCustom}
            isLaunch={isLaunch}
            isRunning={isRunning}
            isLaunching={isLaunching}
            startHoverBg={startHoverBg}
            startSubtleBg={startSubtleBg}
            customBtnColor={customBtnColor}
            startColor={startColor}
            dockConfig={dockConfig}
            t={t}
            buttonRef={(el) => {
              buttonRefs.current[btnId] = el;
            }}
            onClick={(e) => onButtonClick(btnId, e)}
            onDoubleClick={(e) => onButtonDoubleClick?.(btnId, e)}
            onContextMenu={(e) => onButtonContextMenu?.(btnId, e)}
            onMouseDown={(e) => onButtonMouseDown(e, btnId)}
            buttonContent={renderButtonContent(btnId)}
            resizeHandles={renderResizeHandles(btnId)}
            isSelected={selectedDockButtonId === btnId}
            isResizing={isCurrentResizing}
            isLaunchHovered={isLaunchHovered}
            onLaunchHover={onLaunchHover}
          />
        );
      })}
    </>
  );
};

interface GroupedDockLayoutProps {
  dockConfig: LauncherState['dockConfig'];
  dockPos: { x: number; y: number };
  draggingTarget: DraggingTargetId;
  isEditingHud: boolean;
  isHovered: boolean;
  setIsHovered: (h: boolean) => void;
  dockRef: React.RefObject<HTMLDivElement | null>;
  onDockMouseDown: (e: React.MouseEvent) => void;
  selectedDockButtonId: DockButtonId | null;
  t: ReturnType<typeof useT>;
  activeButtons: DockButtonId[];
  activeModuleButtons: Array<{
    module: LauncherModule;
    slot: NonNullable<LauncherModule['slots']['dockButton']>;
  }>;
  buttonRefs: React.RefObject<Record<string, HTMLButtonElement | null>>;
  onButtonClick: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  onButtonDoubleClick?: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  onButtonContextMenu?: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  renderButtonContent: (btnId: DockButtonId) => React.ReactNode;
  renderDockResizeHandles: () => React.ReactNode;
  isResizingDock: boolean;
  isRunning: boolean;
  isLaunching: boolean;
  startSegmentWidth: string;
  segmentWidth: string;
  segmentHeight: string;
  startHoverBg: string;
  startSubtleBg: string;
  startColor: string;
  getButtonCustomColor: (btnId: DockButtonId) => string | null | undefined;
  getButtonTitle: (btnId: DockButtonId) => string | undefined;
  isLaunchHovered?: boolean;
  onLaunchHover?: (h: boolean) => void;
  isColliding?: boolean;
}

/** Accesos rápidos al pasar por la barra. */
const DockQuickAccessBar: React.FC<{ t: ReturnType<typeof useT> }> = ({ t }) => (
  <div className="dock-quick-access">
    <div>
      <button
        type="button"
        className="ui-btn quiet"
        onClick={() => launcherActions.setEditingHud(true)}
      >
        <Move size={18} />
        {t.hoverBar.editGui}
      </button>
      <button
        type="button"
        className="ui-btn quiet"
        onClick={() => launcherActions.openModal('settings')}
      >
        <Settings size={18} />
        {t.hoverBar.settings}
      </button>
    </div>
  </div>
);

interface DockSharedBackgroundLayerProps {
  dockConfig: LauncherState['dockConfig'];
}

const DockSharedBackgroundLayer: React.FC<DockSharedBackgroundLayerProps> = ({ dockConfig }) => {
  if (dockConfig.dockBgType === 'image' && dockConfig.dockBgImage) {
    return (
      <div
        className="dock-shared-bg"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          backgroundImage: `url(${dockConfig.dockBgImage})`,
          backgroundPosition: `${dockConfig.dockBgPosX ?? 50}% ${dockConfig.dockBgPosY ?? 50}%`,
          backgroundSize: `${dockConfig.dockBgScale ?? 100}%`,
          backgroundRepeat: 'no-repeat',
          opacity: dockConfig.dockBgOpacity ?? 1,
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />
    );
  }
  if (dockConfig.dockBgType === 'video' && dockConfig.dockBgVideo) {
    return (
      <LoopVideo
        src={dockConfig.dockBgVideo}
        className="dock-shared-bg"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: `${dockConfig.dockBgPosX ?? 50}% ${dockConfig.dockBgPosY ?? 50}%`,
          transform: `scale(${(dockConfig.dockBgScale ?? 100) / 100})`,
          opacity: (dockConfig.dockBgOpacity ?? 1) * (dockConfig.dockBgVideoOpacity ?? 0.85),
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />
    );
  }
  return null;
};

interface DockStandardButtonsListProps {
  activeButtons: DockButtonId[];
  dockConfig: LauncherState['dockConfig'];
  buttonRefs: React.RefObject<Record<string, HTMLButtonElement | null>>;
  onButtonClick: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  onButtonDoubleClick?: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  onButtonContextMenu?: (btnId: DockButtonId, e?: React.MouseEvent) => void;
  onLaunchHover?: (h: boolean) => void;
  isLaunchHovered?: boolean;
  isRunning: boolean;
  isLaunching: boolean;
  getButtonTitle: (btnId: DockButtonId) => string | undefined;
  startSegmentWidth: string;
  segmentWidth: string;
  segmentHeight: string;
  startHoverBg: string;
  startSubtleBg: string;
  startColor: string;
  getButtonCustomColor: (btnId: DockButtonId) => string | null | undefined;
  isEditingHud: boolean;
  isDraggingDock: boolean;
  selectedDockButtonId: DockButtonId | null;
  renderButtonContent: (btnId: DockButtonId) => React.ReactNode;
}

const hasSharedBackground = (dockConfig: LauncherState['dockConfig']): boolean =>
  Boolean(dockConfig.dockBgType === 'video' ? dockConfig.dockBgVideo : dockConfig.dockBgImage);

/** El fondo de la barra pasa por debajo: quien no lo comparte lo tapa. */
const resolveDockSegmentBg = (
  btnId: DockButtonId,
  dockConfig: LauncherState['dockConfig'],
  isSelected: boolean,
): string => {
  const isCovered =
    hasSharedBackground(dockConfig) && dockConfig.panoramaButtons?.includes(btnId) === false;
  if (isSelected) return 'var(--surface-raised)';
  return isCovered ? 'var(--surface-base)' : 'transparent';
};

const DockStandardButtonsList: React.FC<DockStandardButtonsListProps> = ({
  activeButtons,
  dockConfig,
  buttonRefs,
  onButtonClick,
  onButtonDoubleClick,
  onButtonContextMenu,
  onLaunchHover,
  isLaunchHovered,
  isRunning,
  isLaunching,
  getButtonTitle,
  startSegmentWidth,
  segmentWidth,
  segmentHeight,
  startHoverBg,
  startSubtleBg,
  startColor,
  getButtonCustomColor,
  isEditingHud,
  isDraggingDock,
  selectedDockButtonId,
  renderButtonContent,
}) => {
  return (
    <>
      {activeButtons.map((btnId) => {
        const isLaunch = btnId === 'launch';
        const isSelected = isEditingHud && selectedDockButtonId === btnId;
        const btnCustom = dockConfig.buttonCustomizations?.[btnId];
        const customBtnColor = getButtonCustomColor(btnId);

        const defaultBtnW = isLaunch ? startSegmentWidth : segmentWidth;
        const defaultBtnH = segmentHeight;
        const btnW = defaultBtnW;
        const btnH = defaultBtnH;
        const scale = btnCustom?.scale ?? 1;
        const effectClass = getEffectClassName(btnCustom?.specialEffect);

        return (
          <div
            key={btnId}
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'inline-flex',
            }}
          >
            <button
              ref={(el) => {
                buttonRefs.current[btnId] = el;
              }}
              type="button"
              onClick={(e) => onButtonClick(btnId, e)}
              onDoubleClick={(e) => onButtonDoubleClick?.(btnId, e)}
              onContextMenu={(e) => onButtonContextMenu?.(btnId, e)}
              onMouseEnter={() => {
                if (isLaunch) onLaunchHover?.(true);
              }}
              onMouseLeave={() => {
                if (isLaunch) onLaunchHover?.(false);
              }}
              title={getButtonTitle(btnId)}
              className={`dock-segment ${isLaunch ? 'start-game' : ''} ${
                isSelected ? 'is-selected' : ''
              } ${resolveStatusClass(isRunning, isLaunching)} ${effectClass}`}
              style={{
                width: btnW,
                height: btnH,
                transform: scale !== 1 ? `scale(${scale})` : undefined,
                transformOrigin: 'center center',
                background: resolveButtonBg({
                  btnCustom,
                  isLaunch,
                  isRunning,
                  isLaunching,
                  startHoverBg:
                    isRunning && isLaunchHovered ? 'rgba(var(--danger-rgb), 0.16)' : startHoverBg,
                  startSubtleBg,
                  customBtnColor,
                  fallbackBg: resolveDockSegmentBg(btnId, dockConfig, isSelected),
                }),
                color: (() => {
                  if (btnCustom?.contentColor) return btnCustom.contentColor;
                  if (isLaunch && isRunning && isLaunchHovered) return 'var(--danger)';
                  return isLaunch ? startColor : (customBtnColor ?? 'var(--text-secondary)');
                })(),
                cursor: resolveButtonCursor(isEditingHud, isDraggingDock),
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {btnCustom?.bgType === 'video' && btnCustom.bgVideo && (
                <LoopVideo
                  src={btnCustom.bgVideo}
                  className="dock-button-video-bg"
                  style={{ opacity: btnCustom.bgVideoOpacity ?? 0.85 }}
                />
              )}

              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  width: '100%',
                  height: '100%',
                  pointerEvents: isEditingHud ? 'auto' : 'none',
                }}
              >
                {renderButtonContent(btnId)}
              </div>
            </button>
          </div>
        );
      })}
    </>
  );
};

/** Línea de marea: el progreso de la descarga recorre el borde inferior del dock. */
const DockLaunchStrip: React.FC<{ t: ReturnType<typeof useT> }> = ({ t }) => {
  const progress = useLauncherStore((s: LauncherState) => s.launch.progress);
  const message = useLauncherStore((s: LauncherState) => s.launch.message);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const percent = Math.round(progress);

  return (
    <div className="dock-launch-strip">
      <div
        className="tide-track"
        role="progressbar"
        aria-label={t.ui.preparingMinecraft}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="tide-fill" style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
      <div className="dock-launch-status">
        <span className="dock-launch-message" aria-live="polite">
          {message || t.ui.processingDeps}
        </span>
        <button
          type="button"
          className="ui-icon-btn"
          onClick={() => setIsLogOpen(true)}
          title={t.ui.viewLogs}
          aria-label={t.ui.viewLogs}
        >
          <FileText size={16} />
        </button>
        <span className="dock-launch-percent">{t.ui.percent.replace('{n}', String(percent))}</span>
      </div>
      {isLogOpen &&
        createPortal(
          <Suspense fallback={null}>
            <LogViewerModal isOpen onClose={() => setIsLogOpen(false)} defaultTab="launcher" />
          </Suspense>,
          document.body,
        )}
    </div>
  );
};

const GroupedDockLayout: React.FC<GroupedDockLayoutProps> = ({
  dockConfig,
  dockPos,
  draggingTarget,
  isEditingHud,
  isColliding,
  isHovered,
  setIsHovered,
  dockRef,
  onDockMouseDown,
  selectedDockButtonId,
  t,
  activeButtons,
  activeModuleButtons,
  buttonRefs,
  onButtonClick,
  onButtonDoubleClick,
  onButtonContextMenu,
  renderButtonContent,
  renderDockResizeHandles,
  isResizingDock,
  isRunning,
  isLaunching,
  startSegmentWidth,
  segmentWidth,
  segmentHeight,
  startHoverBg,
  startSubtleBg,
  startColor,
  getButtonCustomColor,
  getButtonTitle,
  isLaunchHovered,
  onLaunchHover,
}) => {
  const isDraggingDock = draggingTarget === 'dock';
  const dockZIndex = resolveButtonZIndex(isDraggingDock, isEditingHud);
  const dockBorder = resolveDockBorder(dockConfig.dockBorderColorMode);
  const dockCursor = resolveDockCursor(isEditingHud, isDraggingDock);
  const moduleButtonIds = activeModuleButtons.map(({ module }): DockButtonId => `mod:${module.id}`);
  const segments = {
    dockConfig,
    buttonRefs,
    onButtonClick,
    onButtonDoubleClick,
    onButtonContextMenu,
    onLaunchHover,
    isLaunchHovered,
    isRunning,
    isLaunching,
    getButtonTitle,
    startSegmentWidth,
    segmentWidth,
    segmentHeight,
    startHoverBg,
    startSubtleBg,
    startColor,
    getButtonCustomColor,
    isEditingHud,
    isDraggingDock,
    selectedDockButtonId,
    renderButtonContent,
  };

  return (
    <section
      aria-label={t.ui.unifiedDockLabel}
      style={{
        position: 'absolute',
        left: `${dockPos.x}%`,
        top: `${dockPos.y}%`,
        transform: 'translate(-50%, -50%)',
        zIndex: dockZIndex,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transition: isDraggingDock
          ? 'none'
          : 'top 0.35s cubic-bezier(0.16, 1, 0.3, 1), left 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease',
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {isDraggingDock && <CoordBadge pos={dockPos} isColliding={Boolean(isColliding)} />}
      {!isEditingHud && isHovered && <DockQuickAccessBar t={t} />}

      <div className={`dock-frame ${isResizingDock ? 'is-resizing' : ''}`}>
        <div
          ref={dockRef}
          role="toolbar"
          aria-label={t.ui.dockButtonBar}
          className={`home-unified-dock ${isLaunching ? 'is-launching' : ''}`}
          onMouseDown={onDockMouseDown}
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: resolveDockBackground(dockConfig.bgOpacity),
            borderRadius: `${dockConfig.borderRadius}px`,
            border: dockBorder,
            cursor: dockCursor,
          }}
        >
          <DockSharedBackgroundLayer dockConfig={dockConfig} />

          <div className="dock-row">
            <DockStandardButtonsList {...segments} activeButtons={activeButtons} />
            {moduleButtonIds.length > 0 && <div className="dock-separator" />}
            <DockStandardButtonsList {...segments} activeButtons={moduleButtonIds} />
          </div>

          {isLaunching && <DockLaunchStrip t={t} />}
        </div>

        {renderDockResizeHandles()}
      </div>
    </section>
  );
};

const clampDockPosition = (
  customCoordinates: { x: number; y: number } | undefined,
  dockEl: HTMLDivElement | null,
  dockConfig: LauncherState['dockConfig'],
  winW: number,
  winH: number,
) => {
  if (!customCoordinates) return;
  let dims = getElementDimensions('dock', dockConfig);
  if (dockEl) {
    const rect = dockEl.getBoundingClientRect();
    dims = { width: rect.width, height: rect.height };
  }
  const clamped = clampCoordinates(customCoordinates, dims, winW, winH);
  if (shouldUpdateClampedPos(customCoordinates, clamped)) {
    launcherActions.setDockConfig({ customCoordinates: clamped });
  }
};

const clampFreeButtonPositions = (
  dockConfig: LauncherState['dockConfig'],
  buttonEls: Record<string, HTMLButtonElement | null>,
  winW: number,
  winH: number,
) => {
  const buttons: DockButtonId[] = ['launch', 'instances', 'accounts', 'settings', 'about'];
  for (const btnId of buttons) {
    const pos = dockConfig.buttonPositions?.[btnId];
    if (!pos) continue;
    let dims = getElementDimensions(`btn:${btnId}`, dockConfig);
    const btnEl = buttonEls[btnId];
    if (btnEl) {
      const rect = btnEl.getBoundingClientRect();
      dims = { width: rect.width, height: rect.height };
    }
    const clamped = clampCoordinates(pos, dims, winW, winH);
    if (shouldUpdateClampedPos(pos, clamped)) {
      launcherActions.setButtonPosition(btnId, clamped);
    }
  }
};

const renderCustomSvgIcon = (sanitized: string, effectiveSize: number, effectiveColor?: string) => (
  <div
    className="dock-icon-wrapper dock-custom-svg"
    data-dock-icon="true"
    style={{
      width: `${effectiveSize}px`,
      height: `${effectiveSize}px`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: effectiveColor,
      background: 'transparent',
      border: 'none',
      padding: 0,
    }}
    dangerouslySetInnerHTML={{ __html: sanitized }}
  />
);

const renderCustomImageIcon = (url: string, effectiveSize: number) => (
  <div
    className="dock-icon-wrapper"
    data-dock-icon="true"
    style={{
      background: 'transparent',
      border: 'none',
      padding: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <img
      src={url}
      alt=""
      style={{
        width: `${effectiveSize}px`,
        height: `${effectiveSize}px`,
        objectFit: 'contain',
      }}
    />
  </div>
);

const renderDefaultIconWrapper = (icon: React.ReactNode, scale: number, btnId?: DockButtonId) => (
  <div
    className="dock-icon-wrapper"
    data-dock-icon="true"
    data-testid={btnId ? `dock-icon-${btnId}` : undefined}
    style={{
      transform: scale !== 1 ? `scale(${scale})` : undefined,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'transparent',
      border: 'none',
      padding: 0,
    }}
  >
    {icon}
  </div>
);

const renderIconWithCustomization = (
  btnId: DockButtonId,
  defaultIcon: React.ReactNode,
  effectiveColor: string | undefined,
  dockConfig: LauncherState['dockConfig'],
  iconSize: number,
) => {
  const btnCustom = dockConfig.buttonCustomizations?.[btnId];
  if (btnCustom?.iconType === 'none') {
    return null;
  }
  const globalScale = dockConfig.iconScale ?? 1;
  const btnScale = btnCustom?.iconScale ?? 1;
  const scale = Math.round(globalScale * btnScale * 100) / 100;
  const effectiveSize = Math.round(iconSize * scale);

  if (btnCustom?.iconType === 'custom_svg' && btnCustom.customSvg) {
    const sanitized = DOMPurify.sanitize(btnCustom.customSvg, {
      USE_PROFILES: { svg: true, svgFilters: true },
    });
    return renderCustomSvgIcon(sanitized, effectiveSize, effectiveColor);
  }
  if (btnCustom?.iconType === 'custom_image' && btnCustom.customIconUrl) {
    return renderCustomImageIcon(btnCustom.customIconUrl, effectiveSize);
  }
  return renderDefaultIconWrapper(defaultIcon, scale, btnId);
};

type StartResize = (
  e: React.MouseEvent,
  targetId: DockButtonId | 'dock',
  direction: ResizeDirection,
) => void;

interface ResizeLabels {
  both: string;
  width: string;
  height: string;
}

/** Los lados van antes que las esquinas para que estas queden encima donde se cruzan. */
const RESIZE_HANDLES: Array<{ direction: ResizeDirection; label: keyof ResizeLabels }> = [
  { direction: 'n', label: 'height' },
  { direction: 's', label: 'height' },
  { direction: 'e', label: 'width' },
  { direction: 'w', label: 'width' },
  { direction: 'nw', label: 'both' },
  { direction: 'ne', label: 'both' },
  { direction: 'sw', label: 'both' },
  { direction: 'se', label: 'both' },
];
const NAMED_HANDLES = new Set<ResizeDirection>(['se', 'e', 's']);
const FRAME_GAP = 8;

/** Marco completo: ocho tiradores, pero solo uno por eje se anuncia a los lectores de pantalla. */
const ResizeFrame: React.FC<{
  targetId: DockButtonId | 'dock';
  borderRadius: number;
  labels: ResizeLabels;
  onStartResize: StartResize;
}> = ({ targetId, borderRadius, labels, onStartResize }) => (
  <div
    className="dock-selection-frame"
    data-testid="dock-selection-frame"
    style={{ '--frame-radius': `${borderRadius + FRAME_GAP}px` } as React.CSSProperties}
  >
    {RESIZE_HANDLES.map(({ direction, label }) => (
      <button
        key={direction}
        type="button"
        className={`dock-resize-handle is-${direction}`}
        aria-label={labels[label]}
        aria-hidden={!NAMED_HANDLES.has(direction)}
        tabIndex={NAMED_HANDLES.has(direction) ? 0 : -1}
        title={labels[label]}
        onMouseDown={(e) => onStartResize(e, targetId, direction)}
      />
    ))}
  </div>
);

/** Solo es una señal: el clic la atraviesa y llega a la barra o al botón, que ya se arrastran. */
const MoveGrip: React.FC = () => (
  <span className="dock-move-grip" aria-hidden="true">
    <Move size={16} />
  </span>
);

export interface DockButtonResizeHandlesProps {
  btnId: DockButtonId;
  isEditingHud: boolean;
  selectedDockButtonId: DockButtonId | null;
  resizing: ResizeState | null;
  liveResizeDims: { width: number; height: number } | null;
  isButtonLabelVisible: (btnId: DockButtonId) => boolean;
  borderRadius?: number;
  onStartResize: StartResize;
}

export const DockButtonResizeHandles: React.FC<DockButtonResizeHandlesProps> = ({
  btnId,
  isEditingHud,
  selectedDockButtonId,
  resizing,
  liveResizeDims,
  isButtonLabelVisible,
  borderRadius = 16,
  onStartResize,
}) => {
  const t = useT();
  if (!isEditingHud || selectedDockButtonId !== btnId) return null;

  const currentDims = resizing?.btnId === btnId ? liveResizeDims : null;
  const losesLabel =
    currentDims &&
    (currentDims.height < 62 || currentDims.width < 70 || !isButtonLabelVisible(btnId));

  return (
    <>
      {currentDims && (
        <output className="hud-badge below">
          {currentDims.width} × {currentDims.height} px
          {losesLabel && <span>{t.ui.noText}</span>}
        </output>
      )}
      <ResizeFrame
        targetId={btnId}
        borderRadius={borderRadius}
        labels={{ both: t.ui.cornerResize, width: t.ui.dragWidth, height: t.ui.dragHeight }}
        onStartResize={onStartResize}
      />
    </>
  );
};

export interface DockBarResizeHandlesProps {
  isEditingHud: boolean;
  resizing: ResizeState | null;
  liveResizeDims: { width: number; height: number } | null;
  borderRadius?: number;
  onStartResize: StartResize;
}

export const DockBarResizeHandles: React.FC<DockBarResizeHandlesProps> = ({
  isEditingHud,
  resizing,
  liveResizeDims,
  borderRadius = 16,
  onStartResize,
}) => {
  const t = useT();
  if (!isEditingHud) return null;

  const currentDims = resizing?.btnId === 'dock' ? liveResizeDims : null;

  return (
    <>
      <MoveGrip />
      {currentDims && (
        <output className="hud-badge below">
          {currentDims.width} × {currentDims.height} px
        </output>
      )}
      <ResizeFrame
        targetId="dock"
        borderRadius={borderRadius}
        labels={{
          both: t.ui.dragBarBoth,
          width: t.ui.dragBarWidth,
          height: t.ui.dragBarHeight,
        }}
        onStartResize={onStartResize}
      />
    </>
  );
};

const getLaunchIcon = (
  isRunning: boolean,
  isLaunchHovered: boolean,
  isLaunching: boolean,
  iconSize: number,
) => {
  if (isRunning) {
    return isLaunchHovered ? <Square size={iconSize} /> : <CheckCircle2 size={iconSize} />;
  }
  return isLaunching ? <X size={iconSize} /> : <Play size={iconSize} />;
};

const getLaunchLabel = (
  isRunning: boolean,
  isLaunchHovered: boolean,
  isLaunching: boolean,
  t: ReturnType<typeof useT>,
) => {
  if (isRunning) {
    return isLaunchHovered ? t.dock.stopGame : t.dock.running;
  }
  return isLaunching ? t.dock.cancelLaunch : t.dock.launch;
};

export interface DockButtonContentProps {
  btnId: DockButtonId;
  dockConfig: LauncherState['dockConfig'];
  startColor: string;
  iconSize: number;
  labelFontSize: string;
  isButtonLabelVisible: (btnId: DockButtonId) => boolean;
  activeModuleButtons: Array<{
    module: LauncherModule;
    slot: NonNullable<LauncherModule['slots']['dockButton']>;
  }>;
  isRunning: boolean;
  isLaunching: boolean;
  launchProgress: number;
  isLaunchHovered: boolean;
  t: ReturnType<typeof useT>;
  customColor?: string | null;
}

const InstancesButtonContent: React.FC<{
  customColor?: string | null;
  isButtonLabelVisible: (btnId: DockButtonId) => boolean;
  dockConfig: LauncherState['dockConfig'];
  iconSize: number;
  labelFontSize: string;
  t: ReturnType<typeof useT>;
}> = ({
  customColor,
  isButtonLabelVisible,
  dockConfig,
  iconSize,
  labelFontSize,
  t,
}) => {
  const shouldShowLabel = isButtonLabelVisible('instances');
  const defaultIcon = <Layers size={iconSize} style={{ color: customColor ?? undefined }} />;
  return (
    <>
      {renderIconWithCustomization(
        'instances',
        defaultIcon,
        customColor ?? undefined,
        dockConfig,
        iconSize,
      )}
      <AnimatedDockLabel
        show={shouldShowLabel}
        fontSize={labelFontSize}
        color={customColor ?? undefined}
      >
        {t.dock.instances}
      </AnimatedDockLabel>
    </>
  );
};

const AboutButtonContent: React.FC<{
  customColor?: string | null;
  isButtonLabelVisible: (btnId: DockButtonId) => boolean;
  dockConfig: LauncherState['dockConfig'];
  iconSize: number;
  labelFontSize: string;
  t: ReturnType<typeof useT>;
}> = ({ customColor, isButtonLabelVisible, dockConfig, iconSize, labelFontSize, t }) => {
  const shouldShowLabel = isButtonLabelVisible('about');
  return (
    <>
      {renderIconWithCustomization(
        'about',
        <Info
          size={iconSize}
          style={{
            color: customColor ?? undefined,
            filter: 'none',
          }}
        />,
        customColor ?? undefined,
        dockConfig,
        iconSize,
      )}
      <AnimatedDockLabel
        show={shouldShowLabel}
        fontSize={labelFontSize}
        color={customColor ?? undefined}
      >
        {t.dock.about}
      </AnimatedDockLabel>
    </>
  );
};

const AccountsButtonContent: React.FC<{
  customColor?: string | null;
  isButtonLabelVisible: (btnId: DockButtonId) => boolean;
  dockConfig: LauncherState['dockConfig'];
  iconSize: number;
  labelFontSize: string;
  t: ReturnType<typeof useT>;
}> = ({
  customColor,
  isButtonLabelVisible,
  dockConfig,
  iconSize,
  labelFontSize,
  t,
}) => {
  const shouldShowLabel = isButtonLabelVisible('accounts');
  return (
    <>
      {renderIconWithCustomization(
        'accounts',
        <User size={iconSize} style={{ color: customColor ?? undefined }} />,
        customColor ?? undefined,
        dockConfig,
        iconSize,
      )}
      <AnimatedDockLabel
        show={shouldShowLabel}
        fontSize={labelFontSize}
        color={customColor ?? undefined}
      >
        {t.dock.accounts}
      </AnimatedDockLabel>
    </>
  );
};

const SettingsButtonContent: React.FC<{
  customColor?: string | null;
  isButtonLabelVisible: (btnId: DockButtonId) => boolean;
  dockConfig: LauncherState['dockConfig'];
  iconSize: number;
  labelFontSize: string;
  t: ReturnType<typeof useT>;
}> = ({ customColor, isButtonLabelVisible, dockConfig, iconSize, labelFontSize, t }) => {
  const shouldShowLabel = isButtonLabelVisible('settings');
  return (
    <>
      {renderIconWithCustomization(
        'settings',
        <Settings
          size={iconSize}
          style={{
            color: customColor ?? undefined,
            filter: 'none',
          }}
        />,
        customColor ?? undefined,
        dockConfig,
        iconSize,
      )}
      <AnimatedDockLabel
        show={shouldShowLabel}
        fontSize={labelFontSize}
        color={customColor ?? undefined}
      >
        {t.dock.settings}
      </AnimatedDockLabel>
    </>
  );
};

const LaunchButtonContent: React.FC<{
  isRunning: boolean;
  isLaunchHovered: boolean;
  isLaunching: boolean;
  launchProgress: number;
  customColor?: string | null;
  startColor: string;
  isButtonLabelVisible: (btnId: DockButtonId) => boolean;
  dockConfig: LauncherState['dockConfig'];
  iconSize: number;
  labelFontSize: string;
  t: ReturnType<typeof useT>;
}> = ({
  isRunning,
  isLaunchHovered,
  isLaunching,
  launchProgress,
  customColor,
  startColor,
  isButtonLabelVisible,
  dockConfig,
  iconSize,
  labelFontSize,
  t,
}) => {
  const isStopping = isRunning && isLaunchHovered;
  const launchIconColor = isStopping ? 'var(--danger)' : (customColor ?? startColor);
  const launchLabelColor = isStopping ? 'var(--danger)' : startColor;
  const shouldShowLabel = isButtonLabelVisible('launch');
  return (
    <>
      {renderIconWithCustomization(
        'launch',
        <div
          style={{
            color: launchIconColor,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'color 0.15s ease',
          }}
        >
          {getLaunchIcon(isRunning, isLaunchHovered, isLaunching, iconSize)}
        </div>,
        launchIconColor,
        dockConfig,
        iconSize,
      )}
      <AnimatedDockLabel
        show={shouldShowLabel}
        fontSize={labelFontSize}
        color={launchLabelColor}
        transition="color 0.15s ease"
      >
        {getLaunchLabel(isRunning, isLaunchHovered, isLaunching, t)}
      </AnimatedDockLabel>

      {isLaunching && dockConfig.layoutMode === 'free_buttons' && (
        <div className="dock-launch-progress">
          <div
            className="dock-launch-fill"
            style={{
              width: `${launchProgress}%`,
            }}
          />
        </div>
      )}
    </>
  );
};

const ModuleButtonContent: React.FC<{
  customColor?: string | null;
  dockConfig: LauncherState['dockConfig'];
  isButtonLabelVisible: (btnId: DockButtonId) => boolean;
  iconSize: number;
  labelFontSize: string;
  btnId: DockButtonId;
  slot: NonNullable<LauncherModule['slots']['dockButton']>;
}> = ({
  customColor,
  dockConfig,
  isButtonLabelVisible,
  iconSize,
  labelFontSize,
  btnId,
  slot,
}) => (
  <>
    {renderIconWithCustomization(btnId, slot.icon, customColor ?? undefined, dockConfig, iconSize)}
    <AnimatedDockLabel
      show={isButtonLabelVisible(btnId)}
      fontSize={labelFontSize}
      color={customColor ?? undefined}
    >
      {slot.label}
    </AnimatedDockLabel>
  </>
);

export const DockButtonContent: React.FC<DockButtonContentProps> = (props) => {
  const { btnId, activeModuleButtons } = props;
  if (btnId === 'instances') return <InstancesButtonContent {...props} />;
  if (btnId === 'about') return <AboutButtonContent {...props} />;
  if (btnId === 'accounts') return <AccountsButtonContent {...props} />;
  if (btnId === 'settings') return <SettingsButtonContent {...props} />;
  if (btnId === 'launch') return <LaunchButtonContent {...props} />;
  if (btnId.startsWith('mod:')) {
    const modId = btnId.slice(4);
    const modItem = activeModuleButtons.find((m) => m.module.id === modId);
    if (modItem) return <ModuleButtonContent {...props} slot={modItem.slot} />;
  }
  return null;
};

const executeDockButtonClick = (
  btnId: DockButtonId,
  isEditingHud: boolean,
  isRunning: boolean,
  isLaunching: boolean,
  activeModuleButtons: Array<{
    module: LauncherModule;
    slot: NonNullable<LauncherModule['slots']['dockButton']>;
  }>,
) => {
  if (isEditingHud) {
    const isInspectorOpen = useLauncherStore.getState().isButtonInspectorOpen;
    launcherActions.setSelectedDockButtonId(btnId, isInspectorOpen);
    return;
  }
  if (btnId === 'instances') launcherActions.openModal('instances');
  else if (btnId === 'about') launcherActions.openModal('about');
  else if (btnId === 'accounts') launcherActions.openModal('accounts');
  else if (btnId === 'settings') launcherActions.openModal('settings');
  else if (btnId === 'launch') {
    if (isRunning) launcherActions.killGameFlow();
    else if (isLaunching) launcherActions.cancelLaunchFlow();
    else launcherActions.startLaunchFlow();
  } else if (btnId.startsWith('mod:')) {
    const modId = btnId.slice(4);
    const modItem = activeModuleButtons.find((m) => m.module.id === modId);
    if (modItem) {
      modItem.slot.onClick(getModuleContext(modItem.module.id));
    }
  }
};

const handleDockButtonDoubleClick = (
  btnId: DockButtonId,
  isEditingHud: boolean,
  setInspectorTab: (tab: 'bg' | 'icon') => void,
  e?: React.MouseEvent,
) => {
  if (isEditingHud) {
    e?.preventDefault();
    const targetEl = e?.target as HTMLElement | null;
    const isIconClick = Boolean(targetEl?.closest?.('[data-dock-icon="true"], .dock-icon-wrapper'));
    setInspectorTab(isIconClick ? 'icon' : 'bg');
    launcherActions.setSelectedDockButtonId(btnId, true);
  }
};

const handleDockButtonContextMenu = (
  btnId: DockButtonId,
  isEditingHud: boolean,
  setInspectorTab: (tab: 'bg' | 'icon') => void,
  e?: React.MouseEvent,
) => {
  e?.preventDefault();
  const targetEl = e?.target as HTMLElement | null;
  const isIconClick = Boolean(targetEl?.closest?.('[data-dock-icon="true"], .dock-icon-wrapper'));
  setInspectorTab(isIconClick ? 'icon' : 'bg');
  if (!isEditingHud) {
    launcherActions.setEditingHud(true);
  }
  launcherActions.setSelectedDockButtonId(btnId, true);
};

const useDockWindowResize = (
  dockConfig: LauncherState['dockConfig'],
  dockRef: React.RefObject<HTMLDivElement | null>,
  buttonRefs: React.RefObject<Record<string, HTMLButtonElement | null>>,
) => {
  useEffect(() => {
    const handleResize = () => {
      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 720;

      if (dockConfig.positionPreset === 'free') {
        clampDockPosition(dockConfig.customCoordinates, dockRef.current, dockConfig, winW, winH);
      }
      if (dockConfig.layoutMode === 'free_buttons') {
        clampFreeButtonPositions(dockConfig, buttonRefs.current, winW, winH);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [dockConfig, dockRef, buttonRefs]);
};

export const HomeDock: React.FC = () => {
  const launch = useLauncherStore((s: LauncherState) => s.launch);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const accentColor = useLauncherStore((s: LauncherState) => s.accentColor);
  const isEditingHud = useLauncherStore((s: LauncherState) => s.isEditingHud);
  const selectedDockButtonId = useLauncherStore((s: LauncherState) => s.selectedDockButtonId);
  const isButtonInspectorOpen = useLauncherStore((s: LauncherState) => s.isButtonInspectorOpen);
  const t = useT();
  const effectiveHudSide = getEffectiveHudSide(dockConfig);

  const modules = useModuleStore((s) => s.modules);
  const enabledModuleIds = useModuleStore((s) => s.enabledModuleIds);

  const activeModuleButtons = useMemo(() => {
    const enabledSet = new Set(enabledModuleIds);
    return modules
      .filter((m) => enabledSet.has(m.id) && Boolean(m.slots.dockButton))
      .map((m) => ({
        module: m,
        slot: m.slots.dockButton!,
      }));
  }, [modules, enabledModuleIds]);

  const visibleButtonsSet = useMemo(
    () => new Set(dockConfig.visibleButtons),
    [dockConfig.visibleButtons],
  );
  const activeButtons = useMemo(
    () => dockConfig.buttonOrder.filter((id) => visibleButtonsSet.has(id)),
    [dockConfig.buttonOrder, visibleButtonsSet],
  );

  const [isHovered, setIsHovered] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('bg');
  const [isLaunchHovered, setIsLaunchHovered] = useState(false);

  const dockRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const isLaunching = launch.status !== 'IDLE' && launch.status !== 'RUNNING';
  const isRunning = launch.status === 'RUNNING';

  const {
    draggingTarget,
    tempPos,
    isColliding,
    justDraggedRef,
    onStartDockDrag,
    onStartButtonDrag,
  } = useDockDrag({
    dockConfig,
    effectiveHudSide,
    isEditingHud,
    dockRef,
    buttonRefs,
  });

  const { resizing, liveResizeDims, handleStartResize } = useDockResize({
    dockConfig,
    activeButtons,
    activeModuleButtonsCount: activeModuleButtons.length,
    justDraggedRef,
    dockRef,
    buttonRefs,
  });

  useDockWindowResize(dockConfig, dockRef, buttonRefs);

  const buttonCount = Math.max(1, activeButtons.length + activeModuleButtons.length);
  const hasLaunch = activeButtons.includes('launch');
  const isDockResizing = resizing?.btnId === 'dock';
  const liveDockDims = isDockResizing && liveResizeDims ? liveResizeDims : null;

  const {
    showLabels,
    segmentWidth,
    segmentHeight,
    startSegmentWidth,
    iconSize,
    labelFontSize,
    effectiveSegmentWidthPx,
    effectiveSegmentHeightPx,
  } = computeDockDimensions({
    dockConfig,
    liveDockDims,
    buttonCount,
    hasLaunch,
  });

  const { startInk, startSubtleBg, startHoverBg } = resolveStartButtonColors(
    dockConfig,
    accentColor,
  );
  const launchInk = resolveLaunchInk(isRunning, isLaunching, startInk);

  const getButtonCustomColor = (btnId: DockButtonId) =>
    resolveOwnButtonColor(btnId, dockConfig, modules);

  const getButtonTitle = (btnId: DockButtonId): string | undefined => {
    if (btnId === 'launch') return isRunning ? t.dock.runningTooltip : undefined;
    const slot = activeModuleButtons.find(({ module }) => `mod:${module.id}` === btnId)?.slot;
    return slot?.tooltip ?? slot?.label;
  };

  const isButtonLabelVisible = (btnId: DockButtonId) =>
    isDockButtonLabelVisible({
      btnId,
      showLabels,
      layoutMode: dockConfig.layoutMode,
      effectiveSegmentHeightPx,
      effectiveSegmentWidthPx,
      btnCustom: dockConfig.buttonCustomizations?.[btnId],
      isResizingThis: resizing?.btnId === btnId,
      liveResizeDims,
      iconScale: dockConfig.iconScale,
      iconSize,
      isCompact: dockConfig.scale === 'compact',
    });

  const renderButtonContent = (btnId: DockButtonId) => (
    <DockButtonContent
      btnId={btnId}
      dockConfig={dockConfig}
      startColor={launchInk}
      iconSize={iconSize}
      labelFontSize={labelFontSize}
      isButtonLabelVisible={isButtonLabelVisible}
      activeModuleButtons={activeModuleButtons}
      isRunning={isRunning}
      isLaunching={isLaunching}
      launchProgress={launch.progress}
      isLaunchHovered={isLaunchHovered}
      t={t}
      customColor={
        dockConfig.buttonCustomizations?.[btnId]?.contentColor ?? getButtonCustomColor(btnId)
      }
    />
  );

  const renderResizeHandles = (btnId: DockButtonId) => (
    <DockButtonResizeHandles
      btnId={btnId}
      isEditingHud={isEditingHud}
      selectedDockButtonId={selectedDockButtonId}
      resizing={resizing}
      liveResizeDims={liveResizeDims}
      isButtonLabelVisible={isButtonLabelVisible}
      borderRadius={
        dockConfig.buttonCustomizations?.[btnId]?.borderRadius ?? dockConfig.borderRadius
      }
      onStartResize={handleStartResize}
    />
  );

  const renderDockResizeHandles = () => (
    <DockBarResizeHandles
      isEditingHud={isEditingHud}
      resizing={resizing}
      liveResizeDims={liveResizeDims}
      borderRadius={dockConfig.borderRadius}
      onStartResize={handleStartResize}
    />
  );

  const handleButtonClick = (btnId: DockButtonId) => {
    if (justDraggedRef.current) {
      justDraggedRef.current = false;
      return;
    }
    executeDockButtonClick(btnId, isEditingHud, isRunning, isLaunching, activeModuleButtons);
  };

  const handleDoubleClick = (btnId: DockButtonId, e?: React.MouseEvent) => {
    handleDockButtonDoubleClick(btnId, isEditingHud, setInspectorTab, e);
  };

  const handleContextMenu = (btnId: DockButtonId, e?: React.MouseEvent) => {
    handleDockButtonContextMenu(btnId, isEditingHud, setInspectorTab, e);
  };

  const inspector = isEditingHud && isButtonInspectorOpen && selectedDockButtonId && (
    <InspectorPopup
      buttonId={selectedDockButtonId}
      initialTab={inspectorTab}
      hudSide={effectiveHudSide}
      surfaceRef={dockRef}
      buttonRefs={buttonRefs}
      onClose={() => launcherActions.setSelectedDockButtonId(null)}
    />
  );

  if (dockConfig.layoutMode === 'free_buttons') {
    return (
      <DockLayoutTransition mode="free_buttons" dockRef={dockRef} buttonRefs={buttonRefs}>
        <FreeButtonsLayout
          activeButtons={activeButtons}
          activeModuleButtons={activeModuleButtons}
          dockConfig={dockConfig}
          draggingTarget={draggingTarget}
          tempPos={tempPos}
          isEditingHud={isEditingHud}
          isColliding={isColliding}
          t={t}
          buttonRefs={buttonRefs}
          onButtonClick={handleButtonClick}
          onButtonDoubleClick={handleDoubleClick}
          onButtonContextMenu={handleContextMenu}
          onButtonMouseDown={onStartButtonDrag}
          renderButtonContent={renderButtonContent}
          renderResizeHandles={renderResizeHandles}
          selectedDockButtonId={selectedDockButtonId}
          resizing={resizing}
          liveResizeDims={liveResizeDims}
          isRunning={isRunning}
          isLaunching={isLaunching}
          startSegmentWidth={startSegmentWidth}
          segmentWidth={segmentWidth}
          segmentHeight={segmentHeight}
          startHoverBg={startHoverBg}
          startSubtleBg={startSubtleBg}
          startColor={launchInk}
          getButtonCustomColor={getButtonCustomColor}
          isLaunchHovered={isLaunchHovered}
          onLaunchHover={setIsLaunchHovered}
        />
        {inspector}
      </DockLayoutTransition>
    );
  }

  let dockPos = tempPos;
  if (draggingTarget !== 'dock' || !dockPos) {
    dockPos = getEffectiveDockPosition(
      dockConfig,
      { isEditing: isEditingHud, side: effectiveHudSide },
      typeof window !== 'undefined' ? window.innerHeight : 720,
    );
  }

  return (
    <DockLayoutTransition mode="dock" dockRef={dockRef} buttonRefs={buttonRefs}>
      <GroupedDockLayout
        dockConfig={dockConfig}
        dockPos={dockPos}
        draggingTarget={draggingTarget}
        isEditingHud={isEditingHud}
        isColliding={isColliding}
        isHovered={isHovered}
        setIsHovered={setIsHovered}
        dockRef={dockRef}
        onDockMouseDown={onStartDockDrag}
        selectedDockButtonId={selectedDockButtonId}
        t={t}
        activeButtons={activeButtons}
        activeModuleButtons={activeModuleButtons}
        buttonRefs={buttonRefs}
        onButtonClick={handleButtonClick}
        onButtonDoubleClick={handleDoubleClick}
        onButtonContextMenu={handleContextMenu}
        renderButtonContent={renderButtonContent}
        renderDockResizeHandles={renderDockResizeHandles}
        isResizingDock={isDockResizing}
        isRunning={isRunning}
        isLaunching={isLaunching}
        startSegmentWidth={startSegmentWidth}
        segmentWidth={segmentWidth}
        segmentHeight={segmentHeight}
        startHoverBg={startHoverBg}
        startSubtleBg={startSubtleBg}
        startColor={launchInk}
        getButtonCustomColor={getButtonCustomColor}
        getButtonTitle={getButtonTitle}
        isLaunchHovered={isLaunchHovered}
        onLaunchHover={setIsLaunchHovered}
      />
      {inspector}
    </DockLayoutTransition>
  );
};
