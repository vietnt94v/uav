import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createDb, type Db } from '../src/db.ts';
import { AccessTokens } from '../src/lib/tokens.ts';
import { migrate, resetSchema } from '../scripts/migrate-lib.ts';
import { seedStatic } from '../scripts/seed-lib.ts';

export interface TestApi {
  db: Db;
  request: <T = any>(method: string, path: string, opts?: { body?: unknown; token?: string }) => Promise<{ status: number; body: T }>;
  /** Register a new user, returns token + id */
  register: (username: string) => Promise<{ token: string; refreshToken: string; userId: string }>;
  close: () => Promise<void>;
}

/** Start the app on a clean test DB (drop schema, migrate, seed static data) on a random port. */
export async function setupTestApi(): Promise<TestApi> {
  const config = loadConfig();
  if (!config.DATABASE_URL.includes('test')) throw new Error('Test DATABASE_URL must point to a DB whose name contains "test"');
  const db = createDb(config.DATABASE_URL);
  await resetSchema(db);
  await migrate(db);
  await seedStatic(db);

  const app = createApp({ db, tokens: new AccessTokens(config.JWT_SECRET, '15m'), refreshTokenDays: 7 });
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const request: TestApi['request'] = async (method, path, opts = {}) => {
    const headers: Record<string, string> = {};
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    const res = await fetch(base + path, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };

  const register: TestApi['register'] = async (username) => {
    const res = await request('POST', '/auth/register', { body: { username, password: 'secret123' } });
    if (res.status !== 201) throw new Error(`register ${username} failed: ${JSON.stringify(res.body)}`);
    return { token: res.body.accessToken, refreshToken: res.body.refreshToken, userId: res.body.user.id };
  };

  return {
    db,
    request,
    register,
    close: async () => {
      await new Promise((r) => server.close(r));
      await db.end();
    },
  };
}
