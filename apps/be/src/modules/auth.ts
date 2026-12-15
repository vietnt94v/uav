import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db.ts';
import { conflict, notFound, unauthorized } from '../lib/errors.ts';
import { hashPassword, verifyPassword } from '../lib/password.ts';
import { rateLimiter } from '../lib/rateLimit.ts';
import { type AccessTokens, hashRefreshToken, newRefreshToken } from '../lib/tokens.ts';
import { parse } from '../lib/validate.ts';
import { currentUserId } from '../middleware/auth.ts';
import type { RequestHandler } from 'express';

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(20)
    .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, digits and _'),
  password: z.string().min(6).max(72),
  displayName: z.string().trim().min(1).max(40).optional(),
});

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

const refreshSchema = z.object({ refreshToken: z.string().min(1) });

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  created_at: Date;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  createdAt: Date;
}

export const toPublicUser = (u: UserRow): PublicUser => ({
  id: u.id,
  username: u.username,
  displayName: u.display_name,
  createdAt: u.created_at,
});

interface AuthDeps {
  db: Db;
  tokens: AccessTokens;
  refreshTokenDays: number;
  auth: RequestHandler;
}

export function authRouter({ db, tokens, refreshTokenDays, auth }: AuthDeps): Router {
  const router = Router();
  // Slow down password guessing: per client IP + username
  const limitLogin = rateLimiter(10, 60_000);

  /** Issue a new token pair for the user. */
  async function issueTokens(userId: string) {
    const refresh = newRefreshToken();
    await db.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() + make_interval(days => $3))`,
      [userId, refresh.hash, refreshTokenDays],
    );
    return { accessToken: await tokens.sign(userId), refreshToken: refresh.token };
  }

  router.post('/auth/register', async (req, res) => {
    const body = parse(registerSchema, req.body);
    const exists = await db.query('SELECT 1 FROM users WHERE lower(username) = lower($1)', [body.username]);
    if (exists.rowCount) throw conflict('USERNAME_TAKEN', 'Username is already taken');

    const { rows } = await db.query<UserRow>(
      `INSERT INTO users (username, password_hash, display_name)
       VALUES ($1, $2, $3)
       RETURNING id, username, display_name, created_at`,
      [body.username, await hashPassword(body.password), body.displayName ?? body.username],
    );
    const user = rows[0]!;
    res.status(201).json({ user: toPublicUser(user), ...(await issueTokens(user.id)) });
  });

  router.post('/auth/login', async (req, res) => {
    const body = parse(loginSchema, req.body);
    limitLogin(`${req.ip}:${body.username.toLowerCase()}`);
    const { rows } = await db.query<UserRow & { password_hash: string }>(
      'SELECT id, username, display_name, created_at, password_hash FROM users WHERE lower(username) = lower($1)',
      [body.username],
    );
    const user = rows[0];
    // Same message for wrong username or password, to avoid revealing which usernames exist
    if (!user || !(await verifyPassword(body.password, user.password_hash))) {
      throw unauthorized('Invalid username or password');
    }
    res.json({ user: toPublicUser(user), ...(await issueTokens(user.id)) });
  });

  /** Exchange an old refresh token for a new pair (the old one is revoked). */
  router.post('/auth/refresh', async (req, res) => {
    const { refreshToken } = parse(refreshSchema, req.body);
    const { rows } = await db.query<{ user_id: string }>(
      `UPDATE refresh_tokens SET revoked_at = now()
       WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()
       RETURNING user_id`,
      [hashRefreshToken(refreshToken)],
    );
    const row = rows[0];
    if (!row) throw unauthorized('Refresh token is invalid or expired');
    res.json(await issueTokens(row.user_id));
  });

  router.post('/auth/logout', async (req, res) => {
    const { refreshToken } = parse(refreshSchema, req.body);
    await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [
      hashRefreshToken(refreshToken),
    ]);
    res.status(204).end();
  });

  router.get('/me', auth, async (req, res) => {
    const { rows } = await db.query<UserRow>('SELECT id, username, display_name, created_at FROM users WHERE id = $1', [
      currentUserId(req),
    ]);
    if (!rows[0]) throw notFound('user');
    res.json(toPublicUser(rows[0]));
  });

  return router;
}
