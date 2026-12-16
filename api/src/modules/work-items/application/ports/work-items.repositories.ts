import type {
  AnyWorkItemType,
  WorkItemLinkType,
  WorkItemPriority,
} from '@ktask/contracts';
import type {
  TimeLog,
  WorkItem,
  WorkItemLink,
  WorkItemReopen,
  WorkItemStatusTransition,
  WorkItemTemplate,
} from '../../domain/work-item.entity';

export interface WorkItemRepository {
  findById(id: string): Promise<WorkItem | null>;
  findByIds(ids: readonly string[]): Promise<WorkItem[]>;
  findByKey(key: string): Promise<WorkItem | null>;
  listByProject(options: {
    projectId: string;
    sprintId?: string;
    assigneeId?: string;
    type?: AnyWorkItemType;
    parentId?: string;
    archived: boolean;
    page: number;
    pageSize: number;
  }): Promise<{ items: WorkItem[]; total: number }>;
  listBacklog(projectId: string): Promise<WorkItem[]>;
  listMine(
    userId: string,
    accessibleProjectIds: readonly string[],
  ): Promise<WorkItem[]>;
  search(
    query: string,
    accessibleProjectIds: readonly string[],
    limit: number,
  ): Promise<WorkItem[]>;
  listChildren(parentId: string): Promise<WorkItem[]>;
  countChildren(parentId: string): Promise<number>;
  hasItemsInStatus(projectId: string, statusId: string): Promise<boolean>;
  countNonArchivedInStatus(
    projectId: string,
    statusId: string,
    sprintId: string | null,
    excludeItemId?: string,
  ): Promise<number>;
  countInProgressByAssignee(
    projectId: string,
    inProgressStatusIds: readonly string[],
  ): Promise<Map<string, number>>;
  maxOrderInStatus(projectId: string, statusId: string): Promise<number>;
  create(input: {
    id: string;
    projectId: string;
    number: number;
    key: string;
    type: AnyWorkItemType;
    title: string;
    description: string | null;
    statusId: string;
    priority: WorkItemPriority;
    storyPoints: number | null;
    assigneeId: string | null;
    reporterId: string | null;
    reporterInherits: boolean;
    sprintId: string | null;
    parentId: string | null;
    dueDate: Date | null;
    estimateHours: number | null;
    order: number;
    labelIds: readonly string[];
    actorId: string;
  }): Promise<WorkItem>;
  update(
    id: string,
    patch: Partial<{
      type: AnyWorkItemType;
      title: string;
      description: string | null;
      statusId: string;
      priority: WorkItemPriority;
      storyPoints: number | null;
      assigneeId: string | null;
      reporterId: string | null;
      reporterInherits: boolean;
      sprintId: string | null;
      parentId: string | null;
      dueDate: Date | null;
      estimateHours: number | null;
      spentHours: number;
      order: number;
      isArchived: boolean;
      archivedAt: Date | null;
      labelIds: readonly string[];
    }> & { actorId: string },
  ): Promise<WorkItem | null>;
  adjustSpentHours(id: string, delta: number): Promise<void>;
  setSprintForItem(id: string, sprintId: string | null, actorId: string): Promise<void>;
  softDelete(id: string, actorId: string, at: Date): Promise<boolean>;
  /** For analytics, queries, auto-archive, and metrics. */
  listAllForProjects(
    projectIds: readonly string[],
    options?: { includeArchived?: boolean },
  ): Promise<WorkItem[]>;
}

export interface WorkItemLinkRepository {
  listForWorkItem(workItemId: string): Promise<WorkItemLink[]>;
  listForWorkItemIds(workItemIds: readonly string[]): Promise<WorkItemLink[]>;
  create(input: {
    id: string;
    sourceId: string;
    targetId: string;
    linkType: WorkItemLinkType;
    actorId: string;
  }): Promise<WorkItemLink>;
  delete(linkId: string, workItemId: string): Promise<boolean>;
}

export interface TimeLogRepository {
  findById(id: string): Promise<TimeLog | null>;
  listByWorkItem(workItemId: string): Promise<TimeLog[]>;
  listByProject(options: {
    projectId: string;
    userId?: string;
    from?: Date;
    to?: Date;
    page: number;
    pageSize: number;
  }): Promise<{ items: TimeLog[]; total: number }>;
  listByWorkItemIds(
    workItemIds: readonly string[],
    options?: { from?: Date; to?: Date },
  ): Promise<TimeLog[]>;
  create(input: {
    id: string;
    workItemId: string;
    projectId: string;
    userId: string;
    hours: number;
    description: string | null;
    loggedAt: Date;
  }): Promise<TimeLog>;
  update(
    id: string,
    patch: { hours?: number; description?: string | null; loggedAt?: Date },
  ): Promise<TimeLog | null>;
  delete(id: string): Promise<boolean>;
}

export interface StatusTransitionRepository {
  record(input: {
    id: string;
    workItemId: string;
    projectId: string;
    fromStatusId: string | null;
    toStatusId: string;
    changedById: string;
    changedAt: Date;
  }): Promise<WorkItemStatusTransition>;
  listForWorkItemIds(
    workItemIds: readonly string[],
  ): Promise<WorkItemStatusTransition[]>;
}

export interface ReopenRepository {
  record(input: {
    id: string;
    workItemId: string;
    projectId: string;
    fromStatusId: string;
    toStatusId: string;
    fromStatusName: string;
    toStatusName: string;
    reopenedByUserId: string;
    reopenedAt: Date;
  }): Promise<WorkItemReopen>;
  listByWorkItem(workItemId: string): Promise<WorkItemReopen[]>;
  countByWorkItemIds(
    workItemIds: readonly string[],
  ): Promise<Map<string, number>>;
  listByProject(
    projectId: string,
    from?: Date,
    to?: Date,
  ): Promise<WorkItemReopen[]>;
}

export interface WorkItemTemplateRepository {
  listByProject(projectId: string): Promise<WorkItemTemplate[]>;
  upsert(input: {
    id: string;
    projectId: string;
    type: AnyWorkItemType;
    body: string;
    actorId: string;
    updatedAt: Date;
  }): Promise<WorkItemTemplate>;
  delete(projectId: string, type: AnyWorkItemType): Promise<boolean>;
}

export const WORK_ITEM_REPOSITORY = Symbol('WorkItemRepository');
export const WORK_ITEM_LINK_REPOSITORY = Symbol('WorkItemLinkRepository');
export const TIME_LOG_REPOSITORY = Symbol('TimeLogRepository');
export const STATUS_TRANSITION_REPOSITORY = Symbol(
  'StatusTransitionRepository',
);
export const REOPEN_REPOSITORY = Symbol('ReopenRepository');
export const WORK_ITEM_TEMPLATE_REPOSITORY = Symbol(
  'WorkItemTemplateRepository',
);
