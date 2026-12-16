import { ERROR_CODES, type FieldError } from '@ktask/contracts';

/** Base class for expected failures. Its message is safe to show to users. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details: Readonly<Record<string, unknown>> = {},
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(errors: readonly FieldError[]) {
    super('Validation failed', 400, undefined, { errors });
  }
}

export class BadRequestError extends AppError {
  constructor(
    message: string,
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message, 400, code, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required.') {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message: string,
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message, 403, code, details);
  }
}

export class WorkspaceAccessDeniedError extends ForbiddenError {
  constructor() {
    super(
      'You do not have access to this workspace.',
      ERROR_CODES.workspaceAccessDenied,
    );
  }
}

export class FeatureNotInPlanError extends ForbiddenError {
  constructor(feature: string, requiredFamily: string) {
    super(
      'Your plan does not include this feature.',
      ERROR_CODES.featureNotInPlan,
      {
        feature,
        requiredFamily,
      },
    );
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found.') {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(
    message: string,
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message, 409, code, details);
  }
}

export class QuotaExceededError extends ConflictError {
  constructor(limit: string, used: number, max: number) {
    super(
      'You have reached the limit of your plan.',
      ERROR_CODES.quotaExceeded,
      {
        limit,
        used,
        max,
      },
    );
  }
}

export class TooManyRequestsError extends AppError {
  constructor(
    message = 'Too many requests. Please try again later.',
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message, 429, code, details);
  }
}
