import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { unauthorized } from '../lib/errors.ts';
import type { AccessTokens } from '../lib/tokens.ts';

/** Requires the `Authorization: Bearer <accessToken>` header. */
export function requireAuth(tokens: AccessTokens): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();
    const userId = await tokens.verify(token);
    if (!userId) throw unauthorized();
    req.userId = userId;
    next();
  };
}

/** Get the authenticated userId (only use after requireAuth). */
export function currentUserId(req: Request): string {
  if (!req.userId) throw unauthorized();
  return req.userId;
}
