/** Error with an HTTP status; the error middleware returns it as { error: { code, message, details } }. */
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
export const unauthorized = (message = 'Not logged in or invalid token'): HttpError =>
  new HttpError(401, 'UNAUTHORIZED', message);
export const forbidden = (code: string, message: string): HttpError => new HttpError(403, code, message);
export const notFound = (what: string): HttpError => new HttpError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (code: string, message: string): HttpError => new HttpError(409, code, message);
export const tooManyRequests = (): HttpError =>
  new HttpError(429, 'TOO_MANY_REQUESTS', 'Too many attempts, try again in a minute');
