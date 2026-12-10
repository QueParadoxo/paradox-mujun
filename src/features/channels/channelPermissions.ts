import { getSupabase } from '../../lib/supabase';
import { FriendlyError, logSupabaseError } from '../../lib/errors';

export async function fetchChannelPermissions(channelId: string, userId: string) {
  const db = getSupabase();
  try {
    const check = async (bit: number) => {
      const { data, error } = await db.rpc('has_channel_permission', {
        p_channel_id: channelId,
        p_user_id: userId,
        p_required_bit: bit,
      });
      if (error) throw error;
      return data === true;
    };
    const [canSend, canManage, canAttach, canReact, canPin, canMentionEveryone] = await Promise.all(
      [check(3), check(32), check(7), check(9), check(64), check(16)],
    );
    return { canSend, canManage, canAttach, canReact, canPin, canMentionEveryone };
  } catch (error) {
    logSupabaseError('permissions.channel', error);
    throw new FriendlyError(
      'Não foi possível verificar as permissões deste canal. Tente novamente.',
    );
  }
}
