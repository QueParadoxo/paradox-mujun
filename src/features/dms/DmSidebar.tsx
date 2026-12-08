import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus, Users, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar } from '../../components/Avatar';
import { messageOf } from '../../lib/errors';
import type { PresenceStatus } from '../../types/domain';
import { useUserId } from '../auth/useAuth';
import { hideDm, openDm } from '../friends/socialApi';
import { socialKeys } from '../friends/useSocialData';
import type { DmEntry, FriendEntry } from '../friends/socialModel';
import '../channels/Sidebar.css';
export function DmSidebar({
  activeConversationId,
  onNavigate,
  footer,
  conversations,
  friends,
  presence,
  pending,
}: {
  activeConversationId: string | null;
  onNavigate?: () => void;
  footer: ReactNode;
  conversations: DmEntry[];
  friends: FriendEntry[];
  presence: Record<string, PresenceStatus>;
  pending: number;
}) {
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const client = useQueryClient();
  const userId = useUserId()!;
  const open = async (id: string) => {
    try {
      const dmId = await openDm(id);
      await client.invalidateQueries({ queryKey: socialKeys.dms(userId) });
      setChoosing(false);
      navigate(`/channels/@me/${dmId}`);
      onNavigate?.();
    } catch (e) {
      setError(messageOf(e));
    }
  };
  const close = async (id: string) => {
    try {
      await hideDm(id, userId);
      await client.invalidateQueries({ queryKey: socialKeys.dms(userId) });
      if (activeConversationId === id) navigate('/channels/@me');
    } catch (e) {
      setError(messageOf(e));
    }
  };
  return (
    <aside className="sidebar" aria-label="Mensagens diretas">
      <header className="sidebar-header">
        <div className="sidebar-title sidebar-title-static">
          <span>Mensagens Diretas</span>
        </div>
      </header>
      <div className="channel-list">
        <div className="quick-actions">
          <Link
            to="/channels/@me"
            className={activeConversationId === null ? 'quick-btn is-active' : 'quick-btn'}
            onClick={onNavigate}
          >
            <Users size={16} />
            <span>Amigos</span>
            {pending > 0 && (
              <span className="count-badge" aria-label={`${pending} pedidos recebidos`}>
                {pending}
              </span>
            )}
          </Link>
        </div>
        <section aria-label="Mensagens diretas">
          <div className="section-head">
            <span>Mensagens Diretas</span>
            <button
              className="section-add"
              aria-label="Nova mensagem direta"
              onClick={() => setChoosing((v) => !v)}
            >
              <Plus size={14} />
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          {choosing && (
            <div>
              <p className="sidebar-note">Escolha um amigo:</p>
              {friends
                .filter((f) => f.relation.status === 'accepted')
                .map((f) => (
                  <button key={f.user.id} className="ch-item" onClick={() => void open(f.user.id)}>
                    {f.user.displayName}
                  </button>
                ))}
            </div>
          )}
          <ul className="item-list">
            {conversations.map((dm) => (
              <li key={dm.id} className="dm-row">
                <Link
                  to={`/channels/@me/${dm.id}`}
                  className={
                    dm.id === activeConversationId ? 'ch-item dm-item is-active' : 'ch-item dm-item'
                  }
                  onClick={onNavigate}
                >
                  <Avatar user={dm.user} size={32} status={presence[dm.user.id] ?? 'offline'} />
                  <span className="dm-text">
                    <span className="user-name">{dm.user.displayName}</span>
                    <span className="user-sub">
                      {dm.user.customStatus || '@' + dm.user.username}
                    </span>
                  </span>
                </Link>
                <button
                  className="icon-btn"
                  aria-label={`Fechar conversa com ${dm.user.displayName}`}
                  onClick={() => void close(dm.id)}
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {footer}
    </aside>
  );
}
