import type { AuthTokens } from '@uav/shared';
import { useAuthStore } from '@/stores/authStore';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

/** Error returned by the BE as { error: { code, message } } */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

function send(path: string, { method = 'GET', body }: Options, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(BASE_URL + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

// Refresh tokens are single-use, so parallel 401s must share one refresh request
let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, setTokens, clear } = useAuthStore.getState();
  if (!refreshToken) return null;
  const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken } }, null);
  if (!res.ok) {
    clear(); // session is over, the route guard sends the user to /login
    return null;
  }
  const tokens = (await res.json()) as AuthTokens;
  setTokens(tokens);
  return tokens.accessToken;
}

/** Call the BE: adds the access token and refreshes it once on 401. */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let res = await send(path, options, useAuthStore.getState().accessToken);

  if (res.status === 401 && useAuthStore.getState().refreshToken) {
    refreshing ??= refreshAccessToken().finally(() => (refreshing = null));
    const token = await refreshing;
    if (token) res = await send(path, options, token);
  }

  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
    throw new ApiError(res.status, data?.error?.code ?? 'UNKNOWN', data?.error?.message ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
