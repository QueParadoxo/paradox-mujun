import type { Role } from '../../types/domain';
import { FriendlyError, friendlyDataError, logSupabaseError } from '../../lib/errors';
import {
  AVATARS_BUCKET,
  AVATAR_LIMITS,
  buildServerImagePath,
  prepareImageForUpload,
  serverImagePathFromPublicUrl,
} from '../../lib/storage';
import { getSupabase } from '../../lib/supabase';
import type {
  ChannelInsert,
  ChannelUpdate,
  InvitePreviewRow,
  InviteRow,
  ProfileRow,
  ServerRow,
} from '../../types/database';
import { profileToUser } from '../profile/profileMapping';
import {
  buildStructure,
  toServerSummary,
  type ServerMember,
  type ServerStructure,
  type ServerSummary,
} from './serverModel';

const SERVER_COLUMNS =
  'id, name, icon_url, banner_url, owner_id, default_notifications, created_at, updated_at';
const PROFILE_COLUMNS =
  'id, username, display_name, avatar_url, banner_url, accent_color, bio, status_preference, custom_status_text, custom_status_emoji, created_at, updated_at';

function fail(context: string, error: unknown): never {
  logSupabaseError(context, error);
  throw new FriendlyError(friendlyDataError(error));
}

// ---------------------------------------------------------------------------
// Servidores
// ---------------------------------------------------------------------------

/** Servidores em que o usuário é membro, na ordem em que entrou. */
export async function fetchMyServers(userId: string): Promise<ServerSummary[]> {
  const db = getSupabase();
  const { data: memberships, error: mErr } = await db
    .from('server_members')
    .select('server_id, joined_at')
    .eq('user_id', userId);
  if (mErr) fail('server_members.select(me)', mErr);
  if (!memberships.length) return [];

  const { data: servers, error: sErr } = await db
    .from('servers')
    .select(SERVER_COLUMNS)
    .in(
      'id',
      memberships.map((m) => m.server_id),
    );
  if (sErr) fail('servers.select(mine)', sErr);

  const joined = new Map(memberships.map((m) => [m.server_id, m.joined_at]));
  return servers
    .map((s) => toServerSummary(s, joined.get(s.id) ?? s.created_at))
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
}

export async function createServer(name: string): Promise<{ serverId: string; channelId: string }> {
  const { data, error } = await getSupabase().rpc('create_server_with_defaults', {
    p_name: name.trim(),
  });
  if (error) fail('rpc.create_server_with_defaults', error);
  const row = data[0];
  if (!row) throw new FriendlyError('O servidor não foi criado. Tente de novo.');
  return { serverId: row.server_id, channelId: row.text_channel_id };
}

export async function updateServer(
  serverId: string,
  patch: { name?: string; icon_url?: string | null },
): Promise<ServerRow> {
  const { data, error } = await getSupabase()
    .from('servers')
    .update(patch)
    .eq('id', serverId)
    .select(SERVER_COLUMNS)
    .maybeSingle();
  if (error) fail('servers.update', error);
  // Sem linha devolvida = o RLS bloqueou (sem MANAGE_SERVER).
  if (!data) throw new FriendlyError('Você não tem permissão para editar este servidor.');
  return data;
}

/** Envia o ícone para `avatars/servers/{serverId}/{uuid}-{nome}` (precisa de MANAGE_SERVER). */
export async function uploadServerIcon(
  serverId: string,
  file: File,
): Promise<{ path: string; publicUrl: string }> {
  let prepared;
  try {
    prepared = await prepareImageForUpload(file, AVATAR_LIMITS);
  } catch (error) {
    throw new FriendlyError(
      error instanceof Error && error.message ? error.message : 'Não foi possível ler a imagem.',
    );
  }
  const path = buildServerImagePath(serverId, `icone-${prepared.name}`, crypto.randomUUID());
  const bucket = getSupabase().storage.from(AVATARS_BUCKET);
  const { error } = await bucket.upload(path, prepared.blob, {
    contentType: prepared.type,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) fail('storage.avatars.upload(server-icon)', error);
  return { path, publicUrl: bucket.getPublicUrl(path).data.publicUrl };
}

/** Remove um ícone antigo do servidor (falha não bloqueia a tela). */
export async function removeServerIcon(serverId: string, iconUrl: string | null): Promise<void> {
  const path = serverImagePathFromPublicUrl(iconUrl, serverId);
  if (!path) return;
  const { error } = await getSupabase().storage.from(AVATARS_BUCKET).remove([path]);
  if (error) logSupabaseError('storage.avatars.remove(server-icon)', error);
}

/** Troca (ou remove, com `file = null`) o ícone e apaga o anterior. */
export async function changeServerIcon(
  serverId: string,
  file: File | null,
  previousUrl: string | null,
): Promise<ServerRow> {
  const uploaded = file ? await uploadServerIcon(serverId, file) : null;
  let row: ServerRow;
  try {
    row = await updateServer(serverId, { icon_url: uploaded?.publicUrl ?? null });
  } catch (error) {
    if (uploaded) await removeServerIcon(serverId, uploaded.publicUrl);
    throw error;
  }
  if (previousUrl && previousUrl !== uploaded?.publicUrl) {
    await removeServerIcon(serverId, previousUrl);
  }
  return row;
}

/** Exclui o servidor (só o dono, garantido pelo RLS). */
export async function deleteServer(serverId: string, iconUrl: string | null): Promise<void> {
  // O ícone é apagado ANTES: depois que o servidor some, ninguém mais tem
  // MANAGE_SERVER nele e o arquivo ficaria órfão no Storage.
  await removeServerIcon(serverId, iconUrl);
  const { data, error } = await getSupabase()
    .from('servers')
    .delete()
    .eq('id', serverId)
    .select('id');
  if (error) fail('servers.delete', error);
  if (!data.length) throw new FriendlyError('Só o dono pode excluir o servidor.');
}

export const OWNER_CANNOT_LEAVE =
  'Você é o dono deste servidor e não pode sair dele. O dono só pode excluir o servidor.';

/** Sai do servidor (o RLS não deixa o dono sair). */
export async function leaveServer(serverId: string, userId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('server_members')
    .delete()
    .eq('server_id', serverId)
    .eq('user_id', userId)
    .select('user_id');
  if (error) fail('server_members.delete(me)', error);
  if (!data.length) throw new FriendlyError(OWNER_CANNOT_LEAVE);
}

/** Máscara de permissões do usuário no servidor (calculada pelo banco). */
export async function fetchServerPermissions(serverId: string, userId: string): Promise<number> {
  const { data, error } = await getSupabase().rpc('compute_server_permissions', {
    p_server_id: serverId,
    p_user_id: userId,
  });
  if (error) fail('rpc.compute_server_permissions', error);
  return Number(data) || 0;
}

// ---------------------------------------------------------------------------
// Categorias e canais
// ---------------------------------------------------------------------------

export async function fetchServerStructure(serverId: string): Promise<ServerStructure> {
  const db = getSupabase();
  const [cats, chans] = await Promise.all([
    db
      .from('categories')
      .select('id, server_id, name, position, created_at, updated_at')
      .eq('server_id', serverId),
    db
      .from('channels')
      .select(
        'id, server_id, category_id, name, type, topic, position, slowmode_seconds, is_private, last_message_at, created_at, updated_at',
      )
      .eq('server_id', serverId),
  ]);
  if (cats.error) fail('categories.select', cats.error);
  if (chans.error) fail('channels.select', chans.error);
  const everyone = await db
    .from('roles')
    .select('id')
    .eq('server_id', serverId)
    .eq('is_everyone', true)
    .maybeSingle();
  if (everyone.error) fail('roles.select(everyone)', everyone.error);
  const ids = chans.data.map((c) => c.id);
  if (!ids.length || !everyone.data) return buildStructure(cats.data, chans.data);
  const overrides = await db
    .from('channel_permission_overrides')
    .select('channel_id, deny_bitmask')
    .in('channel_id', ids)
    .eq('target_type', 'role')
    .eq('target_id', everyone.data.id);
  if (overrides.error) fail('channel_permission_overrides.select(private)', overrides.error);
  const privateIds = new Set(
    overrides.data.filter((o) => (Number(o.deny_bitmask) & 1) !== 0).map((o) => o.channel_id),
  );
  return buildStructure(
    cats.data,
    chans.data.map((c) => ({ ...c, is_private: privateIds.has(c.id) })),
  );
}

/**
 * Cria o canal com id gerado aqui e SEM `.select()`: a política de leitura de
 * `channels` usa `has_channel_permission(id, …)`, uma função STABLE que ainda não
 * enxerga a linha recém-inserida — pedir o RETURNING faz o insert falhar com 403.
 */
export async function createChannel(input: Omit<ChannelInsert, 'id'>): Promise<{ id: string }> {
  const id = crypto.randomUUID();
  const { error } = await getSupabase()
    .from('channels')
    .insert({ ...input, id });
  if (error) fail('channels.insert', error);
  return { id };
}

export async function updateChannel(channelId: string, patch: ChannelUpdate): Promise<void> {
  const { data, error } = await getSupabase()
    .from('channels')
    .update(patch)
    .eq('id', channelId)
    .select('id');
  if (error) fail('channels.update', error);
  if (!data.length) throw new FriendlyError('Você não tem permissão para editar este canal.');
}

export async function deleteChannel(channelId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('channels')
    .delete()
    .eq('id', channelId)
    .select('id');
  if (error) fail('channels.delete', error);
  if (!data.length) throw new FriendlyError('Você não tem permissão para excluir este canal.');
}

export async function createCategory(
  serverId: string,
  name: string,
  position: number,
): Promise<void> {
  const { error } = await getSupabase()
    .from('categories')
    .insert({ server_id: serverId, name: name.trim(), position });
  if (error) fail('categories.insert', error);
}

export async function renameCategory(categoryId: string, name: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('categories')
    .update({ name: name.trim() })
    .eq('id', categoryId)
    .select('id');
  if (error) fail('categories.update', error);
  if (!data.length) throw new FriendlyError('Você não tem permissão para editar esta categoria.');
}

/** Exclui a categoria; os canais dela ficam sem categoria (ON DELETE SET NULL). */
export async function deleteCategory(categoryId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('categories')
    .delete()
    .eq('id', categoryId)
    .select('id');
  if (error) fail('categories.delete', error);
  if (!data.length) throw new FriendlyError('Você não tem permissão para excluir esta categoria.');
}

// ---------------------------------------------------------------------------
// Membros
// ---------------------------------------------------------------------------

export async function fetchServerMembers(
  serverId: string,
  ownerId: string,
): Promise<{ members: ServerMember[]; roles: Role[] }> {
  const db = getSupabase();
  const { data: members, error } = await db
    .from('server_members')
    .select('user_id, joined_at, timed_out_until')
    .eq('server_id', serverId);
  if (error) fail('server_members.select', error);
  if (!members.length) return { members: [], roles: [] };

  const [profileResult, roleResult, assignmentResult] = await Promise.all([
    db
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .in(
        'id',
        members.map((m) => m.user_id),
      ),
    db
      .from('roles')
      .select('id, name, color, position, is_everyone, is_hoisted')
      .eq('server_id', serverId)
      .order('position', { ascending: false })
      .order('id'),
    db.from('member_roles').select('user_id, role_id').eq('server_id', serverId),
  ]);
  const { data: profiles, error: pErr } = profileResult;
  if (roleResult.error) fail('roles.select(members)', roleResult.error);
  if (assignmentResult.error) fail('member_roles.select', assignmentResult.error);
  if (pErr) fail('profiles.select(members)', pErr);

  const byId = new Map<string, ProfileRow>(profiles.map((p) => [p.id, p]));
  const roles = roleResult.data.map((r) => ({ ...r, badge: r.is_everyone ? undefined : r.name }));
  const assigned = new Map<string, Set<string>>();
  for (const { user_id, role_id } of assignmentResult.data) {
    const ids = assigned.get(user_id) ?? new Set<string>();
    ids.add(role_id);
    assigned.set(user_id, ids);
  }
  return {
    roles,
    members: members.flatMap((m) => {
      const profile = byId.get(m.user_id);
      if (!profile) return [];
      return [
        {
          roles: roles.filter((r) => r.is_everyone || assigned.get(m.user_id)?.has(r.id)),
          user: profileToUser(profile),
          isOwner: m.user_id === ownerId,
          joinedAt: m.joined_at,
          timedOutUntil: m.timed_out_until,
        },
      ];
    }),
  };
}

// ---------------------------------------------------------------------------
// Convites
// ---------------------------------------------------------------------------

export async function createInvite(
  serverId: string,
  expiresInHours: number,
  maxUses: number | null,
): Promise<InviteRow> {
  const { data, error } = await getSupabase().rpc('create_invite', {
    p_server_id: serverId,
    p_expires_in_hours: expiresInHours,
    p_max_uses: maxUses,
  });
  if (error) fail('rpc.create_invite', error);
  return data;
}

export async function fetchInvitePreview(code: string): Promise<InvitePreviewRow | null> {
  const { data, error } = await getSupabase().rpc('get_invite_preview', { p_code: code });
  if (error) fail('rpc.get_invite_preview', error);
  return data[0] ?? null;
}

export async function joinServerByInvite(
  code: string,
): Promise<{ serverId: string; channelId: string | null; alreadyMember: boolean }> {
  const { data, error } = await getSupabase().rpc('join_server_by_invite', { p_code: code });
  if (error) fail('rpc.join_server_by_invite', error);
  const row = data[0];
  if (!row) throw new FriendlyError('Não foi possível entrar no servidor. Tente de novo.');
  return { serverId: row.server_id, channelId: row.channel_id, alreadyMember: row.already_member };
}
