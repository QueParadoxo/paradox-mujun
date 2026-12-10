import { useState, type ReactNode } from 'react';
import { Avatar } from '../../components/Avatar';
import { mentionsViewer, roleStyle } from './mentionColors';
import { useThemeSettings } from '../settings/useThemeSettings';
import { CURRENT_USER_ID } from '../../mocks/data';
import { useUserLookup } from '../profile/useCurrentUser';
import type { Message, Reaction, Role, User } from '../../types/domain';
import { MessageContent } from './MessageContent';
import { formatTime, formatFullDate } from './format';

interface Props {
  message: Message;
  extra?: ReactNode;
  onReplyClick?: () => void;
  /** Continuação de um grupo do mesmo autor (sem avatar nem nome). */
  grouped: boolean;
  role?: Role;
  roles?: readonly Role[];
  viewerRoleIds?: readonly string[];
  users?: readonly User[];
  onAuthorContext?: (id: string) => void;
  onMessageContext?: (event: React.MouseEvent) => void;
  mentioned?: boolean;
}

export function MessageItem({
  message,
  extra,
  onReplyClick,
  grouped,
  role,
  roles = [],
  viewerRoleIds = [],
  users,
  onAuthorContext,
  onMessageContext,
  mentioned = false,
}: Props) {
  const getUser = useUserLookup(users);
  const viewer = getUser(CURRENT_USER_ID);
  const { themeMode } = useThemeSettings();
  const author = getUser(message.authorId);
  const mentionsMe = message.content.some(
    (s) =>
      (s.type === 'mention' || s.type === 'broadcast' || s.type === 'roleMention') &&
      mentionsViewer(s, viewer.id, viewerRoleIds),
  );
  const time = formatTime(message.createdAt);
  const classes = [
    'msg',
    grouped ? 'is-grouped' : '',
    mentionsMe || mentioned ? 'is-mentioned' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      id={`message-${message.id}`}
      className={classes}
      aria-label={`${author.displayName}, ${time}`}
      onContextMenu={
        onMessageContext || onAuthorContext
          ? (event) => {
              event.preventDefault();
              if (onMessageContext) onMessageContext(event);
              else onAuthorContext?.(message.authorId);
            }
          : undefined
      }
    >
      <div className="msg-gutter">
        {grouped ? (
          <time className="msg-time-hover" dateTime={message.createdAt}>
            {time}
          </time>
        ) : (
          <Avatar user={author} size={38} />
        )}
      </div>
      <div className="msg-body">
        {message.replyTo && (
          <button type="button" className="msg-reply" onClick={onReplyClick}>
            {message.replyTo.authorId
              ? `Respondendo a ${getUser(message.replyTo.authorId).displayName}: `
              : ''}
            {message.replyTo.excerpt}
          </button>
        )}
        {!grouped && (
          <div className="msg-meta" style={roleStyle(role, themeMode)}>
            <span
              className="msg-author"
              onContextMenu={
                onAuthorContext
                  ? (event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onAuthorContext(message.authorId);
                    }
                  : undefined
              }
            >
              {author.displayName}
            </span>
            {role?.badge && <span className="role-badge">{role.badge}</span>}
            <time
              className="msg-time"
              dateTime={message.createdAt}
              title={formatFullDate(message.createdAt)}
            >
              {time}
            </time>
          </div>
        )}
        <MessageContent segments={message.content} roles={roles} users={users} />
        {extra}
        {message.reactions && message.reactions.length > 0 && (
          <Reactions initial={message.reactions} />
        )}
      </div>
    </article>
  );
}

function Reactions({ initial }: { initial: Reaction[] }) {
  const [reactions, setReactions] = useState(initial);
  const toggle = (index: number) =>
    setReactions((list) =>
      list.map((r, i) =>
        i === index ? { ...r, mine: !r.mine, count: r.count + (r.mine ? -1 : 1) } : r,
      ),
    );

  return (
    <div className="reactions">
      {reactions.map((r, i) => (
        <button
          key={r.emoji}
          type="button"
          className={r.mine ? 'reaction is-mine' : 'reaction'}
          aria-pressed={r.mine}
          aria-label={`Reação ${r.label}: ${r.count}`}
          onClick={() => toggle(i)}
        >
          <span aria-hidden="true">{r.emoji}</span>
          <span aria-hidden="true">{r.count}</span>
        </button>
      ))}
    </div>
  );
}
