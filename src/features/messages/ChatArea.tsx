import {
  AtSign,
  CirclePlus,
  Hash,
  Menu,
  Pin,
  Search,
  SendHorizontal,
  Smile,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { getUser, messagesByChannel, typingByChannel } from '../../mocks/data';
import type { Role, User } from '../../types/domain';
import { MessageItem } from './MessageItem';
import { buildFeed } from './format';
import { sendLocalMessage, useLocalMessages } from './localMessages';
import './ChatArea.css';

interface Props {
  /** `serverId/channelId` ou `dm/conversationId`. */
  conversationKey: string;
  kind: 'channel' | 'dm';
  title: string;
  topic?: string;
  roles?: Role[];
  viewerRoleIds?: string[];
  users?: User[];
  roleOf?: (userId: string) => Role | undefined;
  /** Mostrado só em tela estreita: abre a gaveta de canais/servidores. */
  onOpenNav?: () => void;
  /** Botão de membros (só em servidores). */
  members?: { open: boolean; onToggle: () => void; controls: string };
}

export function ChatArea({
  conversationKey,
  kind,
  title,
  topic,
  roleOf,
  roles,
  viewerRoleIds,
  users,
  onOpenNav,
  members,
}: Props) {
  const local = useLocalMessages(conversationKey);
  const messages = useMemo(
    () => [...(messagesByChannel[conversationKey] ?? []), ...local],
    [conversationKey, local],
  );
  const feed = useMemo(() => buildFeed(messages), [messages]);
  const typing = typingByChannel[conversationKey] ?? [];
  const feedRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState('');

  const placeholder = kind === 'dm' ? `Conversar com @${title}...` : `Conversar em #${title}...`;
  const TitleIcon = kind === 'dm' ? AtSign : Hash;

  // Mantém o fim da conversa visível ao abrir e ao enviar.
  useEffect(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversationKey, messages.length]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    sendLocalMessage(conversationKey, draft);
    setDraft('');
  };

  return (
    <section className="chat" aria-label={kind === 'dm' ? `Conversa com ${title}` : `#${title}`}>
      <header className="chat-header">
        <div className="chat-title">
          {onOpenNav && (
            <button
              type="button"
              className="icon-btn chat-nav-btn"
              aria-label="Abrir servidores e canais"
              onClick={onOpenNav}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
          )}
          <TitleIcon size={18} className="chat-title-icon" aria-hidden="true" />
          <h1 className="chat-title-text">{title}</h1>
          {topic && <span className="chat-topic">{topic}</span>}
        </div>
        <div className="chat-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label="Mensagens fixadas"
            title="Mensagens fixadas"
          >
            <Pin size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Troca rápida (Ctrl+K)"
            title="Troca rápida (Ctrl+K)"
          >
            <Search size={16} aria-hidden="true" />
          </button>
          {members && (
            <button
              type="button"
              className="icon-btn"
              aria-label={members.open ? 'Ocultar membros' : 'Mostrar membros'}
              title={members.open ? 'Ocultar membros' : 'Mostrar membros'}
              aria-expanded={members.open}
              aria-controls={members.controls}
              onClick={members.onToggle}
            >
              <Users size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <div className="chat-feed" ref={feedRef} role="log" aria-label="Mensagens">
        <div className="chat-welcome">
          <span className="chat-welcome-icon" aria-hidden="true">
            <TitleIcon size={28} />
          </span>
          <h2>{kind === 'dm' ? title : `Boas-vindas a #${title}!`}</h2>
          <p>
            {kind === 'dm'
              ? `Este é o começo do seu histórico de mensagens diretas com ${title}.`
              : `Este é o começo do canal #${title}.`}
          </p>
        </div>
        {feed.map((item) =>
          item.kind === 'day' ? (
            <div key={item.key} className="date-sep" role="separator">
              {item.label}
            </div>
          ) : (
            <MessageItem
              key={item.key}
              message={item.message}
              grouped={item.grouped}
              roles={roles}
              viewerRoleIds={viewerRoleIds}
              users={users}
              role={roleOf?.(item.message.authorId)}
            />
          ),
        )}
      </div>

      <div className="typing" aria-live="polite">
        {typing.length > 0 && (
          <>
            <span className="typing-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>
              <strong>{typing.map((id) => getUser(id).displayName).join(', ')}</strong>{' '}
              {typing.length > 1 ? 'estão digitando...' : 'está digitando...'}
            </span>
          </>
        )}
      </div>

      <form className="composer-wrap" onSubmit={onSubmit}>
        <div className="composer">
          <button
            type="button"
            className="icon-btn"
            aria-label="Anexar arquivo (até 5 MB)"
            title="Anexar arquivo (até 5 MB)"
          >
            <CirclePlus size={18} aria-hidden="true" />
          </button>
          <label className="sr-only" htmlFor="composer-input">
            {placeholder}
          </label>
          <input
            id="composer-input"
            type="text"
            autoComplete="off"
            maxLength={4000}
            placeholder={placeholder}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="button" className="icon-btn" aria-label="Emoji" title="Emoji">
            <Smile size={16} aria-hidden="true" />
          </button>
          <button
            type="submit"
            className="icon-btn composer-send"
            aria-label="Enviar mensagem"
            title="Enviar"
            disabled={!draft.trim()}
          >
            <SendHorizontal size={16} aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
