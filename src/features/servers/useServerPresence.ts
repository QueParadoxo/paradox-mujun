import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import { logSupabaseError } from '../../lib/errors';
import { useMyProfile } from '../profile/useProfile';
import type { PresenceStatus } from '../../types/domain';

export function useServerPresence(serverId: string | undefined, userId: string | null) {
  const [online, setOnline] = useState<Record<string, PresenceStatus>>({});
  const { data: profile } = useMyProfile();
  useEffect(() => {
    if (!serverId || !userId || !profile) return;
    let active = true;
    const db = getSupabase();
    const channel = db.channel(`presence:server:${serverId}`, {
      config: { presence: { key: userId } },
    });
    channel
      .on('presence', { event: 'sync' }, () => {
        if (!active) return;
        const result: Record<string, PresenceStatus> = {};
        for (const [id, entries] of Object.entries(
          channel.presenceState<{ status: PresenceStatus }>(),
        )) {
          const status = entries.find((entry) =>
            ['online', 'idle', 'dnd'].includes(entry.status),
          )?.status;
          if (status) result[id] = status;
        }
        setOnline(result);
      })
      .subscribe((status, err) => {
        if (err) logSupabaseError(`realtime.presence.${status}`, err);
        if (active && status === 'SUBSCRIBED' && profile.status_preference !== 'invisible') {
          void channel.track({ status: profile.status_preference });
        }
      });
    return () => {
      active = false;
      void db.removeChannel(channel);
    };
  }, [serverId, userId, profile]);
  return online;
}
