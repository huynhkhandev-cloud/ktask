import type { NextFunction, Request, Response } from 'express';
import { ValidationError } from '../errors/app-error';

function findDollarKey(value: unknown, path: string[] = []): string | null {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const found = findDollarKey(value[i], [...path, String(i)]);
      if (found) return found;
    }
    return null;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, nested] of Object.entries(
      value as Record<string, unknown>,
    )) {
      const nextPath = [...path, key];
      if (key.startsWith('$')) return nextPath.join('.');
      const found = findDollarKey(nested, nextPath);
      if (found) return found;
    }
  }
  return null;
}

/** Rejects input keys starting with `$` to prevent MongoDB operator injection. */
export function sanitizeMongoMiddleware(
  request: Request,
  _response: Response,
  next: NextFunction,
): void {
  const badBodyKey = findDollarKey(request.body);
  if (badBodyKey) {
    next(
      new ValidationError([
        { field: badBodyKey, message: 'Input keys may not start with "$".' },
      ]),
    );
    return;
  }
  const badQueryKey = findDollarKey(request.query);
  if (badQueryKey) {
    next(
      new ValidationError([
        { field: badQueryKey, message: 'Input keys may not start with "$".' },
      ]),
    );
    return;
  }
  next();
}
