import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  useLauncherStore,
  type LauncherState,
  launcherActions,
  DEFAULT_FALLBACK_ACCOUNT,
  type UserAccount,
  useT,
} from '../store/launcherStore';
import {
  Globe,
  GripVertical,
  LogOut,
  Pencil,
  Check,
  X,
} from './icons';
import {
  getElementDimensions,
  resolveCollisionAndClamp,
  getActiveObstacles,
  getEffectiveHudSide,
} from '../utils/collisionSystem';
import {
  calculateEffectiveSocialsPosition,
  getWidgetCursor,
  getWidgetPlacement,
  isSamePosition,
} from '../utils/bottomBarUtils';
import { AccountAvatar } from './common/AccountAvatar';
import { CoordBadge } from './common/CoordBadge';

export const DiscordIcon: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <svg style={style} viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
  </svg>
);

export const YoutubeIcon: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <svg style={style} viewBox="0 0 24 24" fill="currentColor">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

const DEFAULT_USER_POS = { x: 8, y: 93 };
const DEFAULT_SOCIALS_POS = { x: 50, y: 93 };
const DEFAULT_SERVER_STATUS_POS = { x: 92, y: 93 };
const DEFAULT_WIDGET_POSITIONS = {
  userPill: DEFAULT_USER_POS,
  socials: DEFAULT_SOCIALS_POS,
  serverStatus: DEFAULT_SERVER_STATUS_POS,
};

type WidgetType = 'userPill' | 'socials' | 'serverStatus';

interface DragController {
  draggingWidget: WidgetType | null;
  tempPositions: { [k in WidgetType]?: { x: number; y: number } };
  isColliding: boolean;
  userPillRef: React.RefObject<HTMLDivElement | null>;
  socialsRef: React.RefObject<HTMLDivElement | null>;
  serverStatusRef: React.RefObject<HTMLDivElement | null>;
  startDrag: (
    widget: WidgetType,
    e: React.MouseEvent,
    ref: React.RefObject<HTMLDivElement | null>,
  ) => void;
}

function useWidgetDrag(
  dockConfig: LauncherState['dockConfig'],
  isEditingHud: boolean,
): DragController {
  const [draggingWidget, setDraggingWidget] = useState<WidgetType | null>(null);
  const [tempPositions, setTempPositions] = useState<{
    [k in WidgetType]?: { x: number; y: number };
  }>({});
  const [isColliding, setIsColliding] = useState(false);

  const userPillRef = useRef<HTMLDivElement | null>(null);
  const socialsRef = useRef<HTMLDivElement | null>(null);
  const serverStatusRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    grabOffsetX: number;
    grabOffsetY: number;
    hasMoved: boolean;
  } | null>(null);

  const getWidgetDims = useCallback(
    (widget: WidgetType) => {
      const currentBoxId = `widget:${widget}`;
      let dims = getElementDimensions(currentBoxId, dockConfig);
      const refMap = { userPill: userPillRef, socials: socialsRef, serverStatus: serverStatusRef };
      const el = refMap[widget].current;
      if (el) {
        dims = {
          width: el.getBoundingClientRect().width,
          height: el.getBoundingClientRect().height,
        };
      }
      return { currentBoxId, dims };
    },
    [dockConfig],
  );

  useEffect(() => {
    if (!draggingWidget) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      const dist = Math.hypot(
        e.clientX - dragStartRef.current.clientX,
        e.clientY - dragStartRef.current.clientY,
      );
      if (!dragStartRef.current.hasMoved && dist < 5) return;
      dragStartRef.current.hasMoved = true;

      const { currentBoxId, dims } = getWidgetDims(draggingWidget);
      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
      const effectiveHudSide = getEffectiveHudSide(dockConfig);
      const obstacles = getActiveObstacles(currentBoxId, dockConfig, winW, winH, undefined, {
        isEditing: isEditingHud,
        side: effectiveHudSide,
      });

      const proposedCenterPxX = e.clientX - dragStartRef.current.grabOffsetX;
      const proposedCenterPxY = e.clientY - dragStartRef.current.grabOffsetY;

      const resolved = resolveCollisionAndClamp(
        proposedCenterPxX,
        proposedCenterPxY,
        dims.width,
        dims.height,
        obstacles,
        { winW, winH },
      );

      setTempPositions((prev) => ({
        ...prev,
        [draggingWidget]: { x: resolved.x, y: resolved.y },
      }));
      setIsColliding(resolved.isColliding);
    };

    const handleMouseUp = (e: MouseEvent) => {
      const dragInfo = dragStartRef.current;
      dragStartRef.current = null;

      if (!dragInfo?.hasMoved) {
        setDraggingWidget(null);
        setTempPositions({});
        setIsColliding(false);
        return;
      }

      const { currentBoxId, dims } = getWidgetDims(draggingWidget);
      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
      const effectiveHudSide = getEffectiveHudSide(dockConfig);
      const obstacles = getActiveObstacles(currentBoxId, dockConfig, winW, winH, undefined, {
        isEditing: isEditingHud,
        side: effectiveHudSide,
      });

      const proposedCenterPxX = e.clientX - dragInfo.grabOffsetX;
      const proposedCenterPxY = e.clientY - dragInfo.grabOffsetY;

      const resolved = resolveCollisionAndClamp(
        proposedCenterPxX,
        proposedCenterPxY,
        dims.width,
        dims.height,
        obstacles,
        { winW, winH },
      );

      launcherActions.setWidgetPosition(draggingWidget, { x: resolved.x, y: resolved.y });
      setDraggingWidget(null);
      setTempPositions({});
      setIsColliding(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingWidget, dockConfig, isEditingHud, getWidgetDims]);

  useEffect(() => {
    const handleResize = () => {
      const widgets: WidgetType[] = ['userPill', 'socials', 'serverStatus'];
      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 720;

      for (const w of widgets) {
        const pos = dockConfig.widgetPositions?.[w];
        if (!pos || isSamePosition(pos, DEFAULT_WIDGET_POSITIONS[w])) continue;
        const { dims } = getWidgetDims(w);
        const halfW = dims.width / 2;
        const halfH = dims.height / 2;

        const minXPct = Math.round(((halfW + 14) / winW) * 100 * 10) / 10;
        const maxXPct = Math.round(((winW - halfW - 14) / winW) * 100 * 10) / 10;
        const minYPct = Math.round(((halfH + 64) / winH) * 100 * 10) / 10;
        const maxYPct = Math.round(((winH - halfH - 14) / winH) * 100 * 10) / 10;

        const clampedX = Math.max(minXPct, Math.min(maxXPct, pos.x));
        const clampedY = Math.max(minYPct, Math.min(maxYPct, pos.y));

        if (Math.abs(clampedX - pos.x) > 0.5 || Math.abs(clampedY - pos.y) > 0.5) {
          launcherActions.setWidgetPosition(w, { x: clampedX, y: clampedY });
        }
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [dockConfig, getWidgetDims]);

  const startDrag = (
    widget: WidgetType,
    e: React.MouseEvent,
    ref: React.RefObject<HTMLDivElement | null>,
  ) => {
    if (!isEditingHud) return;
    e.preventDefault();
    const box = ref.current?.getBoundingClientRect();
    const centerX = box ? box.left + box.width / 2 : e.clientX;
    const centerY = box ? box.top + box.height / 2 : e.clientY;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      grabOffsetX: e.clientX - centerX,
      grabOffsetY: e.clientY - centerY,
      hasMoved: false,
    };
    setDraggingWidget(widget);
  };

  return {
    draggingWidget,
    tempPositions,
    isColliding,
    userPillRef,
    socialsRef,
    serverStatusRef,
    startDrag,
  };
}

export type WidgetDragReturn = ReturnType<typeof useWidgetDrag>;

const getChipEditClass = (
  widget: WidgetType,
  drag: WidgetDragReturn,
  isEditingHud: boolean,
): string => {
  if (!isEditingHud) return '';
  const isBlocked = drag.draggingWidget === widget && drag.isColliding;
  return isBlocked ? 'is-editing is-blocked' : 'is-editing';
};

const WidgetGrip: React.FC<{
  widget: WidgetType;
  label: string;
  drag: WidgetDragReturn;
  widgetRef: React.RefObject<HTMLDivElement | null>;
}> = ({ widget, label, drag, widgetRef }) => (
  <button
    type="button"
    aria-label={label}
    onMouseDown={(e) => {
      e.stopPropagation();
      drag.startDrag(widget, e, widgetRef);
    }}
    className={`widget-grip ${drag.draggingWidget === widget ? 'dragging' : ''}`}
  >
    <GripVertical size={18} />
  </button>
);

export interface BottomBarPlayerWidgetProps {
  drag: WidgetDragReturn;
  isEditingHud: boolean;
  userPos: { x: number; y: number };
  activeAccount: UserAccount;
  t: ReturnType<typeof useT>;
}

export const BottomBarPlayerWidget: React.FC<BottomBarPlayerWidgetProps> = ({
  drag,
  isEditingHud,
  userPos,
  activeAccount,
  t,
}) => (
  <>
    {/* 1. Player Info Chip Widget */}
    <div
      ref={drag.userPillRef}
      role="toolbar"
      tabIndex={0}
      aria-label={t.ui.userWidget}
      onMouseDown={(e) => drag.startDrag('userPill', e, drag.userPillRef)}
      style={{
        position: 'absolute',
        ...getWidgetPlacement(userPos, DEFAULT_USER_POS, 'left'),
        zIndex: isEditingHud ? 950 : 30,
        whiteSpace: 'nowrap',
        flexShrink: 0,
        userSelect: 'none',
        display: 'inline-flex',
        alignItems: 'center',
        cursor: getWidgetCursor(isEditingHud, drag.draggingWidget === 'userPill'),
        transition:
          drag.draggingWidget === 'userPill'
            ? 'none'
            : 'top 0.35s cubic-bezier(0.16, 1, 0.3, 1), left 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease',
      }}
    >
      {drag.draggingWidget === 'userPill' && (
        <CoordBadge pos={userPos} isColliding={drag.isColliding} />
      )}
      <div className={`papyrus-player-pill ${getChipEditClass('userPill', drag, isEditingHud)}`}>
        {isEditingHud && (
          <WidgetGrip
            widget="userPill"
            label={t.ui.dragProfile}
            drag={drag}
            widgetRef={drag.userPillRef}
          />
        )}
        <button
          type="button"
          className="player-account-btn"
          onClick={() => {
            if (!isEditingHud) launcherActions.openModal('accounts');
          }}
          aria-label={t.bottomBar.openAccounts}
          style={{
            cursor: isEditingHud ? 'grab' : 'pointer',
          }}
        >
          <div className="player-avatar-box">
            <AccountAvatar account={activeAccount} resolution={32} iconSize={16} />
          </div>

          <span className="player-name-text">{activeAccount.username}</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            if (isEditingHud) return;
            e.stopPropagation();
            launcherActions.logout();
          }}
          className="player-power-btn"
          title={t.ui.signOutOrLogin}
          aria-label={t.ui.signOutOrLogin}
        >
          <LogOut size={18} />
        </button>
      </div>
    </div>
  </>
);

export interface BottomBarSocialsWidgetProps {
  drag: WidgetDragReturn;
  isEditingHud: boolean;
  effectiveSocPos: { x: number; y: number };
  t: ReturnType<typeof useT>;
}

export const BottomBarSocialsWidget: React.FC<BottomBarSocialsWidgetProps> = ({
  drag,
  isEditingHud,
  effectiveSocPos,
  t,
}) => (
  <>
    {/* 2. Social Media Hub Widget */}
    <div
      ref={drag.socialsRef}
      role="toolbar"
      tabIndex={0}
      aria-label={t.ui.socialWidget}
      onMouseDown={(e) => drag.startDrag('socials', e, drag.socialsRef)}
      style={{
        position: 'absolute',
        ...getWidgetPlacement(effectiveSocPos, DEFAULT_SOCIALS_POS, 'center'),
        zIndex: isEditingHud ? 950 : 30,
        cursor: getWidgetCursor(isEditingHud, drag.draggingWidget === 'socials'),
        transition:
          drag.draggingWidget === 'socials'
            ? 'none'
            : 'top 0.35s cubic-bezier(0.16, 1, 0.3, 1), left 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease',
      }}
    >
      {drag.draggingWidget === 'socials' && (
        <CoordBadge pos={effectiveSocPos} isColliding={drag.isColliding} />
      )}
      <div className={`papyrus-social-dock ${getChipEditClass('socials', drag, isEditingHud)}`}>
        {isEditingHud && (
          <WidgetGrip
            widget="socials"
            label={t.ui.dragSocials}
            drag={drag}
            widgetRef={drag.socialsRef}
          />
        )}
        <a
          href="https://youtube.com"
          target="_blank"
          rel="noreferrer"
          className="papyrus-social-btn"
          title="YouTube"
          onClick={(e) => isEditingHud && e.preventDefault()}
        >
          <YoutubeIcon style={{ width: '18px', height: '18px' }} />
        </a>
        <a
          href="https://discord.gg/TDmwYNnvyT"
          target="_blank"
          rel="noreferrer"
          className="papyrus-social-btn"
          title="Discord"
          onClick={(e) => isEditingHud && e.preventDefault()}
        >
          <DiscordIcon style={{ width: '18px', height: '18px' }} />
        </a>
        <a
          href="https://crystaltidessmp.net"
          target="_blank"
          rel="noreferrer"
          className="papyrus-social-btn"
          title="Website"
          onClick={(e) => isEditingHud && e.preventDefault()}
        >
          <Globe style={{ width: '18px', height: '18px' }} />
        </a>
      </div>
    </div>
  </>
);

export interface ServerLogoIconProps {
  online: boolean;
  icon?: string;
  serverHost: string;
}

export const ServerLogoIcon: React.FC<ServerLogoIconProps> = ({ online, icon, serverHost }) => {
  const t = useT();
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setLoadError(false);
  }, [icon, serverHost, online]);

  if (!online || loadError) {
    return (
      <Globe
        size={18}
        data-testid="server-globe-fallback"
        className={online ? undefined : 'is-error'}
      />
    );
  }

  const effectiveIcon = icon ?? `https://api.mcstatus.io/v2/icon/${encodeURIComponent(serverHost)}`;

  return (
    <img
      src={effectiveIcon}
      alt={t.ui.serverLogo}
      data-testid="server-logo-img"
      width={18}
      height={18}
      onError={() => setLoadError(true)}
      className="server-logo"
    />
  );
};

const resolveServerWidgetZIndex = (isEditingHud: boolean, isHovered: boolean): number => {
  if (isEditingHud) return 950;
  if (isHovered) return 1000;
  return 30;
};

const resolveServerChipTitle = (
  officialServerLabel: string,
  currentHost: string,
  online: boolean,
  ping?: number,
): string => {
  const pingStr = online ? `${ping}ms` : '--';
  return `${officialServerLabel}: ${currentHost} • Ping: ${pingStr}`;
};

const PlayerHead: React.FC<{ name: string }> = ({ name }) => (
  <img
    src={`https://mc-heads.net/avatar/${encodeURIComponent(name)}/28`}
    alt=""
    onError={(e) => {
      e.currentTarget.style.visibility = 'hidden';
    }}
  />
);

interface ServerPlayerListProps {
  visiblePlayers: Array<{ name: string; uuid?: string }>;
  isFew: boolean;
  setHoveredPlayerName: (name: string | null) => void;
  extraCount: number;
  morePlayersLabel: string;
}

const ServerPlayerList: React.FC<ServerPlayerListProps> = ({
  visiblePlayers,
  isFew,
  setHoveredPlayerName,
  extraCount,
  morePlayersLabel,
}) => {
  if (isFew) {
    return (
      <div className="server-players">
        {visiblePlayers.map((p, idx) => (
          <div key={p.uuid ?? `${p.name}-${idx}`} className="server-player" title={p.name}>
            <PlayerHead name={p.name} />
            <span>{p.name}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="server-heads">
        {visiblePlayers.map((p, idx) => (
          <button
            type="button"
            key={p.uuid ?? `${p.name}-${idx}`}
            title={p.name}
            aria-label={p.name}
            onMouseEnter={() => setHoveredPlayerName(p.name)}
            onMouseLeave={() => setHoveredPlayerName(null)}
            onFocus={() => setHoveredPlayerName(p.name)}
            onBlur={() => setHoveredPlayerName(null)}
          >
            <PlayerHead name={p.name} />
          </button>
        ))}
      </div>
      {extraCount > 0 && <p>{morePlayersLabel}</p>}
    </>
  );
};

interface ServerStatusPopoverProps {
  serverStatus: LauncherState['serverStatus'];
  currentHost: string;
  isEditingIp: boolean;
  inputIp: string;
  setInputIp: (val: string) => void;
  setIsEditingIp: (val: boolean) => void;
  handleSaveIp: () => void;
  handleCancelIp: () => void;
  hoveredPlayerName: string | null;
  setHoveredPlayerName: (name: string | null) => void;
  t: ReturnType<typeof useT>;
}

const ServerStatusPopover: React.FC<ServerStatusPopoverProps> = ({
  serverStatus,
  currentHost,
  isEditingIp,
  inputIp,
  setInputIp,
  setIsEditingIp,
  handleSaveIp,
  handleCancelIp,
  hoveredPlayerName,
  setHoveredPlayerName,
  t,
}) => {
  const rawList = serverStatus.playersList ?? [];
  const totalReportedPlayers = Math.max(serverStatus.playersCount ?? 0, rawList.length);
  const hasPlayers = rawList.length > 0;
  const isFew = rawList.length <= 6 && totalReportedPlayers <= 6;
  const MAX_HEADS = 24;
  const visiblePlayers = isFew ? rawList : rawList.slice(0, MAX_HEADS);
  const extraCount = Math.max(0, totalReportedPlayers - visiblePlayers.length);

  return (
    <div data-testid="server-status-popover" className="server-popover">
      <div className="server-popover-head">
        {isEditingIp ? (
          <>
            <input
              type="text"
              className="ui-input"
              value={inputIp}
              onChange={(e) => setInputIp(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveIp();
                if (e.key === 'Escape') handleCancelIp();
              }}
              autoFocus
              aria-label={t.ui.editServerIp}
              placeholder="mc.crystaltidessmp.net"
            />
            <button
              type="button"
              className="ui-icon-btn"
              onClick={handleSaveIp}
              title={t.ui.save}
              aria-label={t.ui.saveNewIp}
            >
              <Check size={18} />
            </button>
            <button
              type="button"
              className="ui-icon-btn"
              onClick={handleCancelIp}
              title={t.ui.cancel}
              aria-label={t.ui.cancelIpChange}
            >
              <X size={18} />
            </button>
          </>
        ) : (
          <>
            <ServerLogoIcon
              online={serverStatus.online}
              icon={serverStatus.icon}
              serverHost={currentHost}
            />
            <strong title={currentHost}>{currentHost}</strong>
            <button
              type="button"
              className="ui-icon-btn"
              onClick={() => setIsEditingIp(true)}
              title={t.bottomBar?.changeServerIp ?? t.ui.changeServerIp}
              aria-label={t.ui.editServerIp}
            >
              <Pencil size={18} />
            </button>
          </>
        )}
      </div>

      <div className="server-popover-stats">
        <span
          data-testid="server-status-dot"
          className="server-dot"
          style={{ backgroundColor: serverStatus.online ? 'var(--success)' : 'var(--danger)' }}
        />
        <span data-testid="server-status-text">
          {serverStatus.online
            ? t.ui.online
            : (t.bottomBar?.offline ?? t.ui.offline)}
        </span>
        {serverStatus.online && (
          <span className="server-popover-numbers">
            {t.ui.pingLabel} {serverStatus.ping} ms
          </span>
        )}
      </div>

      {serverStatus.online && (
        <div className="server-popover-players">
          <div>
            <span>
              {hoveredPlayerName ?? t.bottomBar?.connectedPlayers ?? t.ui.connectedPlayers}
            </span>
            <span className="server-popover-numbers">
              {serverStatus.playersCount} / {serverStatus.maxPlayers}
            </span>
          </div>
          {hasPlayers ? (
            <ServerPlayerList
              visiblePlayers={visiblePlayers}
              isFew={isFew}
              setHoveredPlayerName={setHoveredPlayerName}
              extraCount={extraCount}
              morePlayersLabel={(
                t.bottomBar?.morePlayersOnServer ?? t.ui.moreCountPlayers
              ).replace('{count}', String(extraCount))}
            />
          ) : (
            <p>
              {serverStatus.playersCount === 0
                ? (t.bottomBar?.noPlayersConnected ?? t.ui.noPlayers)
                : `${serverStatus.playersCount} ${t.bottomBar?.playersListHidden}`}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export interface BottomBarServerWidgetProps {
  drag: WidgetDragReturn;
  isEditingHud: boolean;
  statPos: { x: number; y: number };
  serverStatus: LauncherState['serverStatus'];
  t: ReturnType<typeof useT>;
}

export const BottomBarServerWidget: React.FC<BottomBarServerWidgetProps> = ({
  drag,
  isEditingHud,
  statPos,
  serverStatus,
  t,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isEditingIp, setIsEditingIp] = useState(false);
  const [inputIp, setInputIp] = useState(serverStatus.serverHost ?? 'mc.crystaltidessmp.net');
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [hoveredPlayerName, setHoveredPlayerName] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditingIp) {
      setInputIp(serverStatus.serverHost ?? 'mc.crystaltidessmp.net');
    }
  }, [serverStatus.serverHost, isEditingIp]);

  const handleMouseEnter = () => {
    if (isEditingHud) return;
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    if (isEditingIp) return;
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
      setHoveredPlayerName(null);
    }, 280);
  };

  const handleSaveIp = () => {
    const trimmed = inputIp.trim();
    if (trimmed) {
      launcherActions.setServerHost(trimmed);
    }
    setIsEditingIp(false);
  };

  const handleCancelIp = () => {
    setInputIp(serverStatus.serverHost ?? 'mc.crystaltidessmp.net');
    setIsEditingIp(false);
  };

  const currentHost = serverStatus.serverHost ?? 'mc.crystaltidessmp.net';

  return (
    <div
      ref={drag.serverStatusRef}
      role="toolbar"
      tabIndex={0}
      aria-label={t.ui.serverWidget}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest('[data-testid="server-status-popover"]')) {
          return;
        }
        drag.startDrag('serverStatus', e, drag.serverStatusRef);
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        position: 'absolute',
        ...getWidgetPlacement(statPos, DEFAULT_SERVER_STATUS_POS, 'right'),
        zIndex: resolveServerWidgetZIndex(isEditingHud, isHovered),
        whiteSpace: 'nowrap',
        flexShrink: 0,
        userSelect: 'none',
        cursor: getWidgetCursor(isEditingHud, drag.draggingWidget === 'serverStatus'),
        transition:
          drag.draggingWidget === 'serverStatus'
            ? 'none'
            : 'top 0.35s cubic-bezier(0.16, 1, 0.3, 1), left 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease',
      }}
    >
      {drag.draggingWidget === 'serverStatus' && (
        <CoordBadge pos={statPos} isColliding={drag.isColliding} />
      )}
      <div
        className={`papyrus-server-chip ${getChipEditClass('serverStatus', drag, isEditingHud)}`}
        title={resolveServerChipTitle(
          t.bottomBar?.officialServer ?? t.ui.server,
          currentHost,
          serverStatus.online,
          serverStatus.ping,
        )}
      >
        {isEditingHud && (
          <WidgetGrip
            widget="serverStatus"
            label={t.ui.dragServer}
            drag={drag}
            widgetRef={drag.serverStatusRef}
          />
        )}
        <span
          className="server-dot"
          style={{ backgroundColor: serverStatus.online ? 'var(--success)' : 'var(--danger)' }}
        />
        <span style={{ color: 'var(--text-primary)' }}>
          {serverStatus.online ? t.ui.online : (t.bottomBar?.offline ?? t.ui.offline)}
        </span>
        {serverStatus.online && <span>{serverStatus.ping} ms</span>}
      </div>

      {/* Hover Popover with connected players & custom IP */}
      {!isEditingHud && isHovered && (
        <ServerStatusPopover
          serverStatus={serverStatus}
          currentHost={currentHost}
          isEditingIp={isEditingIp}
          inputIp={inputIp}
          setInputIp={setInputIp}
          setIsEditingIp={setIsEditingIp}
          handleSaveIp={handleSaveIp}
          handleCancelIp={handleCancelIp}
          hoveredPlayerName={hoveredPlayerName}
          setHoveredPlayerName={setHoveredPlayerName}
          t={t}
        />
      )}
    </div>
  );
};

export const BottomBar: React.FC = () => {
  const accounts = useLauncherStore((s: LauncherState) => s.accounts);
  const activeAccountId = useLauncherStore((s: LauncherState) => s.activeAccountId);
  const serverStatus = useLauncherStore((s: LauncherState) => s.serverStatus);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const isEditingHud = useLauncherStore((s: LauncherState) => s.isEditingHud);
  const t = useT();

  const activeAccount =
    accounts.find((a: UserAccount) => a.id === activeAccountId) ?? DEFAULT_FALLBACK_ACCOUNT;

  const drag = useWidgetDrag(dockConfig, isEditingHud);

  const userPos =
    drag.tempPositions.userPill ?? dockConfig.widgetPositions?.userPill ?? DEFAULT_USER_POS;
  const rawSocPos =
    drag.tempPositions.socials ?? dockConfig.widgetPositions?.socials ?? DEFAULT_SOCIALS_POS;
  const statPos =
    drag.tempPositions.serverStatus ??
    dockConfig.widgetPositions?.serverStatus ??
    DEFAULT_SERVER_STATUS_POS;

  const effectiveSocPos =
    drag.draggingWidget === 'socials'
      ? rawSocPos
      : calculateEffectiveSocialsPosition(rawSocPos, dockConfig);

  return (
    <>
      <BottomBarPlayerWidget
        drag={drag}
        isEditingHud={isEditingHud}
        userPos={userPos}
        activeAccount={activeAccount}
        t={t}
      />
      <BottomBarSocialsWidget
        drag={drag}
        isEditingHud={isEditingHud}
        effectiveSocPos={effectiveSocPos}
        t={t}
      />
      <BottomBarServerWidget
        drag={drag}
        isEditingHud={isEditingHud}
        statPos={statPos}
        serverStatus={serverStatus}
        t={t}
      />
    </>
  );
};
