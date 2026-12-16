import type { WorkspaceRole } from '@ktask/contracts';
import type { WorkspaceMember } from '../../domain/workspace.entity';

export interface UpsertWorkspaceMemberInput {
  readonly id: string;
  readonly workspaceId: string;
  readonly userId: string;
  readonly role: WorkspaceRole;
  readonly joinedAt: Date;
}

export interface WorkspaceMemberRepository {
  listActiveByUserId(userId: string): Promise<WorkspaceMember[]>;
  listActiveByUserIds(userIds: readonly string[]): Promise<WorkspaceMember[]>;
  listByWorkspaceId(
    workspaceId: string,
    options?: { activeOnly?: boolean },
  ): Promise<WorkspaceMember[]>;
  findByIdInWorkspace(
    workspaceId: string,
    memberId: string,
  ): Promise<WorkspaceMember | null>;
  findByWorkspaceAndUser(
    workspaceId: string,
    userId: string,
  ): Promise<WorkspaceMember | null>;
  create(input: UpsertWorkspaceMemberInput): Promise<WorkspaceMember>;
  reactivate(
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<WorkspaceMember | null>;
  updateRole(
    workspaceId: string,
    memberId: string,
    role: WorkspaceRole,
  ): Promise<WorkspaceMember | null>;
  deactivate(workspaceId: string, memberId: string): Promise<boolean>;
}

export const WORKSPACE_MEMBER_REPOSITORY = Symbol('WorkspaceMemberRepository');
