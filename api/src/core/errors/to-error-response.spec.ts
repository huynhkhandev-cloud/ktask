import { NotFoundException } from '@nestjs/common';
import {
  ConflictError,
  FeatureNotInPlanError,
  ForbiddenError,
  QuotaExceededError,
  ValidationError,
  WorkspaceAccessDeniedError,
} from './app-error';
import { toErrorResponse } from './to-error-response';

describe('toErrorResponse', () => {
  it('maps business errors to their status', () => {
    expect(toErrorResponse(new ConflictError('Taken.'))).toEqual({
      status: 409,
      body: { error: 'Taken.' },
    });
    expect(toErrorResponse(new ForbiddenError('No.')).status).toBe(403);
  });

  it('carries codes and extra data', () => {
    expect(
      toErrorResponse(new WorkspaceAccessDeniedError()).body,
    ).toMatchObject({ code: 'workspace_access_denied' });
    expect(
      toErrorResponse(new QuotaExceededError('Seats', 5, 5)).body,
    ).toMatchObject({
      code: 'quota_exceeded',
      limit: 'Seats',
      used: 5,
      max: 5,
    });
    expect(
      toErrorResponse(new FeatureNotInPlanError('Mcp', 'Team')).body,
    ).toMatchObject({ feature: 'Mcp', requiredFamily: 'Team' });
  });

  it('lists field errors for validation failures', () => {
    const error = new ValidationError([{ field: 'name', message: 'Required' }]);
    expect(toErrorResponse(error)).toEqual({
      status: 400,
      body: {
        error: 'Validation failed',
        errors: [{ field: 'name', message: 'Required' }],
      },
    });
  });

  it('keeps the status of framework exceptions', () => {
    expect(toErrorResponse(new NotFoundException('Nope')).status).toBe(404);
  });

  it('turns a duplicate key into a conflict without driver details', () => {
    const driver = Object.assign(new Error('E11000 dup key: secret@x.io'), {
      code: 11000,
    });
    expect(toErrorResponse(driver)).toEqual({
      status: 409,
      body: { error: 'That record already exists.' },
    });
  });

  it('keeps client errors raised by body parsing', () => {
    const parse = Object.assign(new SyntaxError('bad json'), { status: 400 });
    expect(toErrorResponse(parse).status).toBe(400);
  });

  it('never leaks unexpected errors', () => {
    expect(toErrorResponse(new Error('password=hunter2'))).toEqual({
      status: 500,
      body: { error: 'Internal server error' },
    });
  });
});
