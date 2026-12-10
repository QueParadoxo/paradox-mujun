/**
 * Tipos de domínio da interface. Servidores, canais e membros reais ficam em
 * features/servers/serverModel.ts; o resto ainda serve aos dados fictícios.
 */

export type PresenceStatus = 'online' | 'idle' | 'dnd' | 'offline';

export interface User {
  id: string;
  displayName: string;
  username: string;
  /** Iniciais mostradas no avatar sem foto. */
  initials: string;
  status: PresenceStatus;
  customStatus?: string;
  /** `gradient` = degradê roxo→fúcsia; `neutral` = superfície cinza. */
  avatarStyle: 'gradient' | 'neutral';
  /** Foto enviada pelo usuário (URL pública do bucket "avatars"). */
  avatarUrl?: string;
}

export interface Role {
  id: string;
  name: string;
  color: string | null;
  /** Badge curto ao lado do nome nas mensagens (ex.: MOD). */
  badge?: string;
  position: number;
  is_hoisted?: boolean;
}

/** Conteúdo de mensagem já estruturado (o parser seguro de Markdown entra no Lote 4). */
export type MentionSegment =
  | { type: 'mention'; userId: string }
  | { type: 'broadcast'; audience: 'everyone' | 'here' }
  | { type: 'roleMention'; roleId: string };

export type MessageSegment =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'code'; text: string }
  | MentionSegment
  | { type: 'spoiler'; text: string }
  | { type: 'codeblock'; language?: string; code: string };

export interface Reaction {
  emoji: string;
  label: string;
  count: number;
  mine: boolean;
}

export interface Message {
  id: string;
  authorId: string;
  /** Data ISO 8601. */
  createdAt: string;
  content: MessageSegment[];
  replyTo?: { authorId: string; excerpt: string };
  reactions?: Reaction[];
}

export interface DirectConversation {
  id: string;
  userId: string;
  unread?: number;
}

export type FriendState = 'friend' | 'incoming' | 'outgoing' | 'blocked';

export interface Friend {
  userId: string;
  state: FriendState;
}
