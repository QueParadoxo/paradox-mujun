import { describe, expect, it } from 'vitest';
import { contrastRatio, THEME_MODES } from '../../lib/theme';
import type { MentionSegment, Role } from '../../types/domain';
import { mentionsViewer, mentionStyle, roleColors } from './mentionColors';

const roles: Role[] = [
  { id: 'mod', name: 'Moderador', color: '#23885D', position: 2 },
  { id: 'guest', name: 'Visitante', color: null, position: 1 },
];

describe('menções e cargos', () => {
  const fixed: MentionSegment[] = [
    { type: 'mention', userId: 'ana' },
    { type: 'broadcast', audience: 'everyone' },
    { type: 'broadcast', audience: 'here' },
    { type: 'roleMention', roleId: 'guest' },
    { type: 'roleMention', roleId: 'removido' },
  ];
  for (const mode of THEME_MODES) {
    it('usa tokens fixos para menções sem tinta em ' + mode, () => {
      for (const segment of fixed) expect(mentionStyle(segment, roles, mode)).toBeUndefined();
      expect(mentionStyle({ type: 'roleMention', roleId: 'mod' }, roles, mode)).toMatchObject({
        '--role-ink': '#23885D',
        '--mention-text': 'var(--role-text)',
        '--mention-bg': 'color-mix(in srgb, var(--role-ink) 15%, transparent)',
      });
    });
    it('mantém AA nos fundos de texto e preserva a tinta do cargo em ' + mode, () => {
      for (const ink of ['#000000', '#FFFFFF', '#050F08', '#FAEAAA', '#23885D', '#777777']) {
        const colors = roleColors(ink, mode)!;
        expect(colors.ink).toBe(ink);
        expect(
          contrastRatio(colors.text, mode === 'light' ? '#FFFFFF' : '#000000'),
        ).toBeGreaterThanOrEqual(4.5);
      }
      const extreme = mode === 'light' ? '#FFFFFF' : '#000000';
      const corrected = roleColors(extreme, mode)!;
      const surface = mode === 'light' ? '#EAE4D7' : '#211B18';
      expect(corrected.text).not.toBe(extreme);
      expect(contrastRatio(corrected.text, surface)).toBeGreaterThanOrEqual(4.5);
      const readable = mode === 'light' ? '#182D25' : '#ACE5BB';
      expect(roleColors(readable, mode)?.text).toBe(readable);
    });
  }
  it('destaca o destinatário, qualquer transmissão e somente cargos atribuídos', () => {
    const matches = (s: MentionSegment) => mentionsViewer(s, 'ana', ['mod']);
    expect(matches({ type: 'mention', userId: 'ana' })).toBe(true);
    expect(matches({ type: 'mention', userId: 'u-me' })).toBe(true);
    expect(matches({ type: 'mention', userId: 'bia' })).toBe(false);
    expect(matches({ type: 'roleMention', roleId: 'mod' })).toBe(true);
    expect(matches({ type: 'roleMention', roleId: 'guest' })).toBe(false);
    expect(matches({ type: 'broadcast', audience: 'everyone' })).toBe(true);
    expect(matches({ type: 'broadcast', audience: 'here' })).toBe(true);
  });
});
