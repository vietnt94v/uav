import { MutationCache, QueryClient } from '@tanstack/react-query';
import { toast } from '@/stores/toastStore';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
  // Every failed action (create room, pick UAV, ...) shows its error as a toast
  mutationCache: new MutationCache({ onError: (error) => toast(error.message, 'error') }),
});
