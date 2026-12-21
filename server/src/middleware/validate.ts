import type { Request } from 'express';
import type { z } from 'zod';
import { HttpError } from './errors.js';

/** Validates a request body, answering 400 with the first problem in plain words. */
export function parseBody<T>(schema: z.ZodType<T>, req: Request): T {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    throw new HttpError(
      400,
      'INVALID_INPUT',
      result.error.issues[0]?.message ?? 'Check the form and try again.',
    );
  }
  return result.data;
}
