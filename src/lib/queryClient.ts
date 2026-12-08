import { QueryClient } from '@tanstack/react-query';

/** Cache único do TanStack Query; é zerado (`clear()`) na troca de conta. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 60_000,
    },
  },
});
