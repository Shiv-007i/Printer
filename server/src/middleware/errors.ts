import type { ApiError } from '@campusprint/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';

/** Throw this from a route to send a specific status, code and user-facing message. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const body = (code: string, message: string): ApiError => ({ error: { code, message } });

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json(body('NOT_FOUND', 'Nothing was found at this address.'));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof HttpError) {
    res.status(err.status).json(body(err.code, err.message));
    return;
  }

  // Express's own body parser reports bad client input with a 4xx status.
  const status = (err as { status?: unknown } | undefined)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json(body('BAD_REQUEST', 'The request could not be read.'));
    return;
  }

  console.error(err);
  res.status(500).json(body('INTERNAL_ERROR', 'Something went wrong on our side. Try again.'));
};
