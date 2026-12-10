import { Permission } from '../../lib/permissions';

export interface HierarchyMember {
  id: string;
  isOwner: boolean;
  highestPosition: number;
}

export function canManageRole(actor: HierarchyMember, rolePosition: number, canManage: boolean) {
  return actor.isOwner || (canManage && actor.highestPosition > rolePosition);
}

export function moderationActions(actor: HierarchyMember, target: HierarchyMember, mask: number) {
  const allowed =
    actor.id !== target.id &&
    !target.isOwner &&
    (actor.isOwner || actor.highestPosition > target.highestPosition);
  return {
    timeout: allowed && (mask & Permission.MODERATE_MEMBERS) !== 0,
    kick: allowed && (mask & Permission.KICK_MEMBERS) !== 0,
    ban: allowed && (mask & Permission.BAN_MEMBERS) !== 0,
  };
}

export type OverrideState = 'deny' | 'inherit' | 'allow';

export function getOverrideState(allow: number, deny: number, bit: number): OverrideState {
  if ((allow & bit) !== 0) return 'allow';
  if ((deny & bit) !== 0) return 'deny';
  return 'inherit';
}

export function setOverrideState(allow: number, deny: number, bit: number, state: OverrideState) {
  return {
    allow: (allow & ~bit) | (state === 'allow' ? bit : 0),
    deny: (deny & ~bit) | (state === 'deny' ? bit : 0),
  };
}
