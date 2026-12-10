import { describe, expect, it } from 'vitest';
import type { Role, User } from '../../types/domain';
import type { ServerMember } from './serverModel';
import { groupMembers } from './memberGroups';
const role = (id: string, position: number): Role => ({
  id,
  name: id,
  position,
  color: null,
  is_hoisted: true,
});
const member = (id: string, roles: Role[], isOwner = false): ServerMember => ({
  user: {
    id,
    displayName: id,
    username: id,
    initials: id,
    avatarStyle: 'neutral',
    status: 'online',
  } as User,
  roles,
  isOwner,
  joinedAt: '',
  timedOutUntil: null,
});
describe('grupos da lista de membros', () => {
  it('agrupa membros online pelo cargo mais alto e deixa offline por último', () => {
    const groups = groupMembers(
      [
        member('Baixo', [role('Membro', 1)]),
        member('Dono', [role('Membro', 1)], true),
        member('Alto', [role('Membro', 1), role('Moderador', 5)]),
        member('Ausente', [role('Moderador', 5)]),
        member('Desconectado', [role('Moderador', 5)]),
      ],
      { Baixo: 'online', Dono: 'online', Alto: 'dnd', Ausente: 'idle' },
    );
    expect(groups.map((g) => [g.label, g.list.map((m) => m.user.id)])).toEqual([
      ['Dono', ['Dono']],
      ['Moderador', ['Alto', 'Ausente']],
      ['Membro', ['Baixo']],
      ['Offline', ['Desconectado']],
    ]);
    expect(groups.at(-1)?.offline).toBe(true);
  });
  it('reúne membros sem cargo separado em Online', () => {
    const hidden = { ...role('Cargo', 2), is_hoisted: false };
    expect(groupMembers([member('Pessoa', [hidden])], { Pessoa: 'online' })[0]?.label).toBe(
      'Online',
    );
  });
});
