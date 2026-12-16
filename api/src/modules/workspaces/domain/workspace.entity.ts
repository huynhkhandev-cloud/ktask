import type { ViewPreferencesDto, WorkspaceRole } from '@ktask/contracts';

export interface Workspace {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly createdBy: string;
}

export interface WorkspaceMember {
  readonly id: string;
  readonly workspaceId: string;
  readonly userId: string;
  readonly role: WorkspaceRole;
  readonly joinedAt: Date;
  readonly isActive: boolean;
}

export interface WorkspaceInvitation {
  readonly id: string;
  readonly workspaceId: string;
  readonly email: string;
  readonly displayName: string | null;
  readonly role: WorkspaceRole;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly acceptedAt: Date | null;
  readonly createdAt: Date;
  readonly createdBy: string;
}

export interface ViewPreference {
  readonly id: string;
  readonly workspaceId: string;
  readonly userId: string;
  readonly projectId: string | null;
  readonly filters: ViewPreferencesDto;
  readonly updatedAt: Date;
}

export function isWorkspaceAdminOrOwner(
  role: WorkspaceRole | undefined | null,
): boolean {
  return role === 'WorkspaceOwner' || role === 'WorkspaceAdmin';
}
