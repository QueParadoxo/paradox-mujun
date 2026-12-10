import { describe, expect, it } from 'vitest';
import {
  aggregateReactions,
  attachmentPath,
  extractMentions,
  sanitizeFilename,
} from './messageExtras';

describe('dados adicionais de mensagens', () => {
  it('agrega contagem, usuários e reação própria', () => {
    const rows = [
      { message_id: 'm', user_id: 'a', emoji: '👍', created_at: '' },
      { message_id: 'm', user_id: 'b', emoji: '👍', created_at: '' },
    ];
    expect(aggregateReactions(rows, 'b')).toEqual([
      { emoji: '👍', count: 2, mine: true, userIds: ['a', 'b'] },
    ]);
  });
  it('limpa nomes e monta o caminho do bucket', () => {
    expect(sanitizeFilename('../Fóto / 1.png')).toBe('Foto-1.png');
    expect(attachmentPath('channel', 'destino', 'uuid', 'Olá mundo.png')).toBe(
      'channel/destino/uuid-Ola-mundo.png',
    );
    expect(attachmentPath('dm', 'destino', 'uuid', '...')).toBe('dm/destino/uuid-arquivo');
  });
  it('extrai menções reais e respeita a permissão global', () => {
    const user = {
      id: 'b',
      username: 'teste_b',
      displayName: 'Teste B',
      initials: 'TB',
      status: 'offline' as const,
      avatarStyle: 'neutral' as const,
    };
    const role = { id: 'r', name: 'mod', color: null, position: 1 };
    expect(extractMentions('@teste_b @mod @everyone @teste_b', [user], [role], false)).toEqual({
      userIds: ['b'],
      roleIds: ['r'],
      everyone: false,
    });
    expect(extractMentions('@here', [], [], true).everyone).toBe(true);
  });
});
