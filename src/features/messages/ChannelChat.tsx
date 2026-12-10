import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Hash, Menu, SendHorizontal, Users } from 'lucide-react';
import { useLocation } from 'react-router';
import { useUserId } from '../auth/useAuth';
import { useCurrentUser, useUserLookup } from '../profile/useCurrentUser';
import { MessageItem } from './MessageItem';
import { buildFeed } from './format';
import { useChannelMessages } from './useChannelMessages';
import { getSupabase } from '../../lib/supabase';
import { friendlyDataError, logSupabaseError } from '../../lib/errors';
import { useMessageExtras } from './useMessageExtras';
import { aggregateReactions, extractMentions } from './messageExtras';
import { Attachment, FilePreview, MAX_FILE_SIZE, uploadAttachments } from './Attachments';
import { EmojiPicker } from './EmojiPicker';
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
  canAttach?: boolean;
  canReact?: boolean;
  canPin?: boolean;
  canMentionEveryone?: boolean;
  blockReason?: string;
  onAuthorContext?: (id: string) => void;
};
export function ChannelChat(props: Props) {
  const userId = useUserId() ?? '';
  const location = useLocation();
  const self = useCurrentUser();
  const mentionUsers = [...(props.users ?? []).filter((user) => user.id !== self.id), self];
  const chat = useChannelMessages(props.channelId, userId, props.kind);
  const { loading: messagesLoading, loadThrough } = chat;
  const extras = useMessageExtras(
    props.kind ?? 'channel',
    props.channelId,
    userId,
    chat.messages.map((m) => m.id),
  );
  const lookup = useUserLookup(mentionUsers);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [reply, setReply] = useState<ChatMessage | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState('');
  const [sendingAttachments, setSendingAttachments] = useState(false);
  const [picker, setPicker] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [showPins, setShowPins] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollSnapshot = useRef<{ height: number; top: number } | null>(null);
  const firstLoad = useRef(true);
  const jumpTarget = useRef<string | null>(null);
  const followedLink = useRef('');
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
  const mentionQuery = draft.match(/(?:^|\s)@([\p{L}\p{N}_.-]*)$/u)?.[1];
  const mentionOptions =
    mentionQuery === undefined
      ? []
      : [
          ...mentionUsers.map((user) => ({
            key: `u:${user.id}`,
            text: user.username,
            label: user.displayName,
          })),
          ...(props.roles ?? [])
            .filter((role) => !/^(everyone|here)$/i.test(role.name.replace(/^@/, '')))
            .map((role) => ({
              key: `r:${role.id}`,
              text: role.name.replace(/^@/, ''),
              label: role.name,
            })),
          ...(props.canMentionEveryone
            ? ['everyone', 'here'].map((value) => ({ key: value, text: value, label: value }))
            : []),
        ]
          .filter((item) =>
            `${item.text} ${item.label}`
              .toLocaleLowerCase('pt-BR')
              .includes(mentionQuery.toLocaleLowerCase('pt-BR')),
          )
          .slice(0, 8);
  const addFiles = (incoming: File[]) => {
    if (!props.canAttach || !props.canSend) {
      setFileError('Você não tem permissão para anexar arquivos.');
      return;
    }
    if (
      files.length + incoming.length > 10 ||
      incoming.some((file) => file.size > MAX_FILE_SIZE || !file.size)
    ) {
      setFileError('Escolha até 10 arquivos de no máximo 5 MB cada.');
      return;
    }
    setFileError('');
    setFiles((old) => [...old, ...incoming]);
  };
  const jump = (id: string) => {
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
  };
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('message');
    if (!id || messagesLoading || followedLink.current === id) return;
    followedLink.current = id;
    if (byId.has(id)) document.getElementById(`message-${id}`)?.scrollIntoView({ block: 'center' });
    else {
      jumpTarget.current = id;
      void loadThrough(id).then((found) => {
        if (!found) jumpTarget.current = null;
      });
    }
  }, [location.search, messagesLoading, loadThrough, byId]);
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
    if ((!content && !files.length) || !props.canSend) return;
    if (editing) {
      const parsed = extractMentions(
        content,
        mentionUsers,
        props.roles ?? [],
        Boolean(props.canMentionEveryone),
      );
      void chat
        .update(editing.id, { content, mentions_everyone: parsed.everyone })
        .then(async (ok) => {
          if (ok) {
            const present = extras.mentions.filter((item) => item.message_id === editing.id);
            const entries = [
              ...parsed.userIds
                .filter((id) => !present.some((item) => item.mentioned_user_id === id))
                .map((id) => ({
                  message_id: editing.id,
                  mentioned_user_id: id,
                  mentioned_role_id: null,
                })),
              ...parsed.roleIds
                .filter((id) => !present.some((item) => item.mentioned_role_id === id))
                .map((id) => ({
                  message_id: editing.id,
                  mentioned_user_id: null,
                  mentioned_role_id: id,
                })),
            ];
            if (entries.length) {
              const { error } = await getSupabase().from('message_mentions').insert(entries);
              if (error) {
                logSupabaseError('message_mentions.update', error);
                setFileError(friendlyDataError(error));
              } else await extras.notify();
            }
            setEditing(null);
            setDraft('');
          }
        });
    } else {
      const pendingFiles = files;
      const mentions = extractMentions(
        content,
        mentionUsers,
        props.roles ?? [],
        Boolean(props.canMentionEveryone),
      );
      if (pendingFiles.length) setSendingAttachments(true);
      void chat.send(content, reply?.id ?? null, mentions).then(async (id) => {
        if (!id) {
          setSendingAttachments(false);
          return;
        }
        try {
          if (pendingFiles.length)
            await uploadAttachments(
              pendingFiles,
              props.kind ?? 'channel',
              props.channelId,
              id,
              userId,
            );
          if (pendingFiles.length) setFiles([]);
          await extras.notify();
        } catch (error) {
          setFileError(
            `A mensagem foi enviada, mas houve falha no anexo. ${error instanceof Error ? error.message : 'Tente novamente.'}`,
          );
        } finally {
          setSendingAttachments(false);
        }
      });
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
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length) {
          event.preventDefault();
          addFiles([...event.dataTransfer.files]);
        }
      }}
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
        <button
          type="button"
          className="icon-btn"
          aria-label="Mensagens fixadas"
          onClick={() => setShowPins((v) => !v)}
        >
          📌
        </button>
        {showPins && (
          <div className="pins-popover" role="dialog" aria-label="Mensagens fixadas">
            <button type="button" onClick={() => setShowPins(false)}>
              Fechar
            </button>
            {extras.pinned.length === 0 && <p>Não há mensagens fixadas.</p>}
            {extras.pinned.map((pin) => (
              <div key={pin.id}>
                <strong>{lookup(pin.author_id).displayName}</strong>{' '}
                <time>{new Date(pin.created_at).toLocaleString('pt-BR')}</time>
                <p>{pin.content}</p>
                <button
                  type="button"
                  onClick={() => {
                    setShowPins(false);
                    jump(pin.id);
                  }}
                >
                  Ir
                </button>
              </div>
            ))}
          </div>
        )}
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
                  users={mentionUsers}
                  mentioned={
                    row.mentions_everyone ||
                    extras.mentions.some((item) => {
                      if (item.message_id !== row.id) return false;
                      const present = extractMentions(
                        row.content,
                        mentionUsers,
                        props.roles ?? [],
                        true,
                      );
                      return (
                        (item.mentioned_user_id === userId && present.userIds.includes(userId)) ||
                        Boolean(
                          item.mentioned_role_id &&
                          props.viewerRoleIds?.includes(item.mentioned_role_id) &&
                          present.roleIds.includes(item.mentioned_role_id),
                        )
                      );
                    })
                  }
                  onMessageContext={() => setMenu(row.id)}
                  onAuthorContext={props.onAuthorContext}
                  role={props.roleOf?.(row.author_id)}
                  extra={
                    <>
                      <span className="message-status">
                        {row.edited_at && '(editado)'} {row.delivery === 'sending' && 'Enviando…'}{' '}
                        {row.delivery === 'failed' && 'Não enviada.'}
                      </span>
                      {extras.attachments
                        .filter((file) => file.message_id === row.id)
                        .map((file) => (
                          <Attachment key={file.id} attachment={file} />
                        ))}
                      <div className="reactions">
                        {aggregateReactions(
                          extras.reactions.filter((reaction) => reaction.message_id === row.id),
                          userId,
                        ).map((reaction) => (
                          <button
                            type="button"
                            key={reaction.emoji}
                            className={reaction.mine ? 'reaction is-mine' : 'reaction'}
                            aria-pressed={reaction.mine}
                            title={reaction.userIds
                              .slice(0, 10)
                              .map((id) => lookup(id).displayName)
                              .join(', ')}
                            onClick={() => void extras.toggleReaction(row.id, reaction.emoji)}
                            disabled={!props.canReact}
                          >
                            {reaction.emoji} {reaction.count}
                          </button>
                        ))}
                      </div>
                      <div className="message-actions">
                        {row.delivery === 'failed' ? (
                          <button
                            onClick={() =>
                              void chat
                                .retry(
                                  row,
                                  extractMentions(
                                    row.content,
                                    mentionUsers,
                                    props.roles ?? [],
                                    Boolean(props.canMentionEveryone),
                                  ),
                                )
                                .then(() => extras.notify())
                            }
                          >
                            Tentar de novo
                          </button>
                        ) : (
                          !row.delivery && (
                            <>
                              {['👍', '❤️', '😂'].map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  aria-label={`Reagir com ${emoji}`}
                                  disabled={!props.canReact}
                                  onClick={() => void extras.toggleReaction(row.id, emoji)}
                                >
                                  {emoji}
                                </button>
                              ))}
                              <button
                                type="button"
                                disabled={!props.canReact}
                                onClick={() => setPicker(row.id)}
                              >
                                Adicionar reação
                              </button>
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
                              <button
                                type="button"
                                onClick={() => setMenu(menu === row.id ? null : row.id)}
                              >
                                Mais
                              </button>
                              {picker === row.id && (
                                <EmojiPicker
                                  userId={userId}
                                  onClose={() => setPicker(null)}
                                  onChoose={(emoji) => void extras.toggleReaction(row.id, emoji)}
                                />
                              )}
                              {menu === row.id && (
                                <div role="menu" className="message-menu">
                                  <button
                                    role="menuitem"
                                    type="button"
                                    disabled={!props.canReact}
                                    onClick={() => {
                                      setMenu(null);
                                      setPicker(row.id);
                                    }}
                                  >
                                    Adicionar reação
                                  </button>
                                  <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => {
                                      setReply(row);
                                      setMenu(null);
                                      inputRef.current?.focus();
                                    }}
                                  >
                                    Responder
                                  </button>
                                  {row.author_id === userId && props.canSend && (
                                    <button
                                      role="menuitem"
                                      type="button"
                                      onClick={() => {
                                        setEditing(row);
                                        setDraft(row.content);
                                        setMenu(null);
                                      }}
                                    >
                                      Editar
                                    </button>
                                  )}
                                  {props.canPin && (
                                    <button
                                      role="menuitem"
                                      type="button"
                                      onClick={() => {
                                        void chat
                                          .update(row.id, { is_pinned: !row.is_pinned })
                                          .then(() => extras.refresh());
                                        setMenu(null);
                                      }}
                                    >
                                      {row.is_pinned ? 'Desafixar' : 'Fixar'}
                                    </button>
                                  )}
                                  <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(row.content);
                                      setMenu(null);
                                    }}
                                  >
                                    Copiar texto
                                  </button>
                                  <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(
                                        `${window.location.href.split('?')[0]}?message=${row.id}`,
                                      );
                                      setMenu(null);
                                    }}
                                  >
                                    Copiar link da mensagem
                                  </button>
                                  {(row.author_id === userId || props.canManage) && (
                                    <button
                                      role="menuitem"
                                      type="button"
                                      className="message-danger"
                                      onClick={() => {
                                        void chat.update(row.id, {
                                          deleted_at: new Date().toISOString(),
                                        });
                                        setMenu(null);
                                      }}
                                    >
                                      Excluir
                                    </button>
                                  )}
                                </div>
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
        {(fileError || extras.error) && <p role="alert">{fileError || extras.error}</p>}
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
            ref={fileRef}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              addFiles([...(event.target.files ?? [])]);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className="icon-btn"
            aria-label="Adicionar anexos"
            disabled={!props.canAttach || !props.canSend || sendingAttachments}
            onClick={() => fileRef.current?.click()}
          >
            ＋
          </button>
          <input
            ref={inputRef}
            aria-label={`Conversar em #${props.title}`}
            maxLength={4000}
            placeholder={`Conversar em #${props.title}...`}
            value={draft}
            disabled={!props.canSend}
            onChange={(e) => {
              setDraft(e.target.value);
              setMentionIndex(0);
              if (e.target.value.trim()) chat.announceTyping();
            }}
            onKeyDown={(e) => {
              if (mentionOptions.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                e.preventDefault();
                setMentionIndex(
                  (old) =>
                    (old + (e.key === 'ArrowDown' ? 1 : -1) + mentionOptions.length) %
                    mentionOptions.length,
                );
              } else if (mentionOptions.length && (e.key === 'Enter' || e.key === 'Tab')) {
                e.preventDefault();
                setDraft((old) =>
                  old.replace(
                    /@([\p{L}\p{N}_.-]*)$/u,
                    `@${mentionOptions[mentionIndex % mentionOptions.length]!.text} `,
                  ),
                );
              } else if (e.key === 'Escape' && (editing || reply)) {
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
            onPaste={(event) => {
              const pasted = [...event.clipboardData.files];
              if (pasted.length) {
                event.preventDefault();
                addFiles(pasted);
              }
            }}
          />
          <button
            type="submit"
            className="icon-btn composer-send"
            aria-label="Enviar mensagem"
            disabled={!props.canSend || sendingAttachments || (!draft.trim() && !files.length)}
          >
            <SendHorizontal size={16} />
          </button>
        </div>
        {mentionOptions.length > 0 && (
          <div role="listbox" aria-label="Menções">
            {mentionOptions.map((item, index) => (
              <button
                type="button"
                role="option"
                aria-selected={index === mentionIndex}
                key={item.key}
                onClick={() => {
                  setDraft((old) => old.replace(/@([\p{L}\p{N}_.-]*)$/u, `@${item.text} `));
                  inputRef.current?.focus();
                }}
              >
                @{item.text} {item.label}
              </button>
            ))}
          </div>
        )}
        {files.length > 0 && (
          <div className="attachment-preview">
            {files.map((file, index) => (
              <FilePreview
                key={`${file.name}-${index}`}
                file={file}
                onRemove={() => setFiles((old) => old.filter((_, i) => i !== index))}
              />
            ))}
          </div>
        )}
      </form>
    </section>
  );
}
