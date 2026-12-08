import { describe, expect, it } from 'vitest';
import type { CategoryRow, ChannelRow } from '../../types/database';
import { buildStructure, firstTextChannel, nextPosition, serverInitials } from './serverModel';

const cat = (id: string, name: string, position: number): CategoryRow => ({
  id,
  server_id: 's',
  name,
  position,
  created_at: '',
  updated_at: '',
});

const ch = (
  id: string,
  category_id: string | null,
  type: 'text' | 'voice',
  position: number,
): ChannelRow => ({
  id,
  server_id: 's',
  category_id,
  name: id,
  type,
  topic: '',
  position,
  slowmode_seconds: 0,
  is_private: false,
  last_message_at: '',
  created_at: '',
  updated_at: '',
});

describe('buildStructure', () => {
  it('agrupa por categoria, ordena por posição e põe texto antes de voz', () => {
    const s = buildStructure(
      [cat('voz', 'Canais de Voz', 1), cat('texto', 'Canais de Texto', 0)],
      [
        ch('geral-voz', 'voz', 'voice', 0),
        ch('regras', 'texto', 'text', 1),
        ch('geral', 'texto', 'text', 0),
        ch('sala', 'texto', 'voice', 0),
        ch('solto', null, 'text', 0),
      ],
    );
    expect(s.categories.map((c) => c.id)).toEqual(['texto', 'voz']);
    expect(s.categories[0]?.channels.map((c) => c.id)).toEqual(['geral', 'regras', 'sala']);
    expect(s.uncategorized.map((c) => c.id)).toEqual(['solto']);
    expect(s.channels.map((c) => c.id)).toEqual(['solto', 'geral', 'regras', 'sala', 'geral-voz']);
    expect(firstTextChannel(s)?.id).toBe('solto');
  });

  it('servidor sem canal de texto não tem primeiro canal', () => {
    const s = buildStructure([], [ch('voz', null, 'voice', 0)]);
    expect(firstTextChannel(s)).toBeUndefined();
  });
});

describe('utilitários', () => {
  it('nextPosition vai para o fim da lista', () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([{ position: 0 }, { position: 4 }])).toBe(5);
  });

  it('serverInitials usa até 3 iniciais', () => {
    expect(serverInitials('Clube de Dev')).toBe('CDD');
    expect(serverInitials('Mujun')).toBe('M');
    expect(serverInitials('Laboratório Mujun')).toBe('LM');
  });
});
