import { useState } from 'react';
import type { MessageSegment } from '../../types/domain';
import { useUserLookup } from '../profile/useCurrentUser';

/**
 * Renderiza segmentos já estruturados, sem HTML cru (nada de innerHTML).
 * O parser seguro de Markdown (GFM + spoiler + menções) entra no Lote 4.
 */
type InlineMessageSegment = Exclude<MessageSegment, { type: 'codeblock' }>;

export function MessageContent({ segments }: { segments: MessageSegment[] }) {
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
            <InlineSegment key={i} segment={segment} />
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

function InlineSegment({ segment }: { segment: InlineMessageSegment }) {
  switch (segment.type) {
    case 'text':
      return <>{segment.text}</>;
    case 'bold':
      return <strong>{segment.text}</strong>;
    case 'code':
      return <code className="inline-code">{segment.text}</code>;
    case 'mention':
      return <Mention userId={segment.userId} />;
    case 'spoiler':
      return <Spoiler text={segment.text} />;
  }
}

function Mention({ userId }: { userId: string }) {
  const getUser = useUserLookup();
  return <span className="mention">@{getUser(userId).displayName}</span>;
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
