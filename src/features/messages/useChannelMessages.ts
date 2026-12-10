import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import { FriendlyError, friendlyDataError, logSupabaseError } from '../../lib/errors';
import { findInOlderPages } from './findInOlderPages';
import type { MessageRow } from '../../types/database';
import {
  applyMessageEvent,
  createTypingThrottle,
  mergeMessages,
  type ChatMessage,
} from './messageModel';

const PAGE = 50;
function fail(context: string, error: unknown): never {
  logSupabaseError(context, error);
  throw new FriendlyError(friendlyDataError(error));
}
async function page(
  channelId: string,
  kind: 'channel' | 'dm',
  cursor?: ChatMessage,
): Promise<MessageRow[]> {
  let q = getSupabase()
    .from('messages')
    .select('*')
    .eq(kind === 'dm' ? 'dm_channel_id' : 'channel_id', channelId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE);
  if (cursor)
    q = q.or(
      `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`,
    );
  const { data, error } = await q;
  if (error) fail('messages.select', error);
  return data;
}
export function useChannelMessages(
  channelId: string,
  userId: string,
  kind: 'channel' | 'dm' = 'channel',
) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [typing, setTyping] = useState<string[]>([]);
  const channelRef = useRef<ReturnType<ReturnType<typeof getSupabase>['channel']> | null>(null);
  const pendingEvents = useRef<MessageRow[]>([]);
  const initialized = useRef(false);
  const cursor = useRef<ChatMessage | undefined>(undefined);
  const loadingPage = useRef(false);
  useEffect(() => {
    let active = true;
    const db = getSupabase();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const channel = db
      .channel(`room:${kind}:${channelId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `${kind === 'dm' ? 'dm_channel_id' : 'channel_id'}=eq.${channelId}`,
        },
        ({ new: row }) => {
          if (!active) return;
          const message = row as MessageRow;
          if (!initialized.current) pendingEvents.current.push(message);
          setMessages((old) => applyMessageEvent(old, message));
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `${kind === 'dm' ? 'dm_channel_id' : 'channel_id'}=eq.${channelId}`,
        },
        ({ new: row }) => {
          if (!active) return;
          const message = row as MessageRow;
          if (!initialized.current) pendingEvents.current.push(message);
          setMessages((old) =>
            old.some((m) => m.id === message.id) ? applyMessageEvent(old, message) : old,
          );
        },
      )
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const id = payload?.userId;
        if (typeof id !== 'string' || id === userId) return;
        setTyping((old) => (old.includes(id) ? old : [...old, id]));
        clearTimeout(timers.get(id));
        timers.set(
          id,
          setTimeout(() => {
            setTyping((old) => old.filter((v) => v !== id));
            timers.delete(id);
          }, 5000),
        );
      })
      .subscribe((status, err) => {
        if (err) logSupabaseError(`realtime.messages.${status}`, err);
      });
    channelRef.current = channel;
    void page(channelId, kind)
      .then((rows) => {
        if (!active) return;
        cursor.current = rows.at(-1);
        setHasMore(rows.length === PAGE);
        setMessages((old) =>
          pendingEvents.current.reduce(
            (all, event) => applyMessageEvent(all, event),
            mergeMessages(rows, old),
          ),
        );
        pendingEvents.current = [];
        initialized.current = true;
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (active) {
          setError(e instanceof Error ? e.message : 'Não foi possível carregar mensagens.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
      for (const timer of timers.values()) clearTimeout(timer);
      channelRef.current = null;
      void db.removeChannel(channel);
    };
  }, [channelId, userId, kind]);
  const loadOlder = useCallback(async () => {
    if (!hasMore || loadingPage.current || !cursor.current) return;
    loadingPage.current = true;
    try {
      const rows = await page(channelId, kind, cursor.current);
      cursor.current = rows.at(-1) ?? cursor.current;
      setHasMore(rows.length === PAGE);
      setMessages((old) => mergeMessages(rows, old));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar mensagens.');
    } finally {
      loadingPage.current = false;
    }
  }, [channelId, hasMore, kind]);
  const loadThrough = useCallback(
    async (id: string): Promise<boolean> => {
      if (loadingPage.current) {
        setError('Aguarde o carregamento das mensagens e tente novamente.');
        return false;
      }
      loadingPage.current = true;
      try {
        const { data: target, error: targetError } = await getSupabase()
          .from('messages')
          .select('id')
          .eq(kind === 'dm' ? 'dm_channel_id' : 'channel_id', channelId)
          .eq('id', id)
          .is('deleted_at', null)
          .maybeSingle();
        if (targetError) fail('messages.reply.select', targetError);
        if (!target) {
          setError('A mensagem citada foi apagada ou não está disponível.');
          return false;
        }
        if (cursor.current) {
          const found = await findInOlderPages(id, async () => {
            const rows = await page(channelId, kind, cursor.current);
            cursor.current = rows.at(-1) ?? cursor.current;
            const more = rows.length === PAGE;
            setHasMore(more);
            setMessages((old) => mergeMessages(rows, old));
            return { rows, hasMore: more };
          });
          if (found) return true;
        }
        setError('Não foi possível localizar a mensagem citada.');
        return false;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Não foi possível carregar a mensagem citada.');
        return false;
      } finally {
        loadingPage.current = false;
      }
    },
    [channelId, kind],
  );
  const sendRow = useCallback(
    async (
      m: ChatMessage,
      mentions?: { userIds: string[]; roleIds: string[]; everyone: boolean },
    ) => {
      setMessages((old) => mergeMessages(old, [{ ...m, delivery: 'sending' }]));
      const { error: err } = await getSupabase()
        .from('messages')
        .insert({
          id: m.id,
          ...(kind === 'dm' ? { dm_channel_id: channelId } : { channel_id: channelId }),
          author_id: userId,
          content: m.content,
          reply_to_message_id: m.reply_to_message_id,
          mentions_everyone: mentions?.everyone ?? m.mentions_everyone,
        });
      if (err) {
        logSupabaseError('messages.insert', err);
        setError(friendlyDataError(err));
        setMessages((old) =>
          old.map((item) =>
            item.id === m.id && item.delivery ? { ...item, delivery: 'failed' } : item,
          ),
        );
        return false;
      } else {
        if (mentions && (mentions.userIds.length || mentions.roleIds.length)) {
          const entries = [
            ...mentions.userIds.map((id) => ({
              message_id: m.id,
              mentioned_user_id: id,
              mentioned_role_id: null,
            })),
            ...mentions.roleIds.map((id) => ({
              message_id: m.id,
              mentioned_user_id: null,
              mentioned_role_id: id,
            })),
          ];
          const { error: mentionError } = await getSupabase()
            .from('message_mentions')
            .insert(entries);
          if (mentionError) {
            logSupabaseError('message_mentions.insert', mentionError);
            setError(friendlyDataError(mentionError));
          } else
            void channelRef.current?.send({
              type: 'broadcast',
              event: 'mentions-changed',
              payload: { messageId: m.id },
            });
        }
        setMessages((old) =>
          old.map((item) =>
            item.id === m.id && item.delivery ? { ...item, delivery: undefined } : item,
          ),
        );
        return true;
      }
    },
    [channelId, userId, kind],
  );
  const send = useCallback(
    async (
      content: string,
      reply: string | null,
      mentions?: { userIds: string[]; roleIds: string[]; everyone: boolean },
    ) => {
      const now = new Date().toISOString();
      const message: ChatMessage = {
        id: crypto.randomUUID(),
        channel_id: kind === 'channel' ? channelId : null,
        dm_channel_id: kind === 'dm' ? channelId : null,
        author_id: userId,
        reply_to_message_id: reply,
        content,
        is_pinned: false,
        pinned_by: null,
        pinned_at: null,
        mentions_everyone: mentions?.everyone ?? false,
        edited_at: null,
        deleted_at: null,
        created_at: now,
        updated_at: now,
      };
      return (await sendRow(message, mentions)) ? message.id : null;
    },
    [channelId, userId, kind, sendRow],
  );
  const update = useCallback(
    async (
      id: string,
      patch: {
        content?: string;
        deleted_at?: string;
        is_pinned?: boolean;
        mentions_everyone?: boolean;
      },
    ) => {
      const { data, error: err } = await getSupabase()
        .from('messages')
        .update(patch)
        .eq('id', id)
        .eq(kind === 'dm' ? 'dm_channel_id' : 'channel_id', channelId)
        .select('*');
      if (err) {
        logSupabaseError('messages.update', err);
        setError(friendlyDataError(err));
        return false;
      }
      if (!data.length) {
        setError('Você não tem permissão para alterar esta mensagem.');
        return false;
      }
      setMessages((old) => applyMessageEvent(old, data[0]!));
      return true;
    },
    [channelId, kind],
  );
  const throttle = useRef<() => void>(() => {});
  useEffect(() => {
    throttle.current = createTypingThrottle(() => {
      void channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { userId } });
    });
  }, [userId]);
  const announceTyping = useCallback(() => throttle.current(), []);
  return {
    messages,
    hasMore,
    loading,
    error,
    typing,
    loadOlder,
    loadThrough,
    send,
    retry: sendRow,
    update,
    announceTyping,
  };
}
