export const WORK_ITEM_EVENTS = {
  created: 'work_item.created.v1',
  updated: 'work_item.updated.v1',
  statusChanged: 'work_item.status_changed.v1',
  assigned: 'work_item.assigned.v1',
  archived: 'work_item.archived.v1',
  unarchived: 'work_item.unarchived.v1',
  deleted: 'work_item.deleted.v1',
} as const;

export interface FieldChange {
  readonly field: string;
  readonly oldValue: string | null;
  readonly newValue: string | null;
}

export interface WorkItemEventPayload {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly workItemId: string;
  readonly workItemKey: string;
  readonly workItemTitle: string;
  readonly actorId: string;
  readonly assigneeId?: string | null;
  readonly previousAssigneeId?: string | null;
  readonly fromStatusId?: string | null;
  readonly toStatusId?: string | null;
  readonly fromStatusName?: string | null;
  readonly toStatusName?: string | null;
  readonly changes?: readonly FieldChange[];
}
