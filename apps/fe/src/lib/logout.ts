import { api } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/stores/authStore';

/** Revoke the refresh token on the BE (best effort) and clear local data. */
export function logout() {
  const { refreshToken, clear } = useAuthStore.getState();
  if (refreshToken) api('/auth/logout', { method: 'POST', body: { refreshToken } }).catch(() => {});
  clear();
  queryClient.clear();
}
