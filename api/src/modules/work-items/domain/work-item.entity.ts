import type {
  AnyWorkItemType,
  WorkItemLinkType,
  WorkItemPriority,
} from '@ktask/contracts';

export interface WorkItem {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly number: number;
  readonly key: string;
  readonly type: AnyWorkItemType;
  readonly title: string;
  readonly description: string | null;
  readonly statusId: string;
  readonly priority: WorkItemPriority;
  readonly storyPoints: number | null;
  readonly assigneeId: string | null;
  readonly reporterId: string | null;
  readonly reporterInherits: boolean;
  readonly sprintId: string | null;
  readonly parentId: string | null;
  readonly dueDate: Date | null;
  readonly estimateHours: number | null;
  readonly spentHours: number;
  readonly order: number;
  readonly isArchived: boolean;
  readonly archivedAt: Date | null;
  readonly labelIds: readonly string[];
  readonly createdAt: Date;
  readonly createdBy: string;
  readonly updatedAt: Date;
  readonly updatedBy: string;
}

export interface WorkItemLink {
  readonly id: string;
  readonly workspaceId: string;
  readonly sourceId: string;
  readonly targetId: string;
  readonly linkType: WorkItemLinkType;
  readonly createdAt: Date;
  readonly createdBy: string;
}

export interface TimeLog {
  readonly id: string;
  readonly workspaceId: string;
  readonly workItemId: string;
  readonly projectId: string;
  readonly userId: string;
  readonly hours: number;
  readonly description: string | null;
  readonly loggedAt: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface WorkItemStatusTransition {
  readonly id: string;
  readonly workspaceId: string;
  readonly workItemId: string;
  readonly projectId: string;
  readonly fromStatusId: string | null;
  readonly toStatusId: string;
  readonly changedById: string;
  readonly changedAt: Date;
}

export interface WorkItemReopen {
  readonly id: string;
  readonly workspaceId: string;
  readonly workItemId: string;
  readonly projectId: string;
  readonly fromStatusId: string;
  readonly toStatusId: string;
  readonly fromStatusName: string;
  readonly toStatusName: string;
  readonly reopenedByUserId: string;
  readonly reopenedAt: Date;
}

export interface WorkItemTemplate {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly type: AnyWorkItemType;
  readonly body: string;
  readonly updatedAt: Date;
  readonly updatedBy: string;
}
