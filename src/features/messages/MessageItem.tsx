import { useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { CURRENT_USER_ID, getUser } from '../../mocks/data';
import type { Message, Reaction, Role } from '../../types/domain';
import { MessageContent } from './MessageContent';
import { formatTime, formatFullDate } from './format';

interface Props {
  message: Message;
  /** Continuação de um grupo do mesmo autor (sem avatar nem nome). */
  grouped: boolean;
  role?: Role;
}

export function MessageItem({ message, grouped, role }: Props) {
  const author = getUser(message.authorId);
  const isMe = author.id === CURRENT_USER_ID;
  const mentionsMe = message.content.some(
    (s) => s.type === 'mention' && s.userId === CURRENT_USER_ID,
  );
  const time = formatTime(message.createdAt);
  const classes = ['msg', grouped ? 'is-grouped' : '', mentionsMe ? 'is-mentioned' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <article className={classes} aria-label={`${author.displayName}, ${time}`}>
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
          <div className="msg-reply">
            Respondendo a {getUser(message.replyTo.authorId).displayName}: {message.replyTo.excerpt}
          </div>
        )}
        {!grouped && (
          <div className="msg-meta">
            <span className={role?.tone ? `msg-author role-${role.tone}` : 'msg-author'}>
              {author.displayName}
            </span>
            {role?.badge && <span className="soft-badge">{role.badge}</span>}
            {isMe && <span className="soft-badge">VOCÊ</span>}
            <time
              className="msg-time"
              dateTime={message.createdAt}
              title={formatFullDate(message.createdAt)}
            >
              {time}
            </time>
          </div>
        )}
        <MessageContent segments={message.content} />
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
