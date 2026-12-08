import type { FriendshipRow } from '../../types/database';
import type { PresenceStatus, User } from '../../types/domain';
export type FriendEntry = { relation: FriendshipRow; user: User };
export type DmEntry = { id: string; user: User; lastMessageAt: string };
export function splitFriends(
  entries: FriendEntry[],
  userId: string,
  presence: Record<string, PresenceStatus>,
) {
  const all = entries.filter((f) => f.relation.status === 'accepted');
  const online = all.filter((f) => presence[f.user.id] && presence[f.user.id] !== 'offline');
  const incoming = entries.filter(
    (f) => f.relation.status === 'pending' && f.relation.addressee_id === userId,
  );
  const outgoing = entries.filter(
    (f) => f.relation.status === 'pending' && f.relation.requester_id === userId,
  );
  const blocked = entries.filter(
    (f) => f.relation.status === 'blocked' && f.relation.blocked_by === userId,
  );
  return { all, online, incoming, outgoing, blocked, badge: incoming.length };
}
export function sortDms(dms: DmEntry[]): DmEntry[] {
  return [...dms].sort(
    (a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt) || a.id.localeCompare(b.id),
  );
}
