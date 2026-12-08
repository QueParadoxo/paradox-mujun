import { useCallback, useMemo } from 'react';
import { CURRENT_USER_ID, getUser } from '../../mocks/data';
import type { User } from '../../types/domain';
import { LOADING_USER, profileToUser } from './profileMapping';
import { useMyProfile } from './useProfile';

/** Usuário logado no formato de tela (dados reais do profile). */
export function useCurrentUser(): User {
  const { data } = useMyProfile();
  return useMemo(() => (data ? profileToUser(data) : LOADING_USER), [data]);
}

/**
 * Busca de usuários para as telas que ainda usam dados fictícios (Lote 1B):
 * o "eu" dos mocks vira o usuário logado de verdade.
 */
export function useUserLookup(users?: readonly User[]): (userId: string) => User {
  const me = useCurrentUser();
  return useCallback(
    (userId: string) =>
      userId === CURRENT_USER_ID || userId === me.id
        ? me
        : (users?.find((user) => user.id === userId) ?? getUser(userId)),
    [me, users],
  );
}
