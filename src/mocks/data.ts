/**
 * Dados FICTÍCIOS que ainda restam (DMs e amigos até o Lote 2, prévia de Aparência).
 * Servidores, canais e membros já vêm do Supabase (Lote 1B-1).
 */
import type { DirectConversation, Friend, Message, Role, User } from '../types/domain';

export const CURRENT_USER_ID = 'u-me';

export const users: Record<string, User> = {
  'u-me': {
    id: 'u-me',
    displayName: 'Kauã',
    username: 'queparadoxo',
    initials: 'K',
    status: 'online',
    customStatus: '🛡️ Testando Paradox Mujun',
    avatarStyle: 'gradient',
  },
  'u-renata': {
    id: 'u-renata',
    displayName: 'Renata',
    username: 'renata.dev',
    initials: 'RN',
    status: 'idle',
    customStatus: 'No canal Geral',
    avatarStyle: 'gradient',
  },
  'u-lucas': {
    id: 'u-lucas',
    displayName: 'Lucas',
    username: 'lucas_m',
    initials: 'LC',
    status: 'dnd',
    avatarStyle: 'neutral',
  },
  'u-matheus': {
    id: 'u-matheus',
    displayName: 'Matheus',
    username: 'matheus',
    initials: 'MT',
    status: 'offline',
    avatarStyle: 'neutral',
  },
  'u-ana': {
    id: 'u-ana',
    displayName: 'Ana Clara',
    username: 'anaclara',
    initials: 'AC',
    status: 'online',
    customStatus: 'Revisando PRs',
    avatarStyle: 'gradient',
  },
  'u-bruno': {
    id: 'u-bruno',
    displayName: 'Bruno',
    username: 'bruno.s',
    initials: 'BR',
    status: 'online',
    avatarStyle: 'neutral',
  },
  'u-carla': {
    id: 'u-carla',
    displayName: 'Carla',
    username: 'carla',
    initials: 'CA',
    status: 'idle',
    avatarStyle: 'gradient',
  },
  'u-diego': {
    id: 'u-diego',
    displayName: 'Diego',
    username: 'diego.r',
    initials: 'DG',
    status: 'offline',
    avatarStyle: 'neutral',
  },
  'u-julia': {
    id: 'u-julia',
    displayName: 'Júlia',
    username: 'juju',
    initials: 'JU',
    status: 'online',
    avatarStyle: 'gradient',
  },
};

/** Dados fictícios do perfil (editor em Configurações > Perfil). */
export const currentProfile = {
  email: 'kaua@exemplo.dev',
  maskedEmail: 'ka••••@exemplo.dev',
  bio: 'Construindo o Paradox Mujun (盾) com tema obsidiana.',
  bannerColor: '#4C1D95',
  cardColor: '#7C3AED',
};

/** Cargos fictícios da prévia em Configurações > Aparência. */
export const previewRoles: Role[] = [
  { id: 'r-owner', name: 'Dono', color: '#D99324', position: 3 },
  {
    id: 'r-mod',
    name: 'Moderador',
    color: '#23885D',
    badge: 'MOD',
    position: 2,
  },
  { id: 'r-member', name: '@everyone', color: null, position: 0 },
];

export function previewRoleOf(userId: string) {
  const assigned: Record<string, string> = { [CURRENT_USER_ID]: 'r-owner', 'u-renata': 'r-mod' };
  return previewRoles.find((role) => role.id === assigned[userId]);
}

/** Data fictícia relativa a hoje (dias atrás, hora, minuto), em ISO. */
function at(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  const now = new Date();
  if (d > now) {
    // Mantém a ordem dos horários, mas nunca no futuro (mensagens novas ficam por último).
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const minutesToMidnight = 24 * 60 - (hour * 60 + minute);
    const shifted = now.getTime() - (minutesToMidnight * 60_000) / 4;
    return new Date(Math.max(startOfDay.getTime(), shifted)).toISOString();
  }
  return d.toISOString();
}

/** Mensagens fictícias das DMs (Lote 2). Chave: `dm/conversationId`. */
export const messagesByChannel: Record<string, Message[]> = {
  'dm/dm-renata': [
    {
      id: 'd1',
      authorId: 'u-renata',
      createdAt: at(0, 13, 50),
      content: [
        { type: 'mention', userId: CURRENT_USER_ID },
        { type: 'text', text: ', viu as prévias novas? Testei o tema ' },
        { type: 'code', text: 'OLED' },
        { type: 'text', text: '.' },
      ],
    },
    {
      id: 'd2',
      authorId: 'u-me',
      createdAt: at(0, 13, 52),
      content: [{ type: 'text', text: 'Vi sim! Vou aplicar no app hoje.' }],
    },
  ],
  'dm/dm-lucas': [
    {
      id: 'd3',
      authorId: 'u-lucas',
      createdAt: at(2, 18, 10),
      content: [{ type: 'text', text: 'Me manda o link do repositório depois?' }],
    },
  ],
};

/** Canal com alguém digitando (indicador fictício). */
export const typingByChannel: Record<string, string[]> = {
  'dm/dm-renata': ['u-renata'],
};

export const directConversations: DirectConversation[] = [
  { id: 'dm-renata', userId: 'u-renata', unread: 1 },
  { id: 'dm-lucas', userId: 'u-lucas' },
  { id: 'dm-matheus', userId: 'u-matheus' },
];

export const friends: Friend[] = [
  { userId: 'u-renata', state: 'friend' },
  { userId: 'u-lucas', state: 'friend' },
  { userId: 'u-ana', state: 'friend' },
  { userId: 'u-bruno', state: 'friend' },
  { userId: 'u-matheus', state: 'friend' },
  { userId: 'u-carla', state: 'incoming' },
  { userId: 'u-julia', state: 'incoming' },
  { userId: 'u-diego', state: 'outgoing' },
];

/** Mensagens da prévia ao vivo em Configurações > Aparência. */
export const appearancePreviewMessages: Message[] = [
  {
    id: 'p1',
    authorId: 'u-renata',
    createdAt: at(0, 14, 25),
    content: [
      { type: 'broadcast', audience: 'here' },
      { type: 'text', text: ', olha como o destaque e o ' },
      { type: 'code', text: 'código' },
      { type: 'text', text: ' ficam neste tema! Spoiler: ' },
      { type: 'spoiler', text: 'contraste AA garantido' },
      { type: 'text', text: '.' },
    ],
  },
  {
    id: 'p2',
    authorId: 'u-me',
    createdAt: at(0, 14, 26),
    content: [
      { type: 'text', text: 'Ficou ótimo ' },
      { type: 'mention', userId: 'u-renata' },
      { type: 'text', text: '! O cargo ' },
      { type: 'roleMention', roleId: 'r-mod' },
      { type: 'text', text: ' também ficou legível.' },
      { type: 'codeblock', language: 'CSS', code: 'color: inherit;' },
    ],
    reactions: [{ emoji: '🛡️', label: 'escudo', count: 2, mine: true }],
  },
];

export function getUser(id: string): User {
  const user = users[id];
  if (!user) throw new Error(`[mocks] Usuário desconhecido: ${id}`);
  return user;
}

export const STATUS_LABEL: Record<User['status'], string> = {
  online: 'Online',
  idle: 'Ausente',
  dnd: 'Não perturbe',
  offline: 'Offline',
};
