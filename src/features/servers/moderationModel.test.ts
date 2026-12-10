import { describe, expect, it } from 'vitest';
import { Permission } from '../../lib/permissions';
import {
  canManageRole,
  getOverrideState,
  moderationActions,
  setOverrideState,
} from './moderationModel';

describe('hierarquia e moderação', () => {
  const actor = { id: 'a', isOwner: false, highestPosition: 3 };
  it('exige cargo estritamente inferior e permissão, exceto para o dono', () => {
    expect(canManageRole(actor, 2, true)).toBe(true);
    expect(canManageRole(actor, 3, true)).toBe(false);
    expect(canManageRole(actor, 2, false)).toBe(false);
    expect(canManageRole({ ...actor, isOwner: true }, 100, false)).toBe(true);
  });
  it('filtra ações pela hierarquia e pelos bits', () => {
    const target = { id: 'b', isOwner: false, highestPosition: 2 };
    expect(moderationActions(actor, target, Permission.KICK_MEMBERS)).toEqual({
      timeout: false,
      kick: true,
      ban: false,
    });
    expect(
      moderationActions(actor, { ...target, highestPosition: 3 }, Permission.BAN_MEMBERS).ban,
    ).toBe(false);
    expect(moderationActions(actor, { ...target, isOwner: true }, Permission.BAN_MEMBERS).ban).toBe(
      false,
    );
    expect(moderationActions(actor, actor, Permission.BAN_MEMBERS).ban).toBe(false);
  });
});

describe('sobrescritas', () => {
  it('alterna estados sem alterar outros bits', () => {
    let masks = setOverrideState(2, 4, 1, 'deny');
    expect(masks).toEqual({ allow: 2, deny: 5 });
    expect(getOverrideState(masks.allow, masks.deny, 1)).toBe('deny');
    masks = setOverrideState(masks.allow, masks.deny, 1, 'allow');
    expect(masks).toEqual({ allow: 3, deny: 4 });
    expect(getOverrideState(masks.allow, masks.deny, 1)).toBe('allow');
    masks = setOverrideState(masks.allow, masks.deny, 1, 'inherit');
    expect(masks).toEqual({ allow: 2, deny: 4 });
    expect(getOverrideState(masks.allow, masks.deny, 1)).toBe('inherit');
  });
});
