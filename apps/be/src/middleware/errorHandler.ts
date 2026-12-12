import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from '../lib/errors.ts';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: 'ROUTE_NOT_FOUND', message: `No API ${req.method} ${req.path}` } });
};

/** Every error is returned in the same JSON shape. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  // Malformed JSON body
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Body is not valid JSON' } });
    return;
  }
  // PostgreSQL unique constraint violation
  if (typeof err === 'object' && err !== null && 'code' in err && err.code === '23505') {
    res.status(409).json({ error: { code: 'DUPLICATE', message: 'Data already exists' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Internal server error' } });
};
