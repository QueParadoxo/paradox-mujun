import { describe, expect, it, vi } from 'vitest';
import {
  applyMessageEvent,
  createTypingThrottle,
  mergeMessages,
  type ChatMessage,
} from './messageModel';
const row = (id: string, content = id): ChatMessage => ({
  id,
  channel_id: 'c',
  dm_channel_id: null,
  author_id: 'a',
  reply_to_message_id: null,
  content,
  is_pinned: false,
  pinned_by: null,
  pinned_at: null,
  mentions_everyone: false,
  edited_at: null,
  deleted_at: null,
  created_at: `2026-01-01T00:00:0${id}.000Z`,
  updated_at: '2026-01-01T00:00:00.000Z',
});
describe('mensagens do canal', () => {
  it('une páginas em ordem sem repetir IDs', () => {
    expect(mergeMessages([row('2'), row('3')], [row('1'), row('2')]).map((m) => m.id)).toEqual([
      '1',
      '2',
      '3',
    ]);
  });
  it('aplica inserção, edição e exclusão', () => {
    const inserted = applyMessageEvent([row('1')], row('2'));
    const edited = applyMessageEvent(inserted, { ...row('1', 'editada'), edited_at: '2026-01-01' });
    expect(edited[0]?.content).toBe('editada');
    expect(
      applyMessageEvent(edited, { ...row('2'), deleted_at: '2026-01-02' }).map((m) => m.id),
    ).toEqual(['1']);
  });
  it('substitui mensagem otimista pelo eco sem duplicar', () => {
    const result = applyMessageEvent([{ ...row('1'), delivery: 'sending' }], row('1', 'servidor'));
    expect(result).toHaveLength(1);
    expect(result[0]?.delivery).toBeUndefined();
    expect(result[0]?.content).toBe('servidor');
  });
  it('limita os eventos de digitação a um a cada três segundos', () => {
    let now = 0;
    const send = vi.fn();
    const announce = createTypingThrottle(send, () => now);
    announce();
    now = 2999;
    announce();
    expect(send).toHaveBeenCalledTimes(1);
    now = 3000;
    announce();
    expect(send).toHaveBeenCalledTimes(2);
  });
});
