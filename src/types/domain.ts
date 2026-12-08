/** Tipos de domínio da interface. No Lote 1 passam a vir do Supabase. */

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

export type RoleTone = 'owner' | 'mod';

export interface Role {
  id: string;
  name: string;
  /** Plural usado no cabeçalho do grupo da lista de membros. */
  groupLabel: string;
  tone?: RoleTone;
  /** Badge curto ao lado do nome nas mensagens (ex.: MOD). */
  badge?: string;
  position: number;
}

export interface Member {
  userId: string;
  roleId: string;
}

export interface TextChannel {
  id: string;
  type: 'text';
  name: string;
  topic?: string;
  unread?: boolean;
  mentions?: number;
}

export interface VoiceParticipant {
  userId: string;
  speaking?: boolean;
  muted?: boolean;
}

export interface VoiceChannel {
  id: string;
  type: 'voice';
  name: string;
  participants: VoiceParticipant[];
  /** Duração exibida da chamada ativa (ex.: 12:04). */
  elapsed?: string;
}

export type Channel = TextChannel | VoiceChannel;

export interface ChannelCategory {
  id: string;
  name: string;
  channels: Channel[];
}

export interface Server {
  id: string;
  name: string;
  initials: string;
  unread?: boolean;
  mentions?: number;
  categories: ChannelCategory[];
  roles: Role[];
  members: Member[];
}

/** Conteúdo de mensagem já estruturado (o parser seguro de Markdown entra no Lote 4). */
export type MessageSegment =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'code'; text: string }
  | { type: 'mention'; userId: string }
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
