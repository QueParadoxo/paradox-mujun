import { getSupabase } from '../../lib/supabase';
import { FriendlyError, friendlyDataError, logSupabaseError } from '../../lib/errors';
import { profileToUser } from '../profile/profileMapping';
import { sortDms, type DmEntry, type FriendEntry } from './socialModel';
function fail(context: string, error: unknown): never {
  logSupabaseError(context, error);
  throw new FriendlyError(friendlyDataError(error));
}
const profileColumns =
  'id, username, display_name, avatar_url, banner_url, accent_color, bio, status_preference, custom_status_text, custom_status_emoji, created_at, updated_at';
export async function fetchFriends(userId: string): Promise<FriendEntry[]> {
  const db = getSupabase();
  const { data: relations, error } = await db
    .from('friendships')
    .select('*')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
  if (error) fail('friendships.select', error);
  const ids = relations.map((f) => (f.requester_id === userId ? f.addressee_id : f.requester_id));
  if (!ids.length) return [];
  const { data: profiles, error: profileError } = await db
    .from('profiles')
    .select(profileColumns)
    .in('id', ids);
  if (profileError) fail('profiles.select(friends)', profileError);
  const byId = new Map(profiles.map((p) => [p.id, profileToUser(p)]));
  return relations.flatMap((relation) => {
    const user = byId.get(
      relation.requester_id === userId ? relation.addressee_id : relation.requester_id,
    );
    return user ? [{ relation, user }] : [];
  });
}
export async function fetchDms(userId: string): Promise<DmEntry[]> {
  const db = getSupabase();
  const { data: participants, error } = await db
    .from('dm_participants')
    .select('*')
    .eq('user_id', userId)
    .eq('is_hidden', false);
  if (error) fail('dm_participants.select', error);
  if (!participants.length) return [];
  const { data: channels, error: channelError } = await db
    .from('dm_channels')
    .select('*')
    .in(
      'id',
      participants.map((p) => p.dm_channel_id),
    )
    .eq('is_group', false);
  if (channelError) fail('dm_channels.select', channelError);
  const others = channels
    .map((c) => c.pair_key?.split(':').find((id) => id !== userId))
    .filter((id): id is string => Boolean(id));
  if (!others.length) return [];
  const { data: profiles, error: profileError } = await db
    .from('profiles')
    .select(profileColumns)
    .in('id', others);
  if (profileError) fail('profiles.select(dms)', profileError);
  const byId = new Map(profiles.map((p) => [p.id, profileToUser(p)]));
  return sortDms(
    channels.flatMap((c) => {
      const id = c.pair_key?.split(':').find((v) => v !== userId);
      const user = id ? byId.get(id) : undefined;
      return user ? [{ id: c.id, user, lastMessageAt: c.last_message_at }] : [];
    }),
  );
}
export async function sendFriendRequest(username: string) {
  const { error } = await getSupabase().rpc('send_friend_request', { p_username: username.trim() });
  if (error) {
    logSupabaseError('rpc.send_friend_request', error);
    if (error.code === '42501')
      throw new FriendlyError('Não foi possível enviar o pedido devido a um bloqueio.');
    throw new FriendlyError(friendlyDataError(error));
  }
}
export async function friendAction(
  id: string,
  action: 'accept' | 'decline' | 'cancel' | 'remove' | 'unblock',
) {
  const { error } = await getSupabase().rpc('respond_friend_request', {
    p_friendship_id: id,
    p_action: action,
  });
  if (error) fail('rpc.respond_friend_request', error);
}
export async function blockUser(id: string) {
  const { error } = await getSupabase().rpc('block_user', { p_target_user_id: id });
  if (error) fail('rpc.block_user', error);
}
export async function openDm(id: string) {
  const { data, error } = await getSupabase().rpc('get_or_create_dm', { p_other_user_id: id });
  if (error) fail('rpc.get_or_create_dm', error);
  return data;
}
export async function hideDm(id: string, userId: string) {
  const { data, error } = await getSupabase()
    .from('dm_participants')
    .update({ is_hidden: true })
    .eq('dm_channel_id', id)
    .eq('user_id', userId)
    .select('dm_channel_id');
  if (error) fail('dm_participants.update', error);
  if (!data.length) throw new FriendlyError('Não foi possível fechar esta conversa.');
}
