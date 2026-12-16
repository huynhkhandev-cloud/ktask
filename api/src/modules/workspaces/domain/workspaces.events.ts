export const WORKSPACE_EVENTS = {
  workspaceCreated: 'workspaces.workspace_created.v1',
  memberRemoved: 'workspaces.member_removed.v1',
} as const;

export interface WorkspaceCreatedEvent {
  readonly workspaceId: string;
  readonly ownerUserId: string;
  readonly grantTrial: boolean;
}

export interface WorkspaceMemberRemovedEvent {
  readonly workspaceId: string;
  readonly userId: string;
}
