import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useUserId } from '../features/auth/useAuth';
import { useChannelPermissions } from '../features/channels/useChannelPermissions';
import { ChannelSidebar } from '../features/channels/ChannelSidebar';
import { DmSidebar } from '../features/dms/DmSidebar';
import { useSocialData, useSocialPresence } from '../features/friends/useSocialData';
import { splitFriends } from '../features/friends/socialModel';
import { openDm } from '../features/friends/socialApi';
import { socialKeys } from '../features/friends/useSocialData';
import { ProfileCard } from '../features/profile/ProfileCard';
import { ProfileMemberControls } from '../features/servers/ServerSettings';
import { FriendsView } from '../features/friends/FriendsView';
import { useTimedOut } from '../features/servers/useTimedOut';
import { ChannelChat } from '../features/messages/ChannelChat';
import { useServerPresence } from '../features/servers/useServerPresence';
import { UserPanel } from '../features/profile/UserPanel';
import { ServerCenterState } from '../features/servers/HomeWelcome';
import { MemberList } from '../features/servers/MemberList';
import { ServerRail } from '../features/servers/ServerRail';
import { AddServerModal } from '../features/servers/ServerModals';
import { firstTextChannel, memberDisplayRole } from '../features/servers/serverModel';
import {
  useMyServers,
  useServerMembers,
  useServerPermissions,
  useServerRealtime,
  useServerStructure,
} from '../features/servers/useServers';
import type { SettingsSection } from '../features/settings/settingsSections';
import { messageOf } from '../lib/errors';
import { NARROW_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import { CURRENT_USER_ID } from '../mocks/data';
import './AppShell.css';

const SettingsOverlay = lazy(() => import('../features/settings/SettingsOverlay'));

const MEMBERS_PANEL_ID = 'members-panel';
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled])';

/**
 * Casca de 4 colunas: servidores | canais/DMs | chat | membros.
 * Abaixo de 1024px, as colunas 1+2 e a 4 viram gavetas.
 */
export default function AppShell() {
  const { serverId, channelId, dmId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { signOut } = useAuth();
  const userId = useUserId();
  const isNarrow = useMediaQuery(NARROW_QUERY);
  const [navOpen, setNavOpen] = useState(false);
  const [membersDesktop, setMembersDesktop] = useState(true);
  const [membersMobile, setMembersMobile] = useState(false);
  const [settings, setSettings] = useState<SettingsSection | null>(null);
  const [addServer, setAddServer] = useState<'create' | 'join' | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileError, setProfileError] = useState('');
  const previousServer = useRef<{ id: string; name: string; userId: string } | null>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  const social = useSocialData();
  const friends = social.friends.data ?? [];
  const conversations = social.dms.data ?? [];
  const presence = useSocialPresence([
    ...friends.map((f) => f.user.id),
    ...conversations.map((d) => d.user.id),
  ]);
  const tabs = splitFriends(friends, userId ?? '', presence);
  const servers = useMyServers();
  const server = serverId ? servers.data?.find((s) => s.id === serverId) : undefined;
  useServerRealtime(server?.id);
  const structure = useServerStructure(server?.id);
  const members = useServerMembers(server?.id, server?.ownerId);
  const permissions = useServerPermissions(server?.id);
  const channelPermissions = useChannelPermissions(server ? channelId : undefined);
  const online = useServerPresence(server?.id, userId);
  const timedOut = useTimedOut(
    members.data?.members.find((m) => m.user.id === userId)?.timedOutUntil,
  );

  useEffect(() => {
    if (server && userId) previousServer.current = { id: server.id, name: server.name, userId };
    else if (
      serverId &&
      servers.isSuccess &&
      !server &&
      previousServer.current?.id === serverId &&
      previousServer.current.userId === userId
    ) {
      const removedNotice = `Você foi removido de ${previousServer.current.name}`;
      previousServer.current = null;
      void navigate('/channels/@me', { replace: true, state: { removedNotice } });
    } else if (serverId && servers.isSuccess && !server)
      void navigate('/channels/@me', { replace: true });
  }, [server, serverId, servers.isSuccess, userId, navigate]);

  const serverPending = Boolean(serverId) && servers.isPending;
  const navVisible = isNarrow && navOpen;
  const membersVisible = server ? (isNarrow ? membersMobile : membersDesktop) : false;
  const drawerOpen = navVisible || (isNarrow && membersVisible);

  const closeDrawers = useCallback(() => {
    setNavOpen(false);
    setMembersMobile(false);
  }, []);

  // Esc fecha as gavetas (Configurações e modais tratam o próprio Esc).
  useEffect(() => {
    if (!drawerOpen || settings) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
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

  // Servidor que não existe (ou do qual o usuário saiu): volta para o Início.
  if (serverId && servers.isSuccess && !server)
    return <ServerCenterState title="Servidor" message="Atualizando acesso…" />;

  const textChannel =
    server && structure.data
      ? structure.data.channels.find((c) => c.id === channelId && c.type === 'text')
      : undefined;
  if (server && structure.data && !textChannel) {
    const first =
      structure.data.channels.find((c) => c.type === 'text' && c.name === 'geral') ??
      firstTextChannel(structure.data);
    const state = channelId ? { channelNotice: 'Você não tem mais acesso a este canal.' } : null;
    if (first) return <Navigate to={`/channels/${server.id}/${first.id}`} replace state={state} />;
    if (channelId) return <Navigate to={`/channels/${server.id}`} replace state={state} />;
  }

  const conversation = dmId ? conversations.find((d) => d.id === dmId) : undefined;
  const homeUnread = tabs.badge;
  const onNavigate = isNarrow ? closeDrawers : undefined;
  const openNav = isNarrow ? () => setNavOpen(true) : undefined;
  const userPanel = <UserPanel onOpenSettings={(section) => setSettings(section)} />;
  const isOwner = Boolean(server && userId && server.ownerId === userId);

  // Mensagens ainda são locais (Lote 1B-2): o "eu" dos mocks é o usuário logado.
  const roleOf = (authorId: string) => {
    const id = authorId === CURRENT_USER_ID ? userId : authorId;
    return memberDisplayRole(members.data?.members.find((m) => m.user.id === id));
  };

  let center;
  if (server && textChannel) {
    center = (
      <ChannelChat
        key={`${userId}/${server.id}/${textChannel.id}`}
        channelId={textChannel.id}
        canSend={
          channelPermissions.isSuccess &&
          Boolean(members.data) &&
          channelPermissions.data.canSend &&
          !timedOut
        }
        canManage={channelPermissions.isSuccess && channelPermissions.data.canManage}
        canAttach={channelPermissions.isSuccess && channelPermissions.data.canAttach && !timedOut}
        canReact={channelPermissions.isSuccess && channelPermissions.data.canReact && !timedOut}
        canPin={channelPermissions.isSuccess && channelPermissions.data.canPin}
        canMentionEveryone={
          channelPermissions.isSuccess && channelPermissions.data.canMentionEveryone
        }
        blockReason={
          channelPermissions.isError
            ? 'Não foi possível verificar as permissões deste canal. Tente novamente.'
            : !channelPermissions.isSuccess || !members.data
              ? 'Verificando permiss\u00f5es...'
              : timedOut
                ? 'Voc\u00ea est\u00e1 em castigo e n\u00e3o pode enviar mensagens.'
                : !channelPermissions.data.canSend
                  ? 'Voc\u00ea n\u00e3o tem permiss\u00e3o para enviar mensagens.'
                  : undefined
        }
        title={textChannel.name}
        topic={textChannel.topic || undefined}
        roleOf={roleOf}
        onAuthorContext={(id) => {
          setProfileId(id);
          setProfileError('');
        }}
        roles={members.data?.roles}
        users={members.data?.members.map((m) => m.user)}
        viewerRoleIds={members.data?.members
          .find((m) => m.user.id === userId)
          ?.roles.map((r) => r.id)}
        onOpenNav={openNav}
        members={{
          open: membersVisible,
          controls: MEMBERS_PANEL_ID,
          onToggle: () => (isNarrow ? setMembersMobile((v) => !v) : setMembersDesktop((v) => !v)),
        }}
      />
    );
  } else if (server || serverPending) {
    const message = structure.isError
      ? messageOf(structure.error)
      : structure.data
        ? 'Este servidor ainda não tem canais de texto.' +
          (permissions.can('MANAGE_CHANNELS') ? ' Crie um pelo menu do servidor.' : '')
        : 'Carregando canais…';
    center = (
      <ServerCenterState title={server?.name ?? 'Servidor'} message={message} onOpenNav={openNav} />
    );
  } else if (conversation) {
    const blocked = friends.some(
      (f) => f.user.id === conversation.user.id && f.relation.status === 'blocked',
    );
    center = (
      <ChannelChat
        key={`dm/${userId}/${conversation.id}`}
        kind="dm"
        channelId={conversation.id}
        title={conversation.user.displayName}
        users={[conversation.user]}
        canSend={!blocked && social.friends.isSuccess}
        canManage={false}
        canAttach={!blocked && social.friends.isSuccess}
        canReact={!blocked && social.friends.isSuccess}
        canPin={!blocked && social.friends.isSuccess}
        blockReason={
          blocked
            ? 'Voc\u00ea n\u00e3o pode enviar mensagens para este usu\u00e1rio'
            : !social.friends.isSuccess
              ? 'Verificando permiss\u00f5es...'
              : undefined
        }
        onOpenNav={openNav}
      />
    );
  } else if (dmId && social.dms.isPending) {
    center = (
      <ServerCenterState
        title="Mensagens diretas"
        message="Carregando conversa..."
        onOpenNav={openNav}
      />
    );
  } else if (dmId && social.dms.isError) {
    center = (
      <ServerCenterState
        title="Mensagens diretas"
        message={messageOf(social.dms.error)}
        onOpenNav={openNav}
      />
    );
  } else if (dmId) {
    return <Navigate to="/channels/@me" replace />;
  } else {
    center = (
      <FriendsView
        onOpenNav={openNav}
        entries={friends}
        presence={presence}
        loading={social.friends.isPending}
        error={social.friends.isError ? messageOf(social.friends.error) : null}
      />
    );
  }

  let sidebar;
  if (server) {
    sidebar = (
      <ChannelSidebar
        server={server}
        structure={structure.data}
        structureError={structure.isError ? messageOf(structure.error) : null}
        activeChannelId={textChannel?.id ?? null}
        isOwner={isOwner}
        can={permissions.can}
        onNavigate={onNavigate}
        footer={userPanel}
      />
    );
  } else if (serverPending) {
    sidebar = (
      <aside className="sidebar" aria-label="Canais" aria-busy="true">
        <div className="sidebar-header" />
        <div className="channel-list">
          <p className="sidebar-note">Carregando servidor…</p>
        </div>
        {userPanel}
      </aside>
    );
  } else {
    sidebar = (
      <DmSidebar
        activeConversationId={conversation?.id ?? null}
        conversations={conversations}
        friends={friends}
        presence={presence}
        pending={tabs.badge}
        onNavigate={onNavigate}
        footer={userPanel}
      />
    );
  }

  return (
    <div className="app-shell">
      <div
        ref={leftRef}
        className={navVisible ? 'left-nav is-open' : 'left-nav'}
        inert={isNarrow && !navOpen}
      >
        <ServerRail
          activeServerId={serverId ?? null}
          servers={servers.data}
          homeUnread={homeUnread}
          onNavigate={onNavigate}
          onAddServer={() => setAddServer('create')}
        />
        {sidebar}
      </div>

      {center}

      {typeof location.state?.removedNotice === 'string' && (
        <div className="settings-alert" role="alert">
          {location.state.removedNotice}{' '}
          <button
            type="button"
            onClick={() => void navigate(location.pathname, { replace: true, state: null })}
          >
            Fechar
          </button>
        </div>
      )}

      {typeof location.state?.channelNotice === 'string' && (
        <div className="settings-alert" role="alert">
          {location.state.channelNotice}{' '}
          <button
            type="button"
            onClick={() => void navigate(location.pathname, { replace: true, state: null })}
          >
            Fechar
          </button>
        </div>
      )}

      {server && (isNarrow || membersDesktop) && (
        <div
          ref={rightRef}
          tabIndex={-1}
          className={membersVisible ? 'right-drawer is-open' : 'right-drawer'}
          inert={isNarrow && !membersMobile}
        >
          <MemberList
            id={MEMBERS_PANEL_ID}
            online={online}
            server={server}
            can={permissions.can}
            members={members.data?.members}
            error={members.isError ? messageOf(members.error) : null}
          />
        </div>
      )}

      {drawerOpen && <div className="drawer-backdrop" aria-hidden="true" onClick={closeDrawers} />}

      {server &&
        profileId &&
        profileId !== userId &&
        members.data?.members.find((m) => m.user.id === profileId) &&
        (() => {
          const member = members.data!.members.find((m) => m.user.id === profileId)!;
          return (
            <ProfileCard
              user={member.user}
              status={online[profileId] ?? 'offline'}
              onClose={() => setProfileId(null)}
              onMessage={() => {
                void openDm(profileId)
                  .then(async (id) => {
                    await queryClient.invalidateQueries({ queryKey: socialKeys.dms(userId) });
                    setProfileId(null);
                    void navigate(`/channels/@me/${id}`);
                  })
                  .catch((error) => setProfileError(messageOf(error)));
              }}
            >
              {profileError && <p role="alert">{profileError}</p>}
              <ProfileMemberControls server={server} memberId={profileId} can={permissions.can} />
            </ProfileCard>
          );
        })()}

      {addServer && (
        <AddServerModal
          initialMode={addServer}
          onClose={() => {
            setAddServer(null);
            if (isNarrow) closeDrawers();
          }}
        />
      )}

      {settings && (
        <Suspense fallback={<div className="settings-loading" aria-busy="true" />}>
          <SettingsOverlay
            initialSection={settings}
            onClose={() => setSettings(null)}
            onLogout={() => {
              setSettings(null);
              // Sem sessão, a guarda de rota leva para #/login.
              void signOut();
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
