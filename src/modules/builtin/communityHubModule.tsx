import React from 'react';
import { Globe, ShoppingBag, BookOpen, MessageSquare, ExternalLink, Play } from '../../components/icons';
import type { LauncherModule, LauncherModuleContext } from '../types';
import { useT } from '../../store/launcherStore';
import { uiText } from '../../i18n/uiText';

const CommunityHubModalContent: React.FC<{ ctx: LauncherModuleContext; onClose: () => void }> = ({
  ctx,
  onClose,
}) => {
  const t = useT();
  const { serverStatus, launchGame } = ctx;

  const links = [
    {
      title: t.ui.communityDiscord,
      desc: t.ui.communityDiscordDesc,
      url: 'https://discord.gg/TDmwYNnvyT',
      icon: <MessageSquare size={16} color="var(--accent-text)" />,
    },
    {
      title: t.ui.officialStore,
      desc: t.ui.storeDesc,
      url: 'https://store.crystaltides.net',
      icon: <ShoppingBag size={16} color="#f59e0b" />,
    },
    {
      title: t.ui.wikiRules,
      desc: t.ui.wikiDesc,
      url: 'https://wiki.crystaltides.net',
      icon: <BookOpen size={16} color="var(--success)" />,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Live Server Banner */}
      <div
        style={{
          background: 'rgba(0, 229, 255, 0.12)',
          borderRadius: '12px',
          padding: '14px',
          border: '1px solid rgba(0, 229, 255, 0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: serverStatus.online ? 'var(--success)' : 'var(--danger)',
              boxShadow: 'none',
            }}
          />
          <div>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc', display: 'block' }}>
              play.crystaltides.net
            </span>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>
              {serverStatus.online
                ? uiText().playersAndPing.replace('{count}', String(serverStatus.playersCount)).replace('{ping}', String(serverStatus.ping))
                : t.ui.serverOffline}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            launchGame();
          }}
          className="dock-preset-pill active"
          style={{
            padding: '6px 14px',
            background: 'var(--success)',
            borderColor: 'var(--success)',
            color: '#ffffff',
            fontWeight: 600,
          }}
        >
          <Play size={12} fill="#ffffff" />
          <span>{t.ui.playNow}</span>
        </button>
      </div>

      {/* Community Links List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {links.map((link) => (
          <a
            key={link.title}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              background: 'rgba(255, 255, 255, 0.03)',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              textDecoration: 'none',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {link.icon}
              <div>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#f8fafc',
                    display: 'block',
                  }}
                >
                  {link.title}
                </span>
                <span style={{ fontSize: '10.5px', color: 'rgba(248, 250, 252, 0.5)' }}>
                  {link.desc}
                </span>
              </div>
            </div>
            <ExternalLink size={14} color="rgba(248, 250, 252, 0.4)" />
          </a>
        ))}
      </div>
    </div>
  );
};

export const CommunityHubModule: LauncherModule = {
  id: 'ct.community-hub',
  get name() {
      return uiText().communityHubLinks;
    },
  version: '1.0.0',
  get description() {
      return uiText().communityHubDesc;
    },
  author: 'CrystalTides Core',
  category: 'social',
  slots: {
    dockButton: {
      id: 'community-hub-btn',
      icon: <Globe size={24} />,
      get label() {
      return uiText().community;
    },
      get tooltip() {
      return uiText().communityHubName;
    },
      onClick: (ctx) => {
        ctx.openModuleModal('ct.community-hub');
      },
    },
    modal: {
      id: 'community-hub-modal',
      get title() {
      return uiText().communityHubName;
    },
      width: '440px',
      component: CommunityHubModalContent,
    },
  },
};
