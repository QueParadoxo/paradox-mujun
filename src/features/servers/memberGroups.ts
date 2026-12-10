import type { PresenceStatus } from '../../types/domain';
import type { ServerMember } from './serverModel';

export interface MemberGroup {
  key: string;
  label: string;
  list: ServerMember[];
  offline?: boolean;
}
const byName = (a: ServerMember, b: ServerMember) =>
  a.user.displayName.localeCompare(b.user.displayName, 'pt-BR');

export function groupMembers(
  members: ServerMember[],
  online: Record<string, PresenceStatus>,
): MemberGroup[] {
  const owner: MemberGroup = { key: 'owner', label: 'Dono', list: [] };
  const offline: MemberGroup = { key: 'offline', label: 'Offline', list: [], offline: true };
  const roleGroups = new Map<string, MemberGroup & { position: number }>();
  for (const member of members) {
    const status = online[member.user.id];
    if (!status || status === 'offline') {
      offline.list.push(member);
      continue;
    }
    if (member.isOwner) {
      owner.list.push(member);
      continue;
    }
    const role = member.roles
      .filter((item) => item.is_hoisted && !('is_everyone' in item && item.is_everyone))
      .reduce<(typeof member.roles)[number] | undefined>(
        (top, item) => (!top || item.position > top.position ? item : top),
        undefined,
      );
    const id = role?.id ?? 'no-role';
    const group = roleGroups.get(id) ?? {
      key: `role:${id}`,
      label: role?.name ?? 'Online',
      list: [],
      position: role?.position ?? -1,
    };
    group.list.push(member);
    roleGroups.set(id, group);
  }
  const groups = [
    owner,
    ...[...roleGroups.values()].sort(
      (a, b) =>
        b.position - a.position ||
        a.label.localeCompare(b.label, 'pt-BR') ||
        a.key.localeCompare(b.key),
    ),
    offline,
  ];
  for (const group of groups) group.list.sort(byName);
  return groups.filter((group) => group.list.length > 0);
}
