import { SetMetadata } from '@nestjs/common';

export const TOLERATE_STALE_WORKSPACE_KEY = 'ktask:tolerate-stale-workspace';

/**
 * Allows a stale or unknown `X-Workspace-Id` header so clients can recover
 * (e.g. `GET /api/identity/me` and `POST /api/identity/workspaces`).
 */
export const TolerateStaleWorkspace = () =>
  SetMetadata(TOLERATE_STALE_WORKSPACE_KEY, true);
