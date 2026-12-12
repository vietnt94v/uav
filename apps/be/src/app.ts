import express, { type Express } from 'express';
import type { Db } from './db.ts';
import type { AccessTokens } from './lib/tokens.ts';
import { requireAuth } from './middleware/auth.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import { authRouter } from './modules/auth.ts';
import { catalogRouter } from './modules/catalog.ts';
import { flightsRouter } from './modules/flights.ts';
import { roomsRouter } from './modules/rooms.ts';
import { usersRouter } from './modules/users.ts';

export interface AppDeps {
  db: Db;
  tokens: AccessTokens;
  refreshTokenDays: number;
}

/** Tạo app Express (không listen) để server.ts và test dùng chung. */
export function createApp({ db, tokens, refreshTokenDays }: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Cho FE (Vite dev server) gọi API từ origin khác
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin ?? '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const auth = requireAuth(tokens);

  app.get('/health', async (_req, res) => {
    await db.query('SELECT 1');
    res.json({ ok: true });
  });
  app.use(authRouter({ db, tokens, refreshTokenDays, auth }));
  app.use(catalogRouter(db));
  app.use(roomsRouter(db, auth));
  app.use(flightsRouter(db, auth));
  app.use(usersRouter(db, auth));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
