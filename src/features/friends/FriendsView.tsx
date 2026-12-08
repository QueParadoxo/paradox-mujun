import { Check, EllipsisVertical, Menu, MessageCircle, Search, Users, X } from 'lucide-react';
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { Avatar } from '../../components/Avatar';
import {
  STATUS_LABEL,
  directConversations,
  friends as initialFriends,
  getUser,
} from '../../mocks/data';
import type { Friend } from '../../types/domain';
import '../messages/ChatArea.css';
import './FriendsView.css';

type Tab = 'online' | 'all' | 'pending' | 'blocked' | 'add';

const TABS: { id: Tab; label: string }[] = [
  { id: 'online', label: 'Online' },
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Pendentes' },
  { id: 'blocked', label: 'Bloqueados' },
  { id: 'add', label: 'Adicionar amigo' },
];

interface Props {
  onOpenNav?: () => void;
}

/** Início (#/channels/@me): lista de amigos fictícia. */
export function FriendsView({ onOpenNav }: Props) {
  const [tab, setTab] = useState<Tab>('online');
  const [list, setList] = useState<Friend[]>(initialFriends);
  const [query, setQuery] = useState('');
  const [addValue, setAddValue] = useState('');
  const [addSent, setAddSent] = useState<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const navigate = useNavigate();

  const pendingCount = list.filter((f) => f.state === 'incoming').length;

  const visible = list.filter((f) => {
    const user = getUser(f.userId);
    const matches =
      !query ||
      user.displayName.toLowerCase().includes(query.toLowerCase()) ||
      user.username.toLowerCase().includes(query.toLowerCase());
    if (!matches) return false;
    if (tab === 'online') return f.state === 'friend' && user.status !== 'offline';
    if (tab === 'all') return f.state === 'friend';
    if (tab === 'pending') return f.state === 'incoming' || f.state === 'outgoing';
    if (tab === 'blocked') return f.state === 'blocked';
    return false;
  });

  const updateFriend = (userId: string, state: Friend['state'] | null) =>
    setList((l) =>
      state === null
        ? l.filter((f) => f.userId !== userId)
        : l.map((f) => (f.userId === userId ? { ...f, state } : f)),
    );

  const onTabsKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const index = TABS.findIndex((t) => t.id === tab);
    let next = index;
    if (e.key === 'ArrowRight') next = (index + 1) % TABS.length;
    if (e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = TABS.length - 1;
    const nextTab = TABS[next];
    if (!nextTab) return;
    setTab(nextTab.id);
    tabsRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  const onAdd = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = addValue.trim().replace(/^@/, '');
    if (!value) return;
    setAddSent(value);
    setAddValue('');
  };

  const sectionLabel: Record<Exclude<Tab, 'add'>, string> = {
    online: 'Online',
    all: 'Todos os amigos',
    pending: 'Pendentes',
    blocked: 'Bloqueados',
  };

  return (
    <section className="chat friends" aria-label="Amigos">
      <header className="chat-header friends-header">
        <div className="chat-title">
          {onOpenNav && (
            <button
              type="button"
              className="icon-btn chat-nav-btn"
              aria-label="Abrir servidores e conversas"
              onClick={onOpenNav}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
          )}
          <Users size={18} className="chat-title-icon" aria-hidden="true" />
          <h1 className="chat-title-text">Amigos</h1>
        </div>
        <div
          className="friends-tabs"
          role="tablist"
          aria-label="Filtro de amigos"
          ref={tabsRef}
          onKeyDown={onTabsKeyDown}
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${panelId}-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={panelId}
              tabIndex={tab === t.id ? 0 : -1}
              className={t.id === 'add' ? 'friends-tab is-add' : 'friends-tab'}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.id === 'pending' && pendingCount > 0 && (
                <span className="count-badge" aria-label={`${pendingCount} recebidos`}>
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <div
        className="friends-body"
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${panelId}-${tab}`}
      >
        {tab === 'add' ? (
          <div className="friends-add">
            <h2>Adicionar amigo</h2>
            <p className="muted">Você pode adicionar amigos pelo @usuário do Paradox Mujun.</p>
            <form className="friends-add-form" onSubmit={onAdd}>
              <label className="sr-only" htmlFor="add-friend">
                @usuário
              </label>
              <input
                id="add-friend"
                className="input"
                placeholder="Digite um @usuário"
                autoComplete="off"
                maxLength={33}
                value={addValue}
                onChange={(e) => {
                  setAddValue(e.target.value);
                  setAddSent(null);
                }}
              />
              <button type="submit" className="btn btn-primary" disabled={!addValue.trim()}>
                Enviar pedido de amizade
              </button>
            </form>
            {addSent && (
              <p className="text-ok" role="status">
                Prévia visual: o pedido para @{addSent} será enviado de verdade no Lote 2.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="friends-search">
              <label className="sr-only" htmlFor="friends-search">
                Buscar amigos
              </label>
              <input
                id="friends-search"
                className="input"
                placeholder="Buscar"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Search size={16} className="friends-search-icon" aria-hidden="true" />
            </div>
            <h2 className="section-head friends-count">
              {sectionLabel[tab]} — {visible.length}
            </h2>
            {visible.length === 0 ? (
              <p className="friends-empty muted">Ninguém por aqui ainda.</p>
            ) : (
              <ul className="friends-list">
                {visible.map((f) => {
                  const user = getUser(f.userId);
                  const dm = directConversations.find((d) => d.userId === user.id);
                  return (
                    <li key={f.userId} className="friend-row">
                      <Avatar user={user} size={36} status={user.status} ringVar="--bg-base" />
                      <span className="friend-text">
                        <span className="friend-name">
                          {user.displayName} <span className="muted">@{user.username}</span>
                        </span>
                        <span className="member-sub">
                          {f.state === 'incoming'
                            ? 'Pedido de amizade recebido'
                            : f.state === 'outgoing'
                              ? 'Pedido de amizade enviado'
                              : (user.customStatus ?? STATUS_LABEL[user.status])}
                        </span>
                      </span>
                      <span className="friend-actions">
                        {f.state === 'friend' && (
                          <>
                            <button
                              type="button"
                              className="round-btn"
                              aria-label={`Mensagem para ${user.displayName}`}
                              title="Mensagem"
                              onClick={() => dm && navigate(`/channels/@me/${dm.id}`)}
                            >
                              <MessageCircle size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="round-btn"
                              aria-label={`Mais opções para ${user.displayName}`}
                              title="Mais"
                            >
                              <EllipsisVertical size={16} aria-hidden="true" />
                            </button>
                          </>
                        )}
                        {f.state === 'incoming' && (
                          <button
                            type="button"
                            className="round-btn is-ok"
                            aria-label={`Aceitar pedido de ${user.displayName}`}
                            title="Aceitar"
                            onClick={() => updateFriend(user.id, 'friend')}
                          >
                            <Check size={16} aria-hidden="true" />
                          </button>
                        )}
                        {(f.state === 'incoming' || f.state === 'outgoing') && (
                          <button
                            type="button"
                            className="round-btn is-danger"
                            aria-label={
                              f.state === 'incoming'
                                ? `Recusar pedido de ${user.displayName}`
                                : `Cancelar pedido para ${user.displayName}`
                            }
                            title={f.state === 'incoming' ? 'Recusar' : 'Cancelar'}
                            onClick={() => updateFriend(user.id, null)}
                          >
                            <X size={16} aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
