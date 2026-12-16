import { z } from 'zod';

export const WORK_ITEM_TYPES = ['Epic', 'Story', 'Task', 'Bug'] as const;
export type WorkItemType = (typeof WORK_ITEM_TYPES)[number];

export const ALL_WORK_ITEM_TYPES = [
  'Epic',
  'Story',
  'Task',
  'Bug',
  'Subtask',
] as const;
export type AnyWorkItemType = (typeof ALL_WORK_ITEM_TYPES)[number];

export const WORK_ITEM_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export type WorkItemPriority = (typeof WORK_ITEM_PRIORITIES)[number];

export const WORK_ITEM_LINK_TYPES = [
  'Blocks',
  'IsBlockedBy',
  'RelatesTo',
  'Duplicates',
  'IsDuplicatedBy',
] as const;
export type WorkItemLinkType = (typeof WORK_ITEM_LINK_TYPES)[number];

export const createWorkItemSchema = z.object({
  projectId: z.string().trim().min(1, 'Project ID is required.'),
  type: z.enum(WORK_ITEM_TYPES),
  title: z
    .string()
    .trim()
    .min(1, 'Title is required.')
    .max(500, 'Title must be at most 500 characters.'),
  description: z
    .string()
    .max(50_000, 'Description must be at most 50,000 characters.')
    .optional()
    .nullable(),
  statusId: z.string().trim().min(1).optional(),
  priority: z.enum(WORK_ITEM_PRIORITIES).default('Medium'),
  storyPoints: z.number().min(0).max(200).nullable().optional(),
  assigneeId: z.string().trim().min(1).nullable().optional(),
  reporterId: z.string().trim().min(1).nullable().optional(),
  inheritReporter: z.boolean().optional(),
  sprintId: z.string().trim().min(1).nullable().optional(),
  parentId: z.string().trim().min(1).nullable().optional(),
  dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  estimateHours: z.number().min(0).nullable().optional(),
  labelIds: z.array(z.string().trim().min(1)).max(50).optional(),
});
export type CreateWorkItemInput = z.infer<typeof createWorkItemSchema>;

export const batchCreateChildWorkItemsSchema = z.object({
  items: z
    .array(
      z.object({
        type: z.enum(WORK_ITEM_TYPES).optional(),
        title: z.string().trim().min(1).max(500),
        description: z.string().max(50_000).optional().nullable(),
        priority: z.enum(WORK_ITEM_PRIORITIES).default('Medium'),
        storyPoints: z.number().min(0).max(200).nullable().optional(),
        assigneeId: z.string().trim().min(1).nullable().optional(),
      }),
    )
    .min(1, 'Provide between 1 and 20 child items.')
    .max(20, 'Provide between 1 and 20 child items.'),
});
export type BatchCreateChildWorkItemsInput = z.infer<
  typeof batchCreateChildWorkItemsSchema
>;

export const updateWorkItemSchema = z.object({
  type: z.enum(ALL_WORK_ITEM_TYPES).optional(),
  title: z.string().trim().min(1).max(500).optional(),
  description: z.string().max(50_000).nullable().optional(),
  statusId: z.string().trim().min(1).optional(),
  priority: z.enum(WORK_ITEM_PRIORITIES).optional(),
  storyPoints: z.number().min(0).max(200).nullable().optional(),
  assigneeId: z.string().trim().min(1).nullable().optional(),
  reporterId: z.string().trim().min(1).nullable().optional(),
  inheritReporter: z.boolean().optional(),
  sprintId: z.string().trim().min(1).nullable().optional(),
  parentId: z.string().trim().min(1).nullable().optional(),
  dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  estimateHours: z.number().min(0).nullable().optional(),
});
export type UpdateWorkItemInput = z.infer<typeof updateWorkItemSchema>;

export const moveWorkItemSchema = z.object({
  statusId: z.string().trim().min(1, 'Status ID is required.'),
  order: z.number().min(0),
});
export type MoveWorkItemInput = z.infer<typeof moveWorkItemSchema>;

export const reparentWorkItemSchema = z.object({
  parentId: z.string().trim().min(1).nullable(),
});
export type ReparentWorkItemInput = z.infer<typeof reparentWorkItemSchema>;

export const assignWorkItemSchema = z.object({
  assigneeId: z.string().trim().min(1).nullable(),
});
export type AssignWorkItemInput = z.infer<typeof assignWorkItemSchema>;

export const setWorkItemLabelsSchema = z.object({
  labelIds: z.array(z.string().trim().min(1)).max(50),
});
export type SetWorkItemLabelsInput = z.infer<typeof setWorkItemLabelsSchema>;

export const createTimeLogSchema = z.object({
  hours: z
    .number()
    .gt(0, 'Hours must be greater than 0.')
    .max(1000, 'Hours must be at most 1000.'),
  description: z
    .string()
    .max(2000, 'Note must be at most 2000 characters.')
    .optional()
    .nullable(),
  loggedAt: z.string().datetime({ offset: true }).optional(),
});
export type CreateTimeLogInput = z.infer<typeof createTimeLogSchema>;

export const updateTimeLogSchema = createTimeLogSchema.partial();
export type UpdateTimeLogInput = z.infer<typeof updateTimeLogSchema>;

export const createWorkItemLinkSchema = z.object({
  targetId: z.string().trim().min(1, 'Target work item ID is required.'),
  linkType: z.enum(WORK_ITEM_LINK_TYPES),
});
export type CreateWorkItemLinkInput = z.infer<typeof createWorkItemLinkSchema>;

export const saveWorkItemTemplateSchema = z.object({
  projectId: z.string().trim().min(1),
  type: z.enum(ALL_WORK_ITEM_TYPES),
  body: z
    .string()
    .max(10_000, 'Template body must be at most 10,000 characters.'),
});
export type SaveWorkItemTemplateInput = z.infer<
  typeof saveWorkItemTemplateSchema
>;

export const listWorkItemsQuerySchema = z.object({
  sprintId: z.string().optional(),
  assigneeId: z.string().optional(),
  type: z.enum(ALL_WORK_ITEM_TYPES).optional(),
  parentId: z.string().optional(),
  archived: z.stringbool().default(false),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(100),
});
export type ListWorkItemsQuery = z.infer<typeof listWorkItemsQuerySchema>;

export const listProjectTimeLogsQuerySchema = z.object({
  userId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export type ListProjectTimeLogsQuery = z.infer<
  typeof listProjectTimeLogsQuerySchema
>;

export const searchWorkItemsQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type SearchWorkItemsQuery = z.infer<typeof searchWorkItemsQuerySchema>;

export interface WorkItemReopenDto {
  id: string;
  fromStatusName: string;
  toStatusName: string;
  reopenedAt: string;
  reopenedByUserId: string;
  reopenedByDisplayName: string;
}

export interface WorkItemSummaryDto {
  id: string;
  projectId: string;
  number: number;
  key: string;
  type: AnyWorkItemType;
  title: string;
  statusId: string;
  priority: WorkItemPriority;
  storyPoints: number | null;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeAvatar: string | null;
  reporterId: string | null;
  sprintId: string | null;
  parentId: string | null;
  dueDate: string | null;
  estimateHours: number | null;
  spentHours: number;
  order: number;
  isArchived: boolean;
  archivedAt: string | null;
  labelIds: string[];
  reopenCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkItemDetailDto extends WorkItemSummaryDto {
  description: string | null;
  reporterInherits: boolean;
  effectiveReporterId: string | null;
  effectiveReporterName: string | null;
  effectiveReporterAvatar: string | null;
  reporterInherited: boolean;
  reporterInheritedFromKey: string | null;
  reopenHistory: WorkItemReopenDto[];
  childrenCount: number;
}

export interface PagedWorkItemsResponse {
  items: WorkItemSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface WorkItemLinkDto {
  id: string;
  sourceId: string;
  sourceKey: string;
  sourceTitle: string;
  targetId: string;
  targetKey: string;
  targetTitle: string;
  linkType: WorkItemLinkType;
  createdAt: string;
}

export interface TimeLogDto {
  id: string;
  workItemId: string;
  workItemKey?: string;
  userId: string;
  userDisplayName: string;
  userAvatarUrl: string | null;
  hours: number;
  description: string | null;
  loggedAt: string;
}

export interface WorkItemTemplateDto {
  id: string;
  projectId: string;
  type: AnyWorkItemType;
  body: string;
  updatedAt: string;
}
