import { getSupabase } from '../../lib/supabase';

/** A notificação só pede nova leitura: o banco continua decidindo o acesso. */
export async function broadcastPermissionsChanged(serverId: string): Promise<void> {
  const db = getSupabase();
  const topic = `server:${serverId}`;
  const existing = db.getChannels().find((channel) => channel.topic === `realtime:${topic}`);
  const channel = existing ?? db.channel(topic);
  try {
    const result = await channel.send({ type: 'broadcast', event: 'permissions-changed', payload: {} });
    if (result !== 'ok') console.error('[ParadoxMujun] Falha ao avisar mudança de permissões:', result);
  } catch (error) {
    console.error('[ParadoxMujun] Falha ao avisar mudança de permissões:', error);
  } finally {
    if (!existing) await db.removeChannel(channel);
  }
}
