import { createResettableStore } from '../../lib/stores';
import { CURRENT_USER_ID } from '../../mocks/data';
import type { Message } from '../../types/domain';

/**
 * Mensagens enviadas nesta sessão (só em memória, até o Lote 1B ligar ao banco).
 * Zerada na troca de conta (`resetAllStores`).
 */
interface LocalMessagesState {
  byConversation: Record<string, Message[]>;
  counter: number;
  send(conversationKey: string, text: string): void;
}

const EMPTY: Message[] = [];

const useLocalMessagesStore = createResettableStore<LocalMessagesState>((set) => ({
  byConversation: {},
  counter: 0,
  send: (conversationKey, text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    set((state) => {
      const counter = state.counter + 1;
      const message: Message = {
        id: `local-${counter}`,
        authorId: CURRENT_USER_ID,
        createdAt: new Date().toISOString(),
        content: [{ type: 'text', text: trimmed }],
      };
      return {
        counter,
        byConversation: {
          ...state.byConversation,
          [conversationKey]: [...(state.byConversation[conversationKey] ?? []), message],
        },
      };
    });
  },
}));

export function useLocalMessages(conversationKey: string): Message[] {
  return useLocalMessagesStore((state) => state.byConversation[conversationKey] ?? EMPTY);
}

export function sendLocalMessage(conversationKey: string, text: string): void {
  useLocalMessagesStore.getState().send(conversationKey, text);
}
