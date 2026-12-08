import { describe, expect, it } from 'vitest';
import type { Message } from '../../types/domain';
import { buildFeed, formatDayLabel } from './format';

function msg(id: string, authorId: string, iso: string, extra: Partial<Message> = {}): Message {
  return { id, authorId, createdAt: iso, content: [{ type: 'text', text: id }], ...extra };
}

describe('buildFeed', () => {
  const now = new Date(2026, 11, 8, 15, 0);

  it('agrupa mensagens do mesmo autor em até 7 minutos', () => {
    const feed = buildFeed(
      [
        msg('a', 'u1', new Date(2026, 11, 8, 14, 0).toISOString()),
        msg('b', 'u1', new Date(2026, 11, 8, 14, 5).toISOString()),
        msg('c', 'u1', new Date(2026, 11, 8, 14, 20).toISOString()),
        msg('d', 'u2', new Date(2026, 11, 8, 14, 21).toISOString()),
      ],
      now,
    );
    const grouped = feed.flatMap((i) => (i.kind === 'message' ? [i.grouped] : []));
    expect(grouped).toEqual([false, true, false, false]);
  });

  it('insere separador quando o dia muda e não agrupa através dele', () => {
    const feed = buildFeed(
      [
        msg('a', 'u1', new Date(2026, 11, 7, 23, 58).toISOString()),
        msg('b', 'u1', new Date(2026, 11, 8, 0, 1).toISOString()),
      ],
      now,
    );
    expect(feed.map((i) => i.kind)).toEqual(['day', 'message', 'day', 'message']);
    expect(feed[3]).toMatchObject({ kind: 'message', grouped: false });
  });

  it('resposta sempre começa um novo grupo', () => {
    const feed = buildFeed(
      [
        msg('a', 'u1', new Date(2026, 11, 8, 14, 0).toISOString()),
        msg('b', 'u1', new Date(2026, 11, 8, 14, 1).toISOString(), {
          replyTo: { authorId: 'u2', excerpt: 'oi' },
        }),
      ],
      now,
    );
    expect(feed[2]).toMatchObject({ kind: 'message', grouped: false });
  });
});

describe('formatDayLabel', () => {
  const now = new Date(2026, 11, 8, 15, 0);
  it('usa Hoje e Ontem', () => {
    expect(formatDayLabel(new Date(2026, 11, 8, 9).toISOString(), now)).toMatch(
      /^Hoje · 08 de dezembro$/,
    );
    expect(formatDayLabel(new Date(2026, 11, 7, 9).toISOString(), now)).toMatch(
      /^Ontem · 07 de dezembro$/,
    );
  });
});
