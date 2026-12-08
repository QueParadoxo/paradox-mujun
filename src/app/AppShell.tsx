import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ChannelSidebar } from '../features/channels/ChannelSidebar';
import { DmSidebar } from '../features/dms/DmSidebar';
import { FriendsView } from '../features/friends/FriendsView';
import { ChatArea } from '../features/messages/ChatArea';
import { UserPanel } from '../features/profile/UserPanel';
import { MemberList } from '../features/servers/MemberList';
import { ServerRail } from '../features/servers/ServerRail';
import { SettingsOverlay, type SettingsSection } from '../features/settings/SettingsOverlay';
import { NARROW_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import {
  directConversations,
  firstTextChannelId,
  friends,
  getServer,
  getUser,
} from '../mocks/data';
import './AppShell.css';

const MEMBERS_PANEL_ID = 'members-panel';
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled])';

/**
 * Casca de 4 colunas: servidores | canais/DMs | chat | membros.
 * Abaixo de 1024px, as colunas 1+2 e a 4 viram gavetas.
 */
export function AppShell() {
  const { serverId, channelId, dmId } = useParams();
  const navigate = useNavigate();
  const isNarrow = useMediaQuery(NARROW_QUERY);
  const [navOpen, setNavOpen] = useState(false);
  const [membersDesktop, setMembersDesktop] = useState(true);
  const [membersMobile, setMembersMobile] = useState(false);
  const [settings, setSettings] = useState<SettingsSection | null>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  const server = serverId ? getServer(serverId) : undefined;
  const navVisible = isNarrow && navOpen;
  const membersVisible = server ? (isNarrow ? membersMobile : membersDesktop) : false;
  const drawerOpen = navVisible || (isNarrow && membersVisible);

  const closeDrawers = useCallback(() => {
    setNavOpen(false);
    setMembersMobile(false);
  }, []);

  // Esc fecha as gavetas (Configurações tratam o próprio Esc).
  useEffect(() => {
    if (!drawerOpen || settings) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      closeDrawers();
      document.querySelector<HTMLElement>('.chat-nav-btn')?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, settings, closeDrawers]);

  // Ao abrir uma gaveta, leva o foco para dentro dela.
  useEffect(() => {
    if (navVisible) leftRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [navVisible]);
  useEffect(() => {
    if (isNarrow && membersMobile) rightRef.current?.focus();
  }, [isNarrow, membersMobile]);

  if (serverId && !server) return <Navigate to="/channels/@me" replace />;

  let textChannel;
  if (server) {
    textChannel = server.categories
      .flatMap((c) => c.channels)
      .find((c) => c.id === channelId && c.type === 'text');
    if (!textChannel) {
      const first = firstTextChannelId(server);
      return <Navigate to={first ? `/channels/${server.id}/${first}` : '/channels/@me'} replace />;
    }
  }

  const conversation = dmId ? directConversations.find((d) => d.id === dmId) : undefined;
  if (dmId && !conversation) return <Navigate to="/channels/@me" replace />;

  const homeUnread =
    directConversations.reduce((n, d) => n + (d.unread ?? 0), 0) +
    friends.filter((f) => f.state === 'incoming').length;
  const onNavigate = isNarrow ? closeDrawers : undefined;
  const openNav = isNarrow ? () => setNavOpen(true) : undefined;
  const userPanel = <UserPanel onOpenSettings={(section) => setSettings(section)} />;

  const roleOf = (userId: string) => {
    if (!server) return undefined;
    const member = server.members.find((m) => m.userId === userId);
    return server.roles.find((r) => r.id === member?.roleId);
  };

  let center;
  if (server && textChannel?.type === 'text') {
    center = (
      <ChatArea
        key={`${server.id}/${textChannel.id}`}
        conversationKey={`${server.id}/${textChannel.id}`}
        kind="channel"
        title={textChannel.name}
        topic={textChannel.topic}
        roleOf={roleOf}
        onOpenNav={openNav}
        members={{
          open: membersVisible,
          controls: MEMBERS_PANEL_ID,
          onToggle: () => (isNarrow ? setMembersMobile((v) => !v) : setMembersDesktop((v) => !v)),
        }}
      />
    );
  } else if (conversation) {
    const user = getUser(conversation.userId);
    center = (
      <ChatArea
        key={conversation.id}
        conversationKey={`dm/${conversation.id}`}
        kind="dm"
        title={user.displayName}
        topic={user.customStatus}
        onOpenNav={openNav}
      />
    );
  } else {
    center = <FriendsView onOpenNav={openNav} />;
  }

  return (
    <div className="app-shell">
      <div
        ref={leftRef}
        className={navVisible ? 'left-nav is-open' : 'left-nav'}
        inert={isNarrow && !navOpen}
      >
        <ServerRail
          activeServerId={server?.id ?? null}
          homeUnread={homeUnread}
          onNavigate={onNavigate}
        />
        {server && textChannel ? (
          <ChannelSidebar
            server={server}
            activeChannelId={textChannel.id}
            onNavigate={onNavigate}
            footer={userPanel}
          />
        ) : (
          <DmSidebar
            activeConversationId={conversation?.id ?? null}
            onNavigate={onNavigate}
            footer={userPanel}
          />
        )}
      </div>

      {center}

      {server && (isNarrow || membersDesktop) && (
        <div
          ref={rightRef}
          tabIndex={-1}
          className={membersVisible ? 'right-drawer is-open' : 'right-drawer'}
          inert={isNarrow && !membersMobile}
        >
          <MemberList server={server} id={MEMBERS_PANEL_ID} />
        </div>
      )}

      {drawerOpen && <div className="drawer-backdrop" aria-hidden="true" onClick={closeDrawers} />}

      {settings && (
        <SettingsOverlay
          initialSection={settings}
          onClose={() => setSettings(null)}
          onLogout={() => {
            setSettings(null);
            navigate('/login');
          }}
        />
      )}
    </div>
  );
}

/** `#/channels/:serverId` → primeiro canal de texto. */
export function ServerRedirect() {
  const { serverId } = useParams();
  const server = getServer(serverId);
  const first = server ? firstTextChannelId(server) : undefined;
  return (
    <Navigate to={server && first ? `/channels/${server.id}/${first}` : '/channels/@me'} replace />
  );
}
