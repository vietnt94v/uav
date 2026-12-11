import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from '../lib/errors.ts';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: 'ROUTE_NOT_FOUND', message: `Không có API ${req.method} ${req.path}` } });
};

/** Mọi lỗi đều trả về cùng 1 dạng JSON. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  // Body JSON sai cú pháp
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Body không phải JSON hợp lệ' } });
    return;
  }
  // Lỗi trùng khóa unique của PostgreSQL
  if (typeof err === 'object' && err !== null && 'code' in err && err.code === '23505') {
    res.status(409).json({ error: { code: 'DUPLICATE', message: 'Dữ liệu đã tồn tại' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Lỗi máy chủ' } });
};
