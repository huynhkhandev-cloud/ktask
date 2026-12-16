import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticationContext } from '@nestjs/authentication';
import { WORKSPACE_HEADER } from '@ktask/contracts';
import type { Request } from 'express';
import { setRequestWorkspace } from '../context/request-context';
import { WorkspaceAccessDeniedError } from '../errors/app-error';
import {
  WORKSPACE_MEMBERSHIP_READER,
  type WorkspaceMembershipReader,
} from '../ports/workspace-resolver';
import type { Principal } from './principal';
import { TOLERATE_STALE_WORKSPACE_KEY } from './tolerate-stale-workspace.decorator';

/**
 * Runs after `AuthenticationGuard` and binds the request's workspace context.
 * Order (docs/00-architecture.md):
 * 1. workspace bound to the credential
 * 2. OAuth grant's allowed workspaces (header -> grant default)
 * 3. `X-Workspace-Id` header validated against memberships (403 unless tolerated)
 * 4. user's `lastWorkspaceId`
 * 5. first active membership
 */
@Injectable()
export class WorkspaceResolutionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authContext: AuthenticationContext,
    @Optional()
    @Inject(WORKSPACE_MEMBERSHIP_READER)
    private readonly memberships?: WorkspaceMembershipReader,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const request = context.switchToHttp().getRequest<
      Request & { user?: Principal }
    >();
    const principal = this.authContext.user ?? request.user;
    if (!principal || !this.memberships) return true;

    const tolerateStale = this.reflector.getAllAndOverride<boolean>(
      TOLERATE_STALE_WORKSPACE_KEY,
      [context.getHandler(), context.getClass()],
    );

    const rawHeader = request.headers[WORKSPACE_HEADER];
    const requestedId =
      typeof rawHeader === 'string' && rawHeader.trim().length > 0
        ? rawHeader.trim()
        : undefined;

    const activeMemberships = await this.memberships.listActiveForUser(
      principal.userId,
    );
    const allowedSet = principal.workspaceIds
      ? new Set(principal.workspaceIds)
      : null;
    const eligible = allowedSet
      ? activeMemberships.filter((m) => allowedSet.has(m.workspaceId))
      : activeMemberships;

    const byId = new Map(eligible.map((m) => [m.workspaceId, m]));

    // 1. Workspace bound to credential
    if (principal.boundWorkspaceId) {
      if (requestedId && requestedId !== principal.boundWorkspaceId) {
        throw new WorkspaceAccessDeniedError();
      }
      const bound = byId.get(principal.boundWorkspaceId);
      if (bound) setRequestWorkspace(bound.workspaceId, bound.role);
      return true;
    }

    // 2 & 3. Explicit X-Workspace-Id header
    if (requestedId) {
      const matched = byId.get(requestedId);
      if (matched) {
        setRequestWorkspace(matched.workspaceId, matched.role);
        return true;
      }
      if (!tolerateStale) {
        throw new WorkspaceAccessDeniedError();
      }
    }

    // 4. User's lastWorkspaceId
    if (principal.lastWorkspaceId) {
      const remembered = byId.get(principal.lastWorkspaceId);
      if (remembered) {
        setRequestWorkspace(remembered.workspaceId, remembered.role);
        return true;
      }
    }

    // 5. First active membership
    const first = eligible[0];
    if (first) {
      setRequestWorkspace(first.workspaceId, first.role);
    }

    return true;
  }
}
