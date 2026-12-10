import { Children, useState, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { mentionStyle } from './mentionColors';
import { useThemeSettings } from '../settings/useThemeSettings';
import type { MentionSegment, MessageSegment, Role, User } from '../../types/domain';
import { useUserLookup } from '../profile/useCurrentUser';

/**
 * Renderiza segmentos já estruturados, sem HTML cru (nada de innerHTML).
 * O parser seguro de Markdown (GFM + spoiler + menções) entra no Lote 4.
 */
type InlineMessageSegment = Exclude<MessageSegment, { type: 'codeblock' }>;

interface MentionContext {
  roles: readonly Role[];
  users?: readonly User[];
}

export function MessageContent({
  segments,
  ...context
}: { segments: MessageSegment[] } & MentionContext) {
  const inline: InlineMessageSegment[] = [];
  const blocks: { key: number; language?: string; code: string }[] = [];
  segments.forEach((segment, i) => {
    if (segment.type === 'codeblock') {
      blocks.push({ key: i, language: segment.language, code: segment.code });
    } else {
      inline.push(segment);
    }
  });

  return (
    <>
      {inline.length > 0 && (
        <div className="msg-text">
          {inline.map((segment, i) => (
            <InlineSegment key={i} segment={segment} {...context} />
          ))}
        </div>
      )}
      {blocks.map((block) => (
        <figure key={block.key} className="code-block">
          {block.language && <figcaption className="code-lang">{block.language}</figcaption>}
          <pre tabIndex={0}>
            <code>{block.code}</code>
          </pre>
        </figure>
      ))}
    </>
  );
}

function InlineSegment({
  segment,
  roles,
  users,
}: { segment: InlineMessageSegment } & MentionContext) {
  switch (segment.type) {
    case 'text':
      return <MarkdownText text={segment.text} roles={roles} users={users} />;
    case 'bold':
      return <strong>{segment.text}</strong>;
    case 'code':
      return <code className="inline-code">{segment.text}</code>;
    case 'mention':
    case 'broadcast':
    case 'roleMention':
      return <Mention segment={segment} roles={roles} users={users} />;
    case 'spoiler':
      return <Spoiler text={segment.text} />;
  }
}

function MarkdownText({ text, roles, users }: { text: string } & MentionContext) {
  const names = [
    ...(users ?? []).map((user) => user.username),
    ...roles.map((role) => role.name.replace(/^@/, '')),
    'everyone',
    'here',
  ]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const namesPattern = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const tokens = new RegExp(`(\\|\\|[^|]+\\|\\||@(?:${namesPattern})(?=$|[\\s.,!?]))`, 'giu');
  const decorate = (children: ReactNode) =>
    Children.map(children, (child) => {
      if (typeof child !== 'string') return child;
      return child.split(tokens).map((part, index) => {
        if (part.startsWith('||') && part.endsWith('||'))
          return <Spoiler key={index} text={part.slice(2, -2)} />;
        if (part.startsWith('@')) {
          const name = part.slice(1).toLocaleLowerCase('pt-BR');
          const user = users?.find((item) => item.username.toLocaleLowerCase('pt-BR') === name);
          const role = roles.find(
            (item) =>
              item.name.replace(/^@/, '').toLocaleLowerCase('pt-BR') === name &&
              name !== 'everyone' &&
              name !== 'here',
          );
          const mention: MentionSegment | undefined = user
            ? { type: 'mention', userId: user.id }
            : role
              ? { type: 'roleMention', roleId: role.id }
              : name === 'everyone' || name === 'here'
                ? { type: 'broadcast', audience: name }
                : undefined;
          if (mention) return <Mention key={index} segment={mention} roles={roles} users={users} />;
        }
        return part;
      });
    });
  return (
    <Markdown
      skipHtml
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => <p>{decorate(children)}</p>,
        li: ({ children }) => <li>{decorate(children)}</li>,
        strong: ({ node, children }) =>
          text
            .slice(node?.position?.start.offset ?? 0, node?.position?.end.offset ?? 0)
            .startsWith('__') ? (
            <u>{decorate(children)}</u>
          ) : (
            <strong>{decorate(children)}</strong>
          ),
        em: ({ children }) => <em>{decorate(children)}</em>,
        del: ({ children }) => <del>{decorate(children)}</del>,
        code: ({ children, className }) =>
          className?.startsWith('language-') ? (
            <code className={className}>
              {String(children)
                .split(
                  /(\b(?:const|let|function|return|if|else|class|import|from|def|true|false|null)\b)/g,
                )
                .map((part, index) =>
                  /^(const|let|function|return|if|else|class|import|from|def|true|false|null)$/.test(
                    part,
                  ) ? (
                    <span className="code-keyword" key={index}>
                      {part}
                    </span>
                  ) : (
                    part
                  ),
                )}
            </code>
          ) : (
            <code className="inline-code">{children}</code>
          ),
        a: ({ href, children }) =>
          href && /^(https?:|mailto:)/i.test(href) ? (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ) : (
            <>{children}</>
          ),
      }}
    >
      {text}
    </Markdown>
  );
}

function Mention({ segment, roles, users }: { segment: MentionSegment } & MentionContext) {
  const getUser = useUserLookup(users);
  const { themeMode } = useThemeSettings();
  const label =
    segment.type === 'mention'
      ? getUser(segment.userId).displayName
      : segment.type === 'broadcast'
        ? segment.audience
        : (roles.find((r) => r.id === segment.roleId)?.name ?? 'cargo');
  return (
    <span className="mention" style={mentionStyle(segment, roles, themeMode)}>
      @{label}
    </span>
  );
}

function Spoiler({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);
  if (revealed) {
    return <span className="spoiler is-revealed">{text}</span>;
  }
  return (
    <button
      type="button"
      className="spoiler"
      aria-label="Spoiler oculto. Ativar para revelar"
      onClick={() => setRevealed(true)}
    >
      <span aria-hidden="true">{text}</span>
    </button>
  );
}
