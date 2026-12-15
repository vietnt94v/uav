import type { AuthResponse, AuthTokens, User } from '@uav/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  login: (res: AuthResponse) => void;
  setTokens: (tokens: AuthTokens) => void;
  clear: () => void;
}

/** Logged-in user and tokens, saved in localStorage so a page reload keeps the session. */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      login: ({ user, accessToken, refreshToken }) => set({ user, accessToken, refreshToken }),
      setTokens: ({ accessToken, refreshToken }) => set({ accessToken, refreshToken }),
      clear: () => set({ user: null, accessToken: null, refreshToken: null }),
    }),
    { name: 'uav-auth' },
  ),
);
