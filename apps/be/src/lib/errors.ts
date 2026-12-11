/** Lỗi có mã HTTP, middleware lỗi sẽ trả về dạng { error: { code, message, details } }. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (code: string, message: string): HttpError => new HttpError(400, code, message);
export const unauthorized = (message = 'Chưa đăng nhập hoặc token không hợp lệ'): HttpError =>
  new HttpError(401, 'UNAUTHORIZED', message);
export const forbidden = (code: string, message: string): HttpError => new HttpError(403, code, message);
export const notFound = (what: string): HttpError => new HttpError(404, 'NOT_FOUND', `Không tìm thấy ${what}`);
export const conflict = (code: string, message: string): HttpError => new HttpError(409, code, message);
