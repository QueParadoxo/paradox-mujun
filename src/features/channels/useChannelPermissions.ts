import { useQuery } from '@tanstack/react-query';
import { useUserId } from '../auth/useAuth';
import { fetchChannelPermissions } from './channelPermissions';
export function useChannelPermissions(channelId: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: ['channel-permissions', userId, channelId],
    queryFn: () => fetchChannelPermissions(channelId!, userId!),
    enabled: Boolean(channelId && userId),
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    staleTime: 0,
    retry: false,
  });
}
