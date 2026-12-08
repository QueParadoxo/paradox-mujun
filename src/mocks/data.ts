/**
 * Dados FICTÍCIOS para o Lote 0B (só visual). Nada aqui vem do Supabase.
 * No Lote 1 estes dados são trocados por consultas reais.
 */
import type { DirectConversation, Friend, Message, Role, Server, User } from '../types/domain';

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

const defaultRoles: Role[] = [
  { id: 'r-owner', name: 'Dono', groupLabel: 'Dono', tone: 'owner', position: 3 },
  {
    id: 'r-mod',
    name: 'Moderador',
    groupLabel: 'Moderadores',
    tone: 'mod',
    badge: 'MOD',
    position: 2,
  },
  { id: 'r-member', name: '@everyone', groupLabel: 'Membros', position: 0 },
];

export const servers: Server[] = [
  {
    id: 'laboratorio',
    name: 'Laboratório Mujun',
    initials: 'LM',
    categories: [
      {
        id: 'c-texto',
        name: 'Canais de Texto',
        channels: [
          {
            id: 'geral',
            type: 'text',
            name: 'geral',
            topic: 'Espaço principal do Paradox Mujun',
          },
          { id: 'arquitetura', type: 'text', name: 'arquitetura', unread: true },
          { id: 'avisos', type: 'text', name: 'avisos', unread: true, mentions: 1 },
          { id: 'off-topic', type: 'text', name: 'off-topic' },
        ],
      },
      {
        id: 'c-voz',
        name: 'Canais de Voz',
        channels: [
          {
            id: 'voz-geral',
            type: 'voice',
            name: 'Geral',
            elapsed: '12:04',
            participants: [
              { userId: 'u-renata', speaking: true },
              { userId: 'u-lucas', muted: true },
            ],
          },
          { id: 'sala-foco', type: 'voice', name: 'Sala de Foco', participants: [] },
        ],
      },
    ],
    roles: defaultRoles,
    members: [
      { userId: 'u-me', roleId: 'r-owner' },
      { userId: 'u-renata', roleId: 'r-mod' },
      { userId: 'u-lucas', roleId: 'r-member' },
      { userId: 'u-ana', roleId: 'r-member' },
      { userId: 'u-bruno', roleId: 'r-member' },
      { userId: 'u-carla', roleId: 'r-member' },
      { userId: 'u-matheus', roleId: 'r-member' },
      { userId: 'u-diego', roleId: 'r-member' },
    ],
  },
  {
    id: 'clube-dev',
    name: 'Clube de Dev',
    initials: 'CD',
    unread: true,
    categories: [
      {
        id: 'c-info',
        name: 'Informações',
        channels: [
          { id: 'regras', type: 'text', name: 'regras', topic: 'Leia antes de postar' },
          { id: 'anuncios', type: 'text', name: 'anúncios', unread: true },
        ],
      },
      {
        id: 'c-conversa',
        name: 'Conversa',
        channels: [
          { id: 'geral', type: 'text', name: 'geral', topic: 'Papo livre sobre código' },
          { id: 'front-end', type: 'text', name: 'front-end' },
          { id: 'back-end', type: 'text', name: 'back-end' },
        ],
      },
      {
        id: 'c-voz',
        name: 'Canais de Voz',
        channels: [{ id: 'pair', type: 'voice', name: 'Pair programming', participants: [] }],
      },
    ],
    roles: defaultRoles,
    members: [
      { userId: 'u-ana', roleId: 'r-owner' },
      { userId: 'u-bruno', roleId: 'r-mod' },
      { userId: 'u-me', roleId: 'r-member' },
      { userId: 'u-julia', roleId: 'r-member' },
      { userId: 'u-diego', roleId: 'r-member' },
    ],
  },
  {
    id: 'noite-jogos',
    name: 'Noite de Jogos',
    initials: 'NJ',
    mentions: 3,
    categories: [
      {
        id: 'c-texto',
        name: 'Canais de Texto',
        channels: [
          { id: 'geral', type: 'text', name: 'geral', topic: 'Quem joga hoje?', mentions: 3 },
          { id: 'sugestoes', type: 'text', name: 'sugestões' },
        ],
      },
      {
        id: 'c-voz',
        name: 'Canais de Voz',
        channels: [
          {
            id: 'lobby',
            type: 'voice',
            name: 'Lobby',
            elapsed: '47:31',
            participants: [{ userId: 'u-julia', speaking: true }, { userId: 'u-carla' }],
          },
        ],
      },
    ],
    roles: defaultRoles,
    members: [
      { userId: 'u-julia', roleId: 'r-owner' },
      { userId: 'u-me', roleId: 'r-member' },
      { userId: 'u-carla', roleId: 'r-member' },
      { userId: 'u-lucas', roleId: 'r-member' },
    ],
  },
];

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

/** Mensagens por canal. Chave: `serverId/channelId` ou `dm/conversationId`. */
export const messagesByChannel: Record<string, Message[]> = {
  'laboratorio/geral': [
    {
      id: 'm1',
      authorId: 'u-ana',
      createdAt: at(1, 21, 40),
      content: [{ type: 'text', text: 'Subi a primeira versão do esqueleto no GitHub Pages 🚀' }],
    },
    {
      id: 'm2',
      authorId: 'u-ana',
      createdAt: at(1, 21, 41),
      content: [
        { type: 'text', text: 'O deploy roda sozinho a cada push na ' },
        { type: 'code', text: 'main' },
        { type: 'text', text: '.' },
      ],
    },
    {
      id: 'm3',
      authorId: 'u-bruno',
      createdAt: at(1, 21, 55),
      content: [{ type: 'text', text: 'Show! Amanhã testo no celular.' }],
      reactions: [{ emoji: '👍', label: 'joinha', count: 2, mine: false }],
    },
    {
      id: 'm4',
      authorId: 'u-renata',
      createdAt: at(0, 14, 18),
      content: [
        { type: 'text', text: 'O destaque padrão agora é o ' },
        { type: 'bold', text: 'Violeta Mujun' },
        { type: 'text', text: ' ' },
        { type: 'code', text: '#7C3AED' },
        {
          type: 'text',
          text: ' — funde perfeitamente com o painel roxo→fúcsia no canto inferior esquerdo.',
        },
      ],
      reactions: [
        { emoji: '🛡️', label: 'escudo', count: 3, mine: true },
        { emoji: '🔥', label: 'fogo', count: 2, mine: false },
      ],
    },
    {
      id: 'm5',
      authorId: 'u-me',
      createdAt: at(0, 14, 20),
      replyTo: {
        authorId: 'u-renata',
        excerpt: 'O destaque padrão agora é o Violeta Mujun #7C3AED...',
      },
      content: [
        { type: 'text', text: 'Show ' },
        { type: 'mention', userId: 'u-renata' },
        { type: 'text', text: '! Clique na engrenagem ' },
        { type: 'bold', text: '⚙' },
        { type: 'text', text: ' do painel do usuário para abrir as ' },
        { type: 'bold', text: 'Configurações' },
        { type: 'text', text: '. E olha o spoiler: ' },
        { type: 'spoiler', text: 'ParadoxBoost (矛) + Paradox Mujun (盾) = 矛盾' },
        { type: 'text', text: '.' },
      ],
    },
    {
      id: 'm6',
      authorId: 'u-me',
      createdAt: at(0, 14, 21),
      content: [{ type: 'text', text: 'Mensagens seguidas do mesmo autor ficam agrupadas.' }],
    },
    {
      id: 'm7',
      authorId: 'u-lucas',
      createdAt: at(0, 14, 22),
      content: [
        { type: 'text', text: 'Clique também no ícone ' },
        { type: 'code', text: '盾' },
        { type: 'text', text: ' no topo esquerdo para ir para ' },
        { type: 'bold', text: 'DMs / Amigos' },
        { type: 'text', text: '. O tema é aplicado assim:' },
      ],
    },
    {
      id: 'm8',
      authorId: 'u-lucas',
      createdAt: at(0, 14, 23),
      content: [
        {
          type: 'codeblock',
          language: 'ts',
          code: "const { tokens } = resolveAccentTokens('#7C3AED', 'dark');\nroot.style.setProperty('--accent', tokens.accent);",
        },
      ],
    },
  ],
  'laboratorio/arquitetura': [
    {
      id: 'a1',
      authorId: 'u-renata',
      createdAt: at(0, 10, 5),
      content: [
        { type: 'text', text: 'Proposta de pastas por funcionalidade: ' },
        { type: 'code', text: 'src/features/*' },
        { type: 'text', text: '. Comentários?' },
      ],
    },
    {
      id: 'a2',
      authorId: 'u-ana',
      createdAt: at(0, 10, 12),
      content: [
        {
          type: 'codeblock',
          language: 'text',
          code: 'src/\n  app/\n  components/\n  features/\n    auth/  channels/  messages/  settings/\n  lib/\n  mocks/',
        },
      ],
      reactions: [{ emoji: '✅', label: 'aprovado', count: 4, mine: false }],
    },
  ],
  'laboratorio/avisos': [
    {
      id: 'v1',
      authorId: 'u-renata',
      createdAt: at(0, 9, 0),
      content: [
        { type: 'mention', userId: 'u-me' },
        {
          type: 'text',
          text: ' o Lote 0B (visual da Proposta D) está liberado para revisão!',
        },
      ],
    },
  ],
  'clube-dev/geral': [
    {
      id: 'c1',
      authorId: 'u-bruno',
      createdAt: at(0, 11, 30),
      content: [{ type: 'text', text: 'Alguém usando React 19 com HashRouter? Funcionou bem?' }],
    },
    {
      id: 'c2',
      authorId: 'u-julia',
      createdAt: at(0, 11, 34),
      content: [{ type: 'text', text: 'Uso sim, perfeito para GitHub Pages.' }],
    },
  ],
  'noite-jogos/geral': [
    {
      id: 'n1',
      authorId: 'u-julia',
      createdAt: at(0, 19, 2),
      content: [
        { type: 'mention', userId: 'u-me' },
        { type: 'text', text: ' bora hoje às 21h? Lobby já aberto.' },
      ],
    },
  ],
  'dm/dm-renata': [
    {
      id: 'd1',
      authorId: 'u-renata',
      createdAt: at(0, 13, 50),
      content: [{ type: 'text', text: 'Viu as prévias novas? A D ficou incrível no OLED.' }],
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
  'laboratorio/geral': ['u-renata'],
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
      { type: 'text', text: 'Olha como o destaque e o ' },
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
      { type: 'text', text: '!' },
    ],
    reactions: [{ emoji: '🛡️', label: 'escudo', count: 2, mine: true }],
  },
];

export function getUser(id: string): User {
  const user = users[id];
  if (!user) throw new Error(`[mocks] Usuário desconhecido: ${id}`);
  return user;
}

export function getServer(id: string | undefined): Server | undefined {
  return servers.find((s) => s.id === id);
}

export function firstTextChannelId(server: Server): string | undefined {
  for (const category of server.categories) {
    const channel = category.channels.find((c) => c.type === 'text');
    if (channel) return channel.id;
  }
  return undefined;
}

export const STATUS_LABEL: Record<User['status'], string> = {
  online: 'Online',
  idle: 'Ausente',
  dnd: 'Não perturbe',
  offline: 'Offline',
};
