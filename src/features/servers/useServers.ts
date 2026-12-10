import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { hasPermission, type PermissionName } from '../../lib/permissions';
import { getSupabase } from '../../lib/supabase';
import { logSupabaseError } from '../../lib/errors';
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
  const client = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const db = getSupabase();
    const refresh = () => {
      void client.invalidateQueries({ queryKey: serverKeys.mine(userId) });
    };
    const channel = db
      .channel(`my-memberships:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'server_members',
          filter: `user_id=eq.${userId}`,
        },
        refresh,
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'server_members',
          filter: `user_id=eq.${userId}`,
        },
        refresh,
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'server_members' },
        refresh,
      )
      .subscribe((status, error) => {
        if (error) logSupabaseError(`realtime.memberships.${status}`, error);
      });
    return () => {
      void db.removeChannel(channel);
    };
  }, [client, userId]);
  return useQuery({
    queryKey: serverKeys.mine(userId),
    queryFn: () => fetchMyServers(userId as string),
    enabled: userId !== null,
    refetchInterval: 30000,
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

/** Atualiza os dados visíveis quando a hierarquia ou os vínculos mudam. */
export function useServerRealtime(serverId: string | undefined) {
  const userId = useUserId();
  const client = useQueryClient();
  useEffect(() => {
    if (!serverId || !userId) return;
    const db = getSupabase();
    const refresh = () => {
      void client.invalidateQueries({ queryKey: ['servers', userId, serverId] });
      void client.invalidateQueries({ queryKey: serverKeys.mine(userId) });
      void client.invalidateQueries({ queryKey: ['channel-permissions', userId] });
      void client.invalidateQueries({ queryKey: ['management-roles', userId, serverId] });
    };
    const channel = db
      .channel(`server:${serverId}`, { config: { broadcast: { self: true } } })
      .on('broadcast', { event: 'permissions-changed' }, refresh)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'roles', filter: `server_id=eq.${serverId}` },
        refresh,
      )
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'roles' }, refresh)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'member_roles', filter: `server_id=eq.${serverId}` },
        refresh,
      )
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'member_roles' }, refresh)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'server_members',
          filter: `server_id=eq.${serverId}`,
        },
        refresh,
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'server_members' },
        refresh,
      )
      .subscribe((status, error) => {
        if (error) logSupabaseError(`realtime.server.${status}`, error);
      });
    const onFocus = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      void db.removeChannel(channel);
    };
  }, [client, serverId, userId]);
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
