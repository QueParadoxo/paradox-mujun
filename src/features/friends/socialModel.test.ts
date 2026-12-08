import { describe, expect, it } from 'vitest';
import type { FriendshipRow } from '../../types/database';
import type { User } from '../../types/domain';
import { sortDms, splitFriends, type FriendEntry } from './socialModel';
const entry = (
  id: string,
  status: FriendshipRow['status'],
  requester: string,
  addressee: string,
  blockedBy: string | null = null,
): FriendEntry => ({
  relation: {
    id,
    status,
    requester_id: requester,
    addressee_id: addressee,
    blocked_by: blockedBy,
    pair_key: '',
    created_at: '',
    updated_at: '',
  },
  user: {
    id,
    displayName: id,
    username: id,
    initials: id,
    avatarStyle: 'neutral',
    status: 'offline',
  },
});
describe('abas de amizades', () => {
  it('separa amigos, presenças, pedidos recebidos e enviados, bloqueios e badge', () => {
    const entries = [
      entry('a', 'accepted', 'me', 'a'),
      entry('b', 'accepted', 'b', 'me'),
      entry('c', 'pending', 'c', 'me'),
      entry('d', 'pending', 'me', 'd'),
      entry('e', 'blocked', 'me', 'e', 'me'),
      entry('f', 'blocked', 'f', 'me', 'f'),
    ];
    const tabs = splitFriends(entries, 'me', { a: 'idle' });
    expect(tabs.all.map((e) => e.user.id)).toEqual(['a', 'b']);
    expect(tabs.online.map((e) => e.user.id)).toEqual(['a']);
    expect(tabs.incoming.map((e) => e.user.id)).toEqual(['c']);
    expect(tabs.outgoing.map((e) => e.user.id)).toEqual(['d']);
    expect(tabs.blocked.map((e) => e.user.id)).toEqual(['e']);
    expect(tabs.badge).toBe(1);
  });
  it('ordena DMs pela última mensagem', () => {
    const user = {
      id: 'x',
      displayName: 'x',
      username: 'x',
      initials: 'x',
      avatarStyle: 'neutral',
      status: 'offline',
    } as User;
    expect(
      sortDms([
        { id: 'a', user, lastMessageAt: '2025-01-01' },
        { id: 'b', user, lastMessageAt: '2026-01-01' },
      ]).map((d) => d.id),
    ).toEqual(['b', 'a']);
  });
});
