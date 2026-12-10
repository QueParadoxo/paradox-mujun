import { beforeEach, describe, expect, it, vi } from 'vitest';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ getSupabase: () => ({ rpc }) }));
import { fetchChannelPermissions } from './channelPermissions';
beforeEach(() => rpc.mockReset());
describe('permissões do canal', () => {
  it('consulta os dois bits com os parâmetros da função', async () => {
    rpc
      .mockResolvedValue({ data: false, error: null })
      .mockResolvedValueOnce({ data: true, error: null });
    await expect(fetchChannelPermissions('canal', 'usuário')).resolves.toEqual({
      canSend: true,
      canManage: false,
      canAttach: false,
      canReact: false,
      canPin: false,
      canMentionEveryone: false,
    });
    expect(rpc).toHaveBeenNthCalledWith(1, 'has_channel_permission', {
      p_channel_id: 'canal',
      p_user_id: 'usuário',
      p_required_bit: 3,
    });
    expect(rpc).toHaveBeenNthCalledWith(2, 'has_channel_permission', {
      p_channel_id: 'canal',
      p_user_id: 'usuário',
      p_required_bit: 32,
    });
  });
});
