import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { fail } from '../utils/apiResponse';

export function notFound(_req: Request, res: Response) {
  return fail(res, 'Route not found', 404);
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return fail(res, err.message, err.statusCode, err.errors);
  }

  if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'ZodError') {
    return fail(res, 'Validation failed', 422, err);
  }

  console.error('[Error]', err);
  const message = err instanceof Error ? err.message : 'Internal server error';
  return fail(res, process.env.NODE_ENV === 'production' ? 'Internal server error' : message, 500);
}
