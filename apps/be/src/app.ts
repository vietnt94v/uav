import express, { type Express } from 'express';
import type { Db } from './db.ts';
import type { AccessTokens } from './lib/tokens.ts';
import { requireAuth } from './middleware/auth.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import { rateLimit } from './middleware/rateLimit.ts';
import { authRouter } from './modules/auth.ts';
import { catalogRouter } from './modules/catalog.ts';
import { flightsRouter } from './modules/flights.ts';
import { roomsRouter } from './modules/rooms.ts';

export interface AppDeps {
  db: Db;
  tokens: AccessTokens;
  refreshTokenDays: number;
}

/** Create the Express app (without listening) so server.ts and tests can share it. */
export function createApp({ db, tokens, refreshTokenDays }: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Allow the FE (Vite dev server) to call the API from another origin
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
  // Endpoints that check a secret (password, invite code): limit guessing
  app.use(['/auth/login', '/auth/register', '/rooms/join'], rateLimit(20));

  app.get('/health', async (_req, res) => {
    await db.query('SELECT 1');
    res.json({ ok: true });
  });
  app.use(authRouter({ db, tokens, refreshTokenDays, auth }));
  app.use(catalogRouter(db));
  app.use(roomsRouter(db, auth));
  app.use(flightsRouter(db, auth));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
