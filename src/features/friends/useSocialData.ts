import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSupabase } from '../../lib/supabase';
import { logSupabaseError } from '../../lib/errors';
import { useUserId } from '../auth/useAuth';
import { useMyProfile } from '../profile/useProfile';
import type { PresenceStatus } from '../../types/domain';
import { fetchDms, fetchFriends } from './socialApi';
export const socialKeys = {
  friends: (id: string | null) => ['friends', id] as const,
  dms: (id: string | null) => ['dms', id] as const,
};
export function useSocialData() {
  const userId = useUserId();
  const client = useQueryClient();
  const friends = useQuery({
    queryKey: socialKeys.friends(userId),
    queryFn: () => fetchFriends(userId!),
    enabled: Boolean(userId),
    refetchInterval: 15000,
  });
  const dms = useQuery({
    queryKey: socialKeys.dms(userId),
    queryFn: () => fetchDms(userId!),
    enabled: Boolean(userId),
    refetchInterval: 15000,
  });
  useEffect(() => {
    if (!userId) return;
    const db = getSupabase();
    const invalidateFriends = () => {
      void client.invalidateQueries({ queryKey: socialKeys.friends(userId) });
    };
    const invalidateDms = () => {
      void client.invalidateQueries({ queryKey: socialKeys.dms(userId) });
    };
    const channel = db
      .channel(`social:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships', filter: `requester_id=eq.${userId}` },
        invalidateFriends,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships', filter: `addressee_id=eq.${userId}` },
        invalidateFriends,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dm_participants', filter: `user_id=eq.${userId}` },
        invalidateDms,
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'dm_channels' },
        invalidateDms,
      )
      .subscribe((status, error) => {
        if (error) logSupabaseError(`realtime.social.${status}`, error);
      });
    return () => {
      void db.removeChannel(channel);
    };
  }, [client, userId]);
  return { friends, dms };
}
export function useSocialPresence(ids: string[]) {
  const userId = useUserId();
  const { data: profile } = useMyProfile();
  const [state, setState] = useState<{
    owner: string | null;
    online: Record<string, PresenceStatus>;
  }>({ owner: null, online: {} });
  const idKey = useMemo(
    () =>
      [...new Set(ids)]
        .filter((id) => id !== userId)
        .sort()
        .join(','),
    [ids, userId],
  );
  useEffect(() => {
    if (!userId || !profile) return;
    let active = true;
    const db = getSupabase();
    const all = [userId, ...idKey.split(',').filter(Boolean)];
    const channels = all.map((id) => {
      const channel = db.channel(`presence:user:${id}`, { config: { presence: { key: userId } } });
      channel
        .on('presence', { event: 'sync' }, () => {
          if (!active) return;
          const entries = channel.presenceState<{ status: PresenceStatus }>()[id] ?? [];
          const status = entries.find((entry) =>
            ['online', 'idle', 'dnd'].includes(entry.status),
          )?.status;
          setState((old) => {
            const next = old.owner === userId ? { ...old.online } : {};
            if (status) next[id] = status;
            else delete next[id];
            return { owner: userId, online: next };
          });
        })
        .subscribe((status, error) => {
          if (error) logSupabaseError(`realtime.social_presence.${status}`, error);
          if (
            active &&
            id === userId &&
            status === 'SUBSCRIBED' &&
            profile.status_preference !== 'invisible'
          )
            void channel.track({ status: profile.status_preference });
        });
      return channel;
    });
    return () => {
      active = false;
      for (const channel of channels) void db.removeChannel(channel);
    };
  }, [idKey, userId, profile]);
  return state.owner === userId ? state.online : {};
}
