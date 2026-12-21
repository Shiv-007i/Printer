import { apiErrorSchema, healthSchema } from '@campusprint/shared';
import type { z } from 'zod';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Fetches JSON and checks it against a shared schema, so UI code never sees unvalidated data. */
export async function apiFetch<T>(
  path: string,
  schema: z.ZodType<T> | null,
  init?: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { credentials: 'same-origin', ...init });
  } catch {
    throw new ApiRequestError(0, 'UNREACHABLE', "Can't reach CampusPrint. Check your connection.");
  }
  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(body);
    if (parsed.success) {
      throw new ApiRequestError(res.status, parsed.data.error.code, parsed.data.error.message);
    }
    throw new ApiRequestError(res.status, 'UNREACHABLE', "Can't reach CampusPrint right now.");
  }
  return schema ? schema.parse(body) : (undefined as T);
}

export function apiPost<T>(path: string, schema: z.ZodType<T> | null, body?: unknown) {
  return apiFetch(path, schema, {
    method: 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const getHealth = () => apiFetch('/api/health', healthSchema);
