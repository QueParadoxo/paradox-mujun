import { useState, type FormEvent } from 'react';
import { Menu, MessageCircle, Users } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar } from '../../components/Avatar';
import { messageOf } from '../../lib/errors';
import { useUserId } from '../auth/useAuth';
import { blockUser, friendAction, openDm, sendFriendRequest } from './socialApi';
import { socialKeys } from './useSocialData';
import { splitFriends, type FriendEntry } from './socialModel';
import type { PresenceStatus, User } from '../../types/domain';
import { ProfileCard } from '../profile/ProfileCard';
import './FriendsView.css';

type Tab = 'online' | 'all' | 'pending' | 'blocked' | 'add';
const labels: Record<PresenceStatus, string> = {
  online: 'Online',
  idle: 'Ausente',
  dnd: 'Não perturbe',
  offline: 'Offline',
};
export function FriendsView({
  onOpenNav,
  entries,
  presence,
  loading,
  error,
}: {
  onOpenNav?: () => void;
  entries: FriendEntry[];
  presence: Record<string, PresenceStatus>;
  loading: boolean;
  error: string | null;
}) {
  const [tab, setTab] = useState<Tab>('online');
  const [username, setUsername] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<User | null>(null);
  const userId = useUserId()!;
  const client = useQueryClient();
  const navigate = useNavigate();
  const groups = splitFriends(entries, userId, presence);
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'online', label: 'Online', count: groups.online.length },
    { id: 'all', label: 'Todos', count: groups.all.length },
    { id: 'pending', label: 'Pendentes', count: groups.incoming.length + groups.outgoing.length },
    { id: 'blocked', label: 'Bloqueados', count: groups.blocked.length },
    { id: 'add', label: 'Adicionar amigo' },
  ];
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: socialKeys.friends(userId) }),
      client.invalidateQueries({ queryKey: socialKeys.dms(userId) }),
    ]);
  };
  const act = async (fn: () => Promise<unknown>) => {
    setNotice('');
    try {
      await fn();
      await refresh();
    } catch (e) {
      setNotice(messageOf(e));
    }
  };
  const startDm = async (id: string) => {
    await act(async () => {
      const dmId = await openDm(id);
      await refresh();
      navigate(`/channels/@me/${dmId}`);
    });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void act(async () => {
      await sendFriendRequest(username);
      setNotice('Pedido de amizade enviado.');
      setUsername('');
    });
  };
  const visible =
    tab === 'online'
      ? groups.online
      : tab === 'all'
        ? groups.all
        : tab === 'pending'
          ? [...groups.incoming, ...groups.outgoing]
          : tab === 'blocked'
            ? groups.blocked
            : [];
  return (
    <section className="chat friends" aria-label="Amigos">
      <header className="chat-header friends-header">
        <div className="chat-title">
          {onOpenNav && (
            <button
              className="icon-btn chat-nav-btn"
              onClick={onOpenNav}
              aria-label="Abrir servidores e conversas"
            >
              <Menu size={18} />
            </button>
          )}
          <Users size={18} />
          <h1 className="chat-title-text">Amigos</h1>
        </div>
        <div className="friends-tabs" role="tablist" aria-label="Filtro de amigos">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={t.id === 'add' ? 'friends-tab is-add' : 'friends-tab'}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.count !== undefined && ` (${t.count})`}
            </button>
          ))}
        </div>
      </header>
      <div className="friends-body">
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {loading && <p>Carregando amigos…</p>}
        {tab === 'add' ? (
          <div className="friends-add">
            <h2>Adicionar amigo</h2>
            <p>Você pode adicionar amigos pelo @usuário.</p>
            <form className="friends-add-form" onSubmit={submit}>
              <input
                className="input"
                aria-label="Usuário"
                placeholder="Digite um @usuário"
                maxLength={33}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <button className="btn btn-primary" disabled={!username.trim()}>
                Enviar pedido de amizade
              </button>
            </form>
          </div>
        ) : (
          <>
            <h2 className="section-head friends-count">
              {tabs.find((t) => t.id === tab)?.label} — {visible.length}
            </h2>
            {!visible.length && !loading && (
              <p className="friends-empty muted">Ninguém por aqui ainda.</p>
            )}
            <ul className="friends-list">
              {visible.map((f) => {
                const status = presence[f.user.id] ?? 'offline';
                const state =
                  f.relation.status === 'pending'
                    ? f.relation.addressee_id === userId
                      ? 'Pedido recebido'
                      : 'Pedido enviado'
                    : f.user.customStatus || labels[status];
                return (
                  <li key={f.relation.id} className="friend-row">
                    <button
                      className="icon-btn"
                      onClick={() => setSelected(f.user)}
                      aria-label={`Abrir perfil de ${f.user.displayName}`}
                    >
                      <Avatar user={f.user} size={36} status={status} />
                    </button>
                    <span className="friend-text">
                      <span className="friend-name">
                        {f.user.displayName} <span className="muted">@{f.user.username}</span>
                      </span>
                      <span className="member-sub">{state}</span>
                    </span>
                    <span className="friend-actions">
                      {f.relation.status === 'accepted' && (
                        <>
                          <button
                            className="round-btn"
                            title="Mensagem"
                            aria-label={`Mensagem para ${f.user.displayName}`}
                            onClick={() => void startDm(f.user.id)}
                          >
                            <MessageCircle size={16} />
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm(`Remover ${f.user.displayName} dos amigos?`))
                                void act(() => friendAction(f.relation.id, 'remove'));
                            }}
                          >
                            Remover
                          </button>
                        </>
                      )}
                      {f.relation.status === 'pending' &&
                        (f.relation.addressee_id === userId ? (
                          <>
                            <button
                              onClick={() => void act(() => friendAction(f.relation.id, 'accept'))}
                            >
                              Aceitar
                            </button>
                            <button
                              onClick={() => void act(() => friendAction(f.relation.id, 'decline'))}
                            >
                              Recusar
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => void act(() => friendAction(f.relation.id, 'cancel'))}
                          >
                            Cancelar
                          </button>
                        ))}
                      {f.relation.status !== 'blocked' && (
                        <button
                          onClick={() => {
                            if (window.confirm(`Bloquear ${f.user.displayName}?`))
                              void act(() => blockUser(f.user.id));
                          }}
                        >
                          Bloquear
                        </button>
                      )}
                      {f.relation.status === 'blocked' && f.relation.blocked_by === userId && (
                        <button
                          onClick={() => void act(() => friendAction(f.relation.id, 'unblock'))}
                        >
                          Desbloquear
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      {selected && (
        <ProfileCard
          user={selected}
          status={presence[selected.id] ?? 'offline'}
          onClose={() => setSelected(null)}
          onMessage={() => {
            setSelected(null);
            void startDm(selected.id);
          }}
        />
      )}
    </section>
  );
}
