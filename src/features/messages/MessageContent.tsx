import { useState } from 'react';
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
      return <>{segment.text}</>;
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
