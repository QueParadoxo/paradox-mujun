import { FriendlyError, friendlyDataError, logSupabaseError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';
import type { RoleRow, OverrideRow } from '../../types/database';

function check(error: unknown, context: string) {
  if (!error) return;
  logSupabaseError(context, error);
  throw new FriendlyError(friendlyDataError(error));
}

export async function loadRoles(serverId: string) {
  const { data, error } = await getSupabase()
    .from('roles')
    .select('*')
    .eq('server_id', serverId)
    .order('position', { ascending: false });
  check(error, 'roles.select');
  return data ?? [];
}

export async function createRole(serverId: string, position: number) {
  const { error } = await getSupabase()
    .from('roles')
    .insert({
      id: crypto.randomUUID(),
      server_id: serverId,
      name: 'Novo cargo',
      position,
      permissions_bitmask: 0,
      is_everyone: false,
      is_hoisted: false,
    });
  check(error, 'roles.insert');
}

export async function saveRole(
  id: string,
  patch: Partial<
    Pick<RoleRow, 'name' | 'color' | 'position' | 'is_hoisted' | 'permissions_bitmask'>
  >,
) {
  const { data, error } = await getSupabase().from('roles').update(patch).eq('id', id).select('id');
  check(error, 'roles.update');
  if (!data?.length)
    throw new FriendlyError(
      'Você não pode alterar este cargo. Confira sua permissão e a hierarquia.',
    );
}

export async function removeRole(id: string) {
  const { data, error } = await getSupabase().from('roles').delete().eq('id', id).select('id');
  check(error, 'roles.delete');
  if (!data?.length) throw new FriendlyError('Você não pode excluir este cargo.');
}

export async function assignRole(
  serverId: string,
  userId: string,
  roleId: string,
  assigned: boolean,
) {
  const db = getSupabase();
  if (assigned) {
    const { data, error } = await db
      .from('member_roles')
      .delete()
      .eq('server_id', serverId)
      .eq('user_id', userId)
      .eq('role_id', roleId)
      .select('role_id');
    check(error, 'member_roles.delete');
    if (!data?.length) throw new FriendlyError('Você não pode remover este cargo.');
  } else {
    const { error } = await db
      .from('member_roles')
      .insert({ server_id: serverId, user_id: userId, role_id: roleId });
    check(error, 'member_roles.insert');
  }
}

export async function moderate(
  serverId: string,
  userId: string,
  action: 'kick' | 'ban' | 'timeout' | 'unban',
  value?: string | number | null,
) {
  const db = getSupabase();
  const args = { p_server_id: serverId, p_target_user_id: userId };
  const result =
    action === 'kick'
      ? await db.rpc('kick_member', args)
      : action === 'ban'
        ? await db.rpc('ban_member', {
            ...args,
            p_reason: typeof value === 'string' ? value : null,
          })
        : action === 'unban'
          ? await db.rpc('unban_member', args)
          : await db.rpc('timeout_member', {
              ...args,
              p_duration_minutes: typeof value === 'number' ? value : null,
            });
  check(result.error, `rpc.${action}_member`);
}

export async function loadBans(serverId: string) {
  const db = getSupabase();
  const { data, error } = await db
    .from('bans')
    .select('*')
    .eq('server_id', serverId)
    .order('created_at', { ascending: false });
  check(error, 'bans.select');
  const bans = data ?? [];
  if (!bans.length) return [];
  const profiles = await db
    .from('profiles')
    .select('id, username, display_name')
    .in(
      'id',
      bans.map((b) => b.user_id),
    );
  check(profiles.error, 'profiles.select(bans)');
  return bans.map((b) => ({
    ...b,
    name: profiles.data?.find((p) => p.id === b.user_id)?.display_name ?? 'Usuário',
  }));
}

export async function loadOverrides(channelId: string) {
  const { data, error } = await getSupabase()
    .from('channel_permission_overrides')
    .select('*')
    .eq('channel_id', channelId);
  check(error, 'channel_permission_overrides.select');
  return data ?? [];
}

export async function saveOverride(row: OverrideRow, exists: boolean) {
  const db = getSupabase();
  if (exists) {
    const { data, error } = await db
      .from('channel_permission_overrides')
      .update({ allow_bitmask: row.allow_bitmask, deny_bitmask: row.deny_bitmask })
      .eq('channel_id', row.channel_id)
      .eq('target_type', row.target_type)
      .eq('target_id', row.target_id)
      .select('target_id');
    check(error, 'channel_permission_overrides.update');
    if (!data?.length) throw new FriendlyError('Você não pode editar estas permissões.');
  } else {
    const { error } = await db.from('channel_permission_overrides').insert(row);
    check(error, 'channel_permission_overrides.insert');
  }
}

export async function removeOverride(row: OverrideRow) {
  const { data, error } = await getSupabase()
    .from('channel_permission_overrides')
    .delete()
    .eq('channel_id', row.channel_id)
    .eq('target_type', row.target_type)
    .eq('target_id', row.target_id)
    .select('target_id');
  check(error, 'channel_permission_overrides.delete');
  if (!data?.length) throw new FriendlyError('Você não pode remover esta sobrescrita.');
}
