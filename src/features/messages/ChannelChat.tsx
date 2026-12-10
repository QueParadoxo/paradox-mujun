import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Hash, Menu, SendHorizontal, Users } from 'lucide-react';
import { useUserId } from '../auth/useAuth';
import { useUserLookup } from '../profile/useCurrentUser';
import { MessageItem } from './MessageItem';
import { buildFeed } from './format';
import { useChannelMessages } from './useChannelMessages';
import type { ChatMessage } from './messageModel';
import type { Message, Role, User } from '../../types/domain';
import './ChatArea.css';

type Props = {
  channelId: string;
  kind?: 'channel' | 'dm';
  title: string;
  topic?: string;
  roleOf?: (id: string) => Role | undefined;
  roles?: Role[];
  viewerRoleIds?: string[];
  users?: User[];
  onOpenNav?: () => void;
  members?: { open: boolean; onToggle: () => void; controls: string };
  canSend: boolean;
  canManage: boolean;
  blockReason?: string;
  onAuthorContext?: (id: string) => void;
};
export function ChannelChat(props: Props) {
  const userId = useUserId() ?? '';
  const chat = useChannelMessages(props.channelId, userId, props.kind);
  const lookup = useUserLookup(props.users);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [reply, setReply] = useState<ChatMessage | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollSnapshot = useRef<{ height: number; top: number } | null>(null);
  const firstLoad = useRef(true);
  const jumpTarget = useRef<string | null>(null);
  const byId = useMemo(() => new Map(chat.messages.map((m) => [m.id, m])), [chat.messages]);
  const messages: Message[] = useMemo(
    () =>
      chat.messages.map((m) => {
        const parent = m.reply_to_message_id ? byId.get(m.reply_to_message_id) : undefined;
        return {
          id: m.id,
          authorId: m.author_id,
          createdAt: m.created_at,
          content: [{ type: 'text', text: m.content }],
          replyTo: parent
            ? { authorId: parent.author_id, excerpt: parent.content }
            : m.reply_to_message_id
              ? { authorId: '', excerpt: 'Mensagem não carregada ou apagada' }
              : undefined,
        };
      }),
    [chat.messages, byId],
  );
  const feed = useMemo(() => buildFeed(messages), [messages]);
  useLayoutEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    if (jumpTarget.current) {
      const target = document.getElementById(`message-${jumpTarget.current}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        jumpTarget.current = null;
        scrollSnapshot.current = null;
      }
    } else if (scrollSnapshot.current) {
      el.scrollTop = scrollSnapshot.current.top + el.scrollHeight - scrollSnapshot.current.height;
      scrollSnapshot.current = null;
    } else if (firstLoad.current && !chat.loading) {
      el.scrollTop = el.scrollHeight;
      firstLoad.current = false;
    }
  }, [messages, chat.loading]);
  const loadOlder = async () => {
    const el = feedRef.current;
    if (!el || !chat.hasMore || jumpTarget.current) return;
    scrollSnapshot.current = { height: el.scrollHeight, top: el.scrollTop };
    await chat.loadOlder();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !props.canSend) return;
    if (editing) {
      void chat.update(editing.id, { content }).then((ok) => {
        if (ok) {
          setEditing(null);
          setDraft('');
        }
      });
    } else {
      chat.send(content, reply?.id ?? null);
      setDraft('');
      setReply(null);
      requestAnimationFrame(() => {
        if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
      });
    }
  };
  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);
  return (
    <section
      className="chat"
      aria-label={props.kind === 'dm' ? `Conversa com ${props.title}` : `#${props.title}`}
    >
      <header className="chat-header">
        <div className="chat-title">
          {props.onOpenNav && (
            <button
              className="icon-btn chat-nav-btn"
              onClick={props.onOpenNav}
              aria-label="Abrir servidores e canais"
            >
              <Menu size={18} />
            </button>
          )}
          <Hash size={18} />
          <h1 className="chat-title-text">{props.title}</h1>
          {props.topic && <span className="chat-topic">{props.topic}</span>}
        </div>
        {props.members && (
          <button
            className="icon-btn"
            aria-label={props.members.open ? 'Ocultar membros' : 'Mostrar membros'}
            aria-expanded={props.members.open}
            aria-controls={props.members.controls}
            onClick={props.members.onToggle}
          >
            <Users size={16} />
          </button>
        )}
      </header>
      <div
        className="chat-feed"
        ref={feedRef}
        role="log"
        aria-label="Mensagens"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop < 80 && !chat.loading) void loadOlder();
        }}
      >
        {chat.hasMore && (
          <button type="button" className="message-action" onClick={() => void loadOlder()}>
            Carregar mensagens anteriores
          </button>
        )}
        {!chat.hasMore && (
          <div className="chat-welcome">
            <h2>{props.kind === 'dm' ? props.title : `Boas-vindas a #${props.title}!`}</h2>
            <p>Este é o começo do canal #{props.title}.</p>
          </div>
        )}
        {chat.loading && <p>Carregando mensagens…</p>}
        {feed.map((item) =>
          item.kind === 'day' ? (
            <div key={item.key} className="date-sep" role="separator">
              {item.label}
            </div>
          ) : (
            (() => {
              const row = byId.get(item.message.id)!;
              return (
                <MessageItem
                  key={item.key}
                  message={item.message}
                  grouped={item.grouped}
                  roles={props.roles}
                  viewerRoleIds={props.viewerRoleIds}
                  users={props.users}
                  onAuthorContext={props.onAuthorContext}
                  role={props.roleOf?.(row.author_id)}
                  extra={
                    <>
                      <span className="message-status">
                        {row.edited_at && '(editado)'} {row.delivery === 'sending' && 'Enviando…'}{' '}
                        {row.delivery === 'failed' && 'Não enviada.'}
                      </span>
                      <div className="message-actions">
                        {row.delivery === 'failed' ? (
                          <button onClick={() => void chat.retry(row)}>Tentar de novo</button>
                        ) : (
                          !row.delivery && (
                            <>
                              <button
                                onClick={() => {
                                  setReply(row);
                                  setEditing(null);
                                  inputRef.current?.focus();
                                }}
                              >
                                Responder
                              </button>
                              {row.author_id === userId && props.canSend && (
                                <button
                                  onClick={() => {
                                    setEditing(row);
                                    setReply(null);
                                    setDraft(row.content);
                                  }}
                                >
                                  Editar
                                </button>
                              )}
                              {(row.author_id === userId || props.canManage) && (
                                <button
                                  onClick={() =>
                                    void chat.update(row.id, {
                                      deleted_at: new Date().toISOString(),
                                    })
                                  }
                                >
                                  Apagar
                                </button>
                              )}
                            </>
                          )
                        )}
                      </div>
                    </>
                  }
                  onReplyClick={
                    row.reply_to_message_id
                      ? () => {
                          const id = row.reply_to_message_id!;
                          if (byId.has(id))
                            document
                              .getElementById(`message-${id}`)
                              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          else {
                            jumpTarget.current = id;
                            void chat.loadThrough(id).then((found) => {
                              if (!found) jumpTarget.current = null;
                            });
                          }
                        }
                      : undefined
                  }
                />
              );
            })()
          ),
        )}
      </div>
      <div className="typing" aria-live="polite">
        {chat.typing.length > 0 &&
          `${chat.typing.map((id) => lookup(id).displayName).join(', ')} ${chat.typing.length > 1 ? 'estão' : 'está'} digitando...`}
      </div>
      <form className="composer-wrap" onSubmit={submit}>
        {chat.error && <p role="alert">{chat.error}</p>}
        {props.blockReason && <p role="status">{props.blockReason}</p>}
        {(reply || editing) && (
          <div className="composer-context">
            {editing
              ? 'Editando mensagem'
              : `Respondendo a ${lookup(reply!.author_id).displayName}: ${reply!.content}`}{' '}
            <button
              type="button"
              onClick={() => {
                setReply(null);
                setEditing(null);
                setDraft('');
              }}
            >
              Cancelar
            </button>
          </div>
        )}
        <div className="composer">
          <input
            ref={inputRef}
            aria-label={`Conversar em #${props.title}`}
            maxLength={4000}
            placeholder={`Conversar em #${props.title}...`}
            value={draft}
            disabled={!props.canSend}
            onChange={(e) => {
              setDraft(e.target.value);
              if (e.target.value.trim()) chat.announceTyping();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && (editing || reply)) {
                e.preventDefault();
                setEditing(null);
                setReply(null);
                setDraft('');
              } else if (e.key === 'ArrowUp' && !draft && !editing) {
                const last = [...chat.messages]
                  .reverse()
                  .find((m) => m.author_id === userId && !m.delivery);
                if (last) {
                  e.preventDefault();
                  setEditing(last);
                  setDraft(last.content);
                }
              }
            }}
          />
          <button
            type="submit"
            className="icon-btn composer-send"
            aria-label="Enviar mensagem"
            disabled={!props.canSend || !draft.trim()}
          >
            <SendHorizontal size={16} />
          </button>
        </div>
      </form>
    </section>
  );
}
