import type { z } from 'zod';
import { HttpError } from './errors.ts';

/** Kiểm tra dữ liệu bằng zod schema, sai thì ném lỗi 400 kèm chi tiết từng trường. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', details);
  }
  return result.data;
}
