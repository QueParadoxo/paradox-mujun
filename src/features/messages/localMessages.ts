import { useSyncExternalStore } from 'react';
import { CURRENT_USER_ID } from '../../mocks/data';
import type { Message } from '../../types/domain';

/**
 * Mensagens enviadas nesta sessão (só em memória, Lote 0B).
 * No Lote 1 isto vira insert no Supabase + Realtime.
 */
const EMPTY: Message[] = [];
let store: Record<string, Message[]> = {};
const listeners = new Set<() => void>();
let counter = 0;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLocalMessages(conversationKey: string): Message[] {
  return useSyncExternalStore(
    subscribe,
    () => store[conversationKey] ?? EMPTY,
    () => EMPTY,
  );
}

export function sendLocalMessage(conversationKey: string, text: string): void {
  const trimmed = text.trim();
  if (!trimmed) return;
  counter += 1;
  const message: Message = {
    id: `local-${counter}`,
    authorId: CURRENT_USER_ID,
    createdAt: new Date().toISOString(),
    content: [{ type: 'text', text: trimmed }],
  };
  store = { ...store, [conversationKey]: [...(store[conversationKey] ?? []), message] };
  listeners.forEach((l) => l());
}
