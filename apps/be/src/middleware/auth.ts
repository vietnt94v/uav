import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { unauthorized } from '../lib/errors.ts';
import type { AccessTokens } from '../lib/tokens.ts';

/** Bắt buộc header `Authorization: Bearer <accessToken>`. */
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

/** Lấy userId đã xác thực (chỉ dùng sau requireAuth). */
export function currentUserId(req: Request): string {
  if (!req.userId) throw unauthorized();
  return req.userId;
}
