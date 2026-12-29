import React from 'react';
import { Globe, ShoppingBag, BookOpen, MessageSquare } from '../../components/icons';
import { LinkRow } from '../../components/common/LinkRow';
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
      icon: <MessageSquare size={18} />,
    },
    {
      title: t.ui.officialStore,
      desc: t.ui.storeDesc,
      url: 'https://store.crystaltides.net',
      icon: <ShoppingBag size={18} />,
    },
    {
      title: t.ui.wikiRules,
      desc: t.ui.wikiDesc,
      url: 'https://crystaltidessmp.net/wiki',
      icon: <BookOpen size={18} />,
    },
  ];

  return (
    <>
      <div className="ui-row">
        <span
          className="status-dot"
          style={{ background: serverStatus.online ? 'var(--success)' : 'var(--danger)' }}
        />
        <div className="ui-row-text">
          <h3>{serverStatus.serverHost}</h3>
          <p>
            {serverStatus.online
              ? t.ui.playersAndPing
                  .replace('{count}', String(serverStatus.playersCount))
                  .replace('{ping}', String(serverStatus.ping))
              : t.ui.serverOffline}
          </p>
        </div>
        <button
          type="button"
          className="ui-btn primary"
          onClick={() => {
            onClose();
            launchGame();
          }}
        >
          {t.ui.playNow}
        </button>
      </div>

      <ul className="ui-row-list">
        {links.map((link) => (
          <li key={link.url}>
            <LinkRow href={link.url} title={link.title} description={link.desc} icon={link.icon} />
          </li>
        ))}
      </ul>
    </>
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
