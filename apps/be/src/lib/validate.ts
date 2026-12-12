import type { z } from 'zod';
import { HttpError } from './errors.ts';

/** Validate data with a zod schema; on failure throw a 400 with per-field details. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid data', details);
  }
  return result.data;
}
