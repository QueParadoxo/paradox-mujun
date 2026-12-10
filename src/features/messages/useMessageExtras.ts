import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import { friendlyDataError, logSupabaseError } from '../../lib/errors';
import type { MessageRow } from '../../types/database';
import type { AttachmentRow, MentionRow, ReactionRow } from './messageExtras';

export function useMessageExtras(
  kind: 'channel' | 'dm',
  channelId: string,
  userId: string,
  ids: string[],
) {
  const [reactions, setReactions] = useState<ReactionRow[]>([]);
  const [attachments, setAttachments] = useState<AttachmentRow[]>([]);
  const [mentions, setMentions] = useState<MentionRow[]>([]);
  const [pinned, setPinned] = useState<MessageRow[]>([]);
  const [error, setError] = useState('');
  const key = ids.join(',');
  const idsRef = useRef<string[]>([]);
  const refreshSequence = useRef(0);
  useEffect(() => {
    idsRef.current = key ? key.split(',') : [];
  }, [key]);
  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    const db = getSupabase();
    const current = idsRef.current;
    const [r, a, m, p] = await Promise.all([
      current.length
        ? db.from('reactions').select('*').in('message_id', current)
        : Promise.resolve({ data: [], error: null }),
      current.length
        ? db.from('attachments').select('*').in('message_id', current)
        : Promise.resolve({ data: [], error: null }),
      current.length
        ? db.from('message_mentions').select('*').in('message_id', current)
        : Promise.resolve({ data: [], error: null }),
      db
        .from('messages')
        .select('*')
        .eq(kind === 'dm' ? 'dm_channel_id' : 'channel_id', channelId)
        .eq('is_pinned', true)
        .is('deleted_at', null)
        .order('pinned_at', { ascending: false }),
    ]);
    const err = r.error || a.error || m.error || p.error;
    if (sequence !== refreshSequence.current) return;
    if (err) {
      logSupabaseError('messages.extras.select', err);
      setError(friendlyDataError(err));
      return;
    }
    setReactions(r.data ?? []);
    setAttachments(a.data ?? []);
    setMentions(m.data ?? []);
    setPinned(p.data ?? []);
  }, [channelId, kind]);
  useEffect(() => {
    void refresh();
  }, [key, refresh]);
  useEffect(() => {
    const db = getSupabase();
    const onExtra = (payload: { new: Record<string, unknown>; old: Record<string, unknown> }) => {
      const messageId = payload.new.message_id ?? payload.old.message_id;
      if (typeof messageId === 'string' && idsRef.current.includes(messageId)) void refresh();
    };
    const channel = db
      .channel(`extras:${kind}:${channelId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions' }, onExtra)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attachments' }, onExtra)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `${kind === 'dm' ? 'dm_channel_id' : 'channel_id'}=eq.${channelId}`,
        },
        () => void refresh(),
      )
      .on('broadcast', { event: 'extras-changed' }, () => void refresh())
      .subscribe((status, err) => {
        if (err) logSupabaseError(`realtime.extras.${status}`, err);
      });
    return () => {
      refreshSequence.current += 1;
      void db.removeChannel(channel);
    };
  }, [channelId, kind, refresh, userId]);
  const notify = useCallback(async () => {
    const channel = getSupabase()
      .getChannels()
      .find((item) => item.topic === `realtime:extras:${kind}:${channelId}`);
    if (channel) await channel.send({ type: 'broadcast', event: 'extras-changed', payload: {} });
    await refresh();
  }, [kind, channelId, refresh]);
  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      const db = getSupabase();
      const existing = reactions.some(
        (r) => r.message_id === messageId && r.user_id === userId && r.emoji === emoji,
      );
      const result = existing
        ? await db
            .from('reactions')
            .delete()
            .eq('message_id', messageId)
            .eq('user_id', userId)
            .eq('emoji', emoji)
        : await db.from('reactions').insert({ message_id: messageId, user_id: userId, emoji });
      if (result.error) {
        logSupabaseError('reactions.toggle', result.error);
        setError(friendlyDataError(result.error));
        return;
      }
      await notify();
    },
    [reactions, userId, notify],
  );
  return { reactions, attachments, mentions, pinned, error, refresh, notify, toggleReaction };
}
