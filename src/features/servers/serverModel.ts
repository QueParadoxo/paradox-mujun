import type { CategoryRow, ChannelRow, DbChannelType, ServerRow } from '../../types/database';
import type { Role, User } from '../../types/domain';
import { initialsOf } from '../profile/profileMapping';

/** Servidor na barra lateral (dados reais de `servers` + `server_members`). */
export interface ServerSummary {
  id: string;
  name: string;
  iconUrl: string | null;
  ownerId: string;
  initials: string;
  joinedAt: string;
}

export interface ServerChannel {
  id: string;
  serverId: string;
  categoryId: string | null;
  name: string;
  type: DbChannelType;
  topic: string;
  position: number;
  isPrivate: boolean;
}

export interface ServerCategory {
  id: string;
  name: string;
  position: number;
  channels: ServerChannel[];
}

export interface ServerStructure {
  /** Canais sem categoria (ex.: a categoria foi excluída). */
  uncategorized: ServerChannel[];
  categories: ServerCategory[];
  /** Todos os canais, na ordem da lista. */
  channels: ServerChannel[];
}

export interface ServerMember {
  roles: Role[];
  user: User;
  isOwner: boolean;
  joinedAt: string;
  timedOutUntil: string | null;
}

// O dono existe mesmo em servidores que só têm o cargo implícito @everyone.
const ownerRole: Role = { id: 'owner', name: 'Dono', color: '#D99324', position: 0 };
export function memberDisplayRole(member?: ServerMember) {
  const top = member?.roles[0];
  return member?.isOwner && !top?.position && !top?.color ? ownerRole : top;
}

export function toServerSummary(row: ServerRow, joinedAt: string): ServerSummary {
  return {
    id: row.id,
    name: row.name,
    iconUrl: row.icon_url,
    ownerId: row.owner_id,
    initials: serverInitials(row.name),
    joinedAt,
  };
}

/** Até 3 letras: iniciais das palavras ("Clube de Dev" → "CDD"). */
export function serverInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return initialsOf(name).slice(0, 2);
  return words
    .slice(0, 3)
    .map((w) => w.charAt(0).toLocaleUpperCase('pt-BR'))
    .join('');
}

function toChannel(row: ChannelRow): ServerChannel {
  return {
    id: row.id,
    serverId: row.server_id,
    categoryId: row.category_id,
    name: row.name,
    type: row.type,
    topic: row.topic,
    position: row.position,
    isPrivate: row.is_private,
  };
}

const byPosition = <T extends { position: number; name: string }>(a: T, b: T) =>
  a.position - b.position || a.name.localeCompare(b.name, 'pt-BR');

/** Monta a árvore categoria → canais (texto antes de voz, depois por posição). */
export function buildStructure(categories: CategoryRow[], channels: ChannelRow[]): ServerStructure {
  const sortChannels = (list: ServerChannel[]) =>
    [...list].sort((a, b) => (a.type === b.type ? byPosition(a, b) : a.type === 'text' ? -1 : 1));
  const all = channels.map(toChannel);
  const known = new Set(categories.map((c) => c.id));
  const uncategorized = sortChannels(
    all.filter((c) => c.categoryId === null || !known.has(c.categoryId)),
  );
  const cats = [...categories].sort(byPosition).map((c) => ({
    id: c.id,
    name: c.name,
    position: c.position,
    channels: sortChannels(all.filter((ch) => ch.categoryId === c.id)),
  }));
  return {
    uncategorized,
    categories: cats,
    channels: [...uncategorized, ...cats.flatMap((c) => c.channels)],
  };
}

export function firstTextChannel(structure: ServerStructure): ServerChannel | undefined {
  return structure.channels.find((c) => c.type === 'text');
}

/** Próxima posição livre numa lista (fim da lista). */
export function nextPosition(items: { position: number }[]): number {
  return items.reduce((max, i) => Math.max(max, i.position + 1), 0);
}
