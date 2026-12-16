import type { WorkspaceRole } from '@ktask/contracts';
import type { WorkspaceInvitation } from '../../domain/workspace.entity';

export interface CreateWorkspaceInvitationInput {
  readonly id: string;
  readonly email: string;
  readonly displayName: string | null;
  readonly role: WorkspaceRole;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly createdBy: string;
}

export interface WorkspaceInvitationRepository {
  /** Uses current workspace context (tenant-scoped). */
  listPending(now: Date): Promise<WorkspaceInvitation[]>;
  /** Uses current workspace context (tenant-scoped). */
  findPendingByEmail(email: string): Promise<WorkspaceInvitation | null>;
  /** Uses current workspace context (tenant-scoped). */
  create(input: CreateWorkspaceInvitationInput): Promise<WorkspaceInvitation>;
  /** Uses current workspace context (tenant-scoped). */
  refreshPending(
    id: string,
    patch: {
      displayName: string | null;
      role: WorkspaceRole;
      tokenHash: string;
      expiresAt: Date;
      updatedBy: string;
    },
  ): Promise<WorkspaceInvitation | null>;
  /** Uses current workspace context (tenant-scoped). */
  softDeleteById(id: string, actorId: string, at: Date): Promise<boolean>;
  /** Cross-workspace lookup by token hash (for public preview & accept). */
  findByTokenHashGlobal(tokenHash: string): Promise<WorkspaceInvitation | null>;
  /** Cross-workspace lookup of all pending, unexpired invitations for an email. */
  listPendingByEmailGlobal(
    email: string,
    now: Date,
  ): Promise<WorkspaceInvitation[]>;
  /** Marks invitation accepted atomically across workspaces (returns false if already accepted). */
  markAcceptedGlobal(id: string, acceptedAt: Date): Promise<boolean>;
}

export const WORKSPACE_INVITATION_REPOSITORY = Symbol(
  'WorkspaceInvitationRepository',
);
