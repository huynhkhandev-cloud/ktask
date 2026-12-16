import type { ProjectRole } from '@ktask/contracts';

export const PROJECT_EVENTS = {
  created: 'projects.created.v1',
  updated: 'projects.updated.v1',
  deleted: 'projects.deleted.v1',
  memberAdded: 'projects.member_added.v1',
  memberRoleChanged: 'projects.member_role_changed.v1',
  memberRemoved: 'projects.member_removed.v1',
} as const;

export interface ProjectChangedEvent {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly actorId: string;
  readonly changes?: ReadonlyArray<{
    field: string;
    oldValue: string | null;
    newValue: string | null;
  }>;
}

export interface ProjectMemberEvent {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly userId: string;
  readonly role: ProjectRole;
  readonly previousRole?: ProjectRole;
  readonly actorId: string;
}
