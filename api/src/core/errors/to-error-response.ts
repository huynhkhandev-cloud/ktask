import { HttpException } from '@nestjs/common';
import { AuthenticationError } from '@nestjs/authentication';
import type { ErrorBody } from '@ktask/contracts';
import { AppError } from './app-error';

export interface ErrorResponse {
  status: number;
  body: ErrorBody & Record<string, unknown>;
}

const DUPLICATE_KEY = 11000;

export function toErrorResponse(exception: unknown): ErrorResponse {
  if (exception instanceof AppError) {
    return {
      status: exception.status,
      body: {
        error: exception.message,
        ...(exception.code ? { code: exception.code } : {}),
        ...exception.details,
      },
    };
  }
  if (exception instanceof AuthenticationError) {
    return {
      status: exception.status,
      body: {
        error: exception.message || 'Authentication required.',
        ...(exception.code ? { code: exception.code } : {}),
        ...exception.details,
      },
    };
  }
  if (exception instanceof HttpException) {
    const response = exception.getResponse();
    if (typeof response === 'object' && response !== null) {
      const record = response as Record<string, unknown>;
      const rawMessage = record.message;
      const message = Array.isArray(rawMessage)
        ? rawMessage.join('; ')
        : typeof rawMessage === 'string'
          ? rawMessage
          : typeof record.error === 'string'
            ? record.error
            : exception.message;
      const code =
        typeof record.code === 'string'
          ? record.code
          : typeof record.errorCode === 'string'
            ? record.errorCode
            : undefined;
      return {
        status: exception.getStatus(),
        body: {
          error: message,
          ...(code ? { code } : {}),
        },
      };
    }
    return {
      status: exception.getStatus(),
      body: { error: typeof response === 'string' ? response : exception.message },
    };
  }
  const raw = (exception ?? {}) as { code?: unknown; status?: unknown };
  if (raw.code === DUPLICATE_KEY) {
    return { status: 409, body: { error: 'That record already exists.' } };
  }
  // Errors raised by Express body parsing carry their own 4xx status.
  if (typeof raw.status === 'number' && raw.status >= 400 && raw.status < 500) {
    return { status: raw.status, body: { error: 'The request is not valid.' } };
  }
  return { status: 500, body: { error: 'Internal server error' } };
}
