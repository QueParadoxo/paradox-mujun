import type { DbUserStatus, ProfileRow } from '../../types/database';
import type { PresenceStatus, User } from '../../types/domain';

/** `invisible` aparece como offline para os outros (e no próprio painel). */
export function presenceFromDb(status: DbUserStatus): PresenceStatus {
  return status === 'invisible' ? 'offline' : status;
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.charAt(0) ?? '';
  const second = words.length > 1 ? (words[words.length - 1]?.charAt(0) ?? '') : '';
  return (first + second).toUpperCase() || '?';
}

export function customStatusOf(
  profile: Pick<ProfileRow, 'custom_status_emoji' | 'custom_status_text'>,
): string | undefined {
  const text = [profile.custom_status_emoji?.trim(), profile.custom_status_text?.trim()]
    .filter(Boolean)
    .join(' ');
  return text || undefined;
}

/** Converte o profile do banco no `User` que os componentes de tela usam. */
export function profileToUser(profile: ProfileRow): User {
  return {
    id: profile.id,
    displayName: profile.display_name,
    username: profile.username,
    initials: initialsOf(profile.display_name || profile.username),
    status: presenceFromDb(profile.status_preference),
    customStatus: customStatusOf(profile),
    avatarStyle: 'gradient',
    avatarUrl: profile.avatar_url ?? undefined,
  };
}

/** Enquanto o perfil carrega: nada da conta anterior nem dos dados fictícios. */
export const LOADING_USER: User = {
  id: 'loading',
  displayName: 'Carregando…',
  username: '…',
  initials: '',
  status: 'offline',
  avatarStyle: 'neutral',
};
