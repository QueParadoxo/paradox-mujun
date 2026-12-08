import { Plus, Search, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { STATUS_LABEL, directConversations, friends, getUser } from '../../mocks/data';
import '../channels/Sidebar.css';

interface Props {
  /** Conversa aberta ou `null` quando a lista de amigos está aberta. */
  activeConversationId: string | null;
  onNavigate?: () => void;
  footer: ReactNode;
}

export function DmSidebar({ activeConversationId, onNavigate, footer }: Props) {
  const pending = friends.filter((f) => f.state === 'incoming').length;
  const friendsActive = activeConversationId === null;

  return (
    <aside className="sidebar" aria-label="Mensagens diretas">
      <header className="sidebar-header">
        <div className="sidebar-title sidebar-title-static">
          <span>Mensagens Diretas</span>
        </div>
      </header>

      <div className="channel-list">
        <div className="quick-actions">
          <button type="button" className="quick-btn is-search" title="Busca rápida (Lote 5)">
            <Search size={14} aria-hidden="true" />
            <span>Encontrar conversa (Ctrl+K)</span>
          </button>
          <Link
            to="/channels/@me"
            className={friendsActive ? 'quick-btn is-active' : 'quick-btn'}
            aria-current={friendsActive ? 'page' : undefined}
            onClick={onNavigate}
          >
            <Users size={16} aria-hidden="true" />
            <span>Amigos</span>
            {pending > 0 && (
              <span className="count-badge" aria-label={`${pending} pedidos pendentes`}>
                {pending}
              </span>
            )}
          </Link>
        </div>

        <section aria-label="Mensagens diretas">
          <div className="section-head">
            <span>Mensagens Diretas</span>
            <button
              type="button"
              className="section-add"
              aria-label="Nova mensagem direta"
              title="Nova mensagem direta"
            >
              <Plus size={14} aria-hidden="true" />
            </button>
          </div>
          <ul className="item-list">
            {directConversations.map((dm) => {
              const user = getUser(dm.userId);
              const active = dm.id === activeConversationId;
              const classes = [
                'ch-item',
                'dm-item',
                active ? 'is-active' : '',
                !active && dm.unread ? 'is-unread' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <li key={dm.id}>
                  <Link
                    to={`/channels/@me/${dm.id}`}
                    className={classes}
                    aria-current={active ? 'page' : undefined}
                    onClick={onNavigate}
                  >
                    <Avatar
                      user={user}
                      size={32}
                      status={user.status}
                      ringVar={active ? '--bg-active' : '--bg-sidebar'}
                    />
                    <span className="dm-text">
                      <span className="user-name">{user.displayName}</span>
                      <span className="user-sub">
                        {user.customStatus ?? STATUS_LABEL[user.status]}
                      </span>
                    </span>
                    {!active && dm.unread ? (
                      <span className="count-badge" aria-label={`${dm.unread} não lidas`}>
                        {dm.unread}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {footer}
    </aside>
  );
}
