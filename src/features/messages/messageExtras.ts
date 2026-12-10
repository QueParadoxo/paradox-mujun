import type { Role, User } from '../../types/domain';

export type ReactionRow = {
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};
export type AttachmentRow = {
  id: string;
  message_id: string;
  uploader_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  created_at: string;
};
export type MentionRow = {
  id: string;
  message_id: string;
  mentioned_user_id: string | null;
  mentioned_role_id: string | null;
  created_at: string;
};

export function aggregateReactions(rows: ReactionRow[], userId: string) {
  const result = new Map<
    string,
    { emoji: string; count: number; mine: boolean; userIds: string[] }
  >();
  for (const row of rows) {
    const entry = result.get(row.emoji) ?? { emoji: row.emoji, count: 0, mine: false, userIds: [] };
    entry.count += 1;
    entry.mine ||= row.user_id === userId;
    entry.userIds.push(row.user_id);
    result.set(row.emoji, entry);
  }
  return [...result.values()];
}

export function sanitizeFilename(name: string) {
  return (
    name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^[.-]+/, '')
      .slice(0, 200) || 'arquivo'
  );
}
export function attachmentPath(kind: 'channel' | 'dm', id: string, uuid: string, name: string) {
  return `${kind}/${id}/${uuid}-${sanitizeFilename(name)}`;
}

export function extractMentions(
  text: string,
  users: readonly User[],
  roles: readonly Role[],
  allowEveryone: boolean,
) {
  const userIds = new Set<string>();
  const roleIds = new Set<string>();
  let everyone = false;
  const matches = text.matchAll(/(^|\s)@([\p{L}\p{N}_.-]+)/gu);
  for (const match of matches) {
    const name = match[2]!.toLocaleLowerCase('pt-BR');
    if (allowEveryone && (name === 'everyone' || name === 'here')) everyone = true;
    const user = users.find((u) => u.username.toLocaleLowerCase('pt-BR') === name);
    if (user) userIds.add(user.id);
  }
  for (const role of roles) {
    const label = role.name.replace(/^@/, '');
    if (/^(everyone|here)$/i.test(label)) continue;
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|\\s)@${escaped}(?=$|[\\s.,!?])`, 'iu').test(text)) roleIds.add(role.id);
  }
  return { userIds: [...userIds], roleIds: [...roleIds], everyone };
}
