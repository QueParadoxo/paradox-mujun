import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { hasPermission, type PermissionName } from '../../lib/permissions';
import { useUserId } from '../auth/useAuth';
import {
  fetchInvitePreview,
  fetchMyServers,
  fetchServerMembers,
  fetchServerPermissions,
  fetchServerStructure,
} from './serverApi';

export const serverKeys = {
  all: (userId: string | null) => ['servers', userId] as const,
  mine: (userId: string | null) => ['servers', userId, 'mine'] as const,
  structure: (userId: string | null, serverId: string) =>
    ['servers', userId, serverId, 'structure'] as const,
  members: (userId: string | null, serverId: string) =>
    ['servers', userId, serverId, 'members'] as const,
  permissions: (userId: string | null, serverId: string) =>
    ['servers', userId, serverId, 'permissions'] as const,
  invite: (userId: string | null, code: string) => ['invite', userId, code] as const,
};

export function useMyServers() {
  const userId = useUserId();
  return useQuery({
    queryKey: serverKeys.mine(userId),
    queryFn: () => fetchMyServers(userId as string),
    enabled: userId !== null,
  });
}

export function useServerStructure(serverId: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: serverKeys.structure(userId, serverId ?? ''),
    queryFn: () => fetchServerStructure(serverId as string),
    enabled: userId !== null && Boolean(serverId),
  });
}

export function useServerMembers(serverId: string | undefined, ownerId: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: serverKeys.members(userId, serverId ?? ''),
    queryFn: () => fetchServerMembers(serverId as string, ownerId as string),
    enabled: userId !== null && Boolean(serverId) && Boolean(ownerId),
  });
}

/** Permissões do usuário no servidor (só para esconder botões; o RLS é quem garante). */
export function useServerPermissions(serverId: string | undefined) {
  const userId = useUserId();
  const query = useQuery({
    queryKey: serverKeys.permissions(userId, serverId ?? ''),
    queryFn: () => fetchServerPermissions(serverId as string, userId as string),
    enabled: userId !== null && Boolean(serverId),
  });
  const mask = query.data ?? 0;
  const can = useCallback((name: PermissionName) => hasPermission(mask, name), [mask]);
  return { can, loaded: query.isSuccess };
}

export function useInvitePreview(code: string | null) {
  const userId = useUserId();
  return useQuery({
    queryKey: serverKeys.invite(userId, code ?? ''),
    queryFn: () => fetchInvitePreview(code as string),
    enabled: userId !== null && Boolean(code),
    staleTime: 0,
  });
}

/** Atalhos para recarregar dados depois de uma mudança. */
export function useServerInvalidation() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return {
    servers: () => queryClient.invalidateQueries({ queryKey: serverKeys.mine(userId) }),
    structure: (serverId: string) =>
      queryClient.invalidateQueries({ queryKey: serverKeys.structure(userId, serverId) }),
    members: (serverId: string) =>
      queryClient.invalidateQueries({ queryKey: serverKeys.members(userId, serverId) }),
    /** Esquece tudo do servidor (depois de sair ou excluir). */
    forget: (serverId: string) =>
      queryClient.removeQueries({ queryKey: ['servers', userId, serverId] }),
  };
}
