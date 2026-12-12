import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Db } from '../db.ts';
import { notFound } from '../lib/errors.ts';
import { parse } from '../lib/validate.ts';
import { currentUserId } from '../middleware/auth.ts';
import { toPublicUser, type UserRow } from './auth.ts';

const listQuery = z.object({
  q: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const idParams = z.object({ id: z.uuid() });
const updateMeBody = z.object({
  displayName: z.string().trim().min(1).max(40),
});

const USER_COLUMNS = 'id, username, display_name, created_at';

export function usersRouter(db: Db, auth: RequestHandler): Router {
  const router = Router();

  // GET /users?q=pil&limit=10
  router.get('/users', async (req, res) => {
    const { q, limit } = parse(listQuery, req.query);
    const { rows } = await db.query<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users
       WHERE $1::text IS NULL OR username ILIKE '%' || $1 || '%'
       ORDER BY created_at DESC
       LIMIT $2`,
      [q ?? null, limit],
    );
    res.json(rows.map(toPublicUser));
  });

  // GET /users/:id
  router.get('/users/:id', async (req, res) => {
    const { id } = parse(idParams, req.params);
    const { rows } = await db.query<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
    if (!rows[0]) throw notFound('user');
    res.json(toPublicUser(rows[0]));
  });

  // PATCH /me  🔒
  router.patch('/me', auth, async (req, res) => {
    const body = parse(updateMeBody, req.body);
    const { rows } = await db.query<UserRow>(
      `UPDATE users SET display_name = $1 WHERE id = $2 RETURNING ${USER_COLUMNS}`,
      [body.displayName, currentUserId(req)],
    );
    if (!rows[0]) throw notFound('user');
    res.json(toPublicUser(rows[0]));
  });

  return router;
}
