import type { MessageRow } from '../../types/database';

export type ChatMessage = MessageRow & { delivery?: 'sending' | 'failed' };
export function mergeMessages(...pages: ChatMessage[][]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const page of pages) for (const message of page) byId.set(message.id, message);
  return [...byId.values()]
    .filter((m) => !m.deleted_at)
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}
export function applyMessageEvent(messages: ChatMessage[], row: MessageRow): ChatMessage[] {
  if (row.deleted_at) return messages.filter((m) => m.id !== row.id);
  return mergeMessages(messages, [row]);
}
export function createTypingThrottle(send: () => void, now = () => Date.now()) {
  let last = -Infinity;
  return () => {
    const time = now();
    if (time - last >= 3000) {
      last = time;
      send();
    }
  };
}
