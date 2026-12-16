import type { WorkspaceRole } from '@ktask/contracts';

export interface ResolvedWorkspaceMembership {
  readonly workspaceId: string;
  readonly name: string;
  readonly slug: string;
  readonly role: WorkspaceRole;
}

/**
 * Port implemented by the Workspaces module so core request guards can resolve
 * the active workspace without importing any business module.
 */
export interface WorkspaceMembershipReader {
  listActiveForUser(userId: string): Promise<ResolvedWorkspaceMembership[]>;
}

export const WORKSPACE_MEMBERSHIP_READER = Symbol('WorkspaceMembershipReader');
