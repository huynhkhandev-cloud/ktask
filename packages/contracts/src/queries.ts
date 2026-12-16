import { z } from 'zod';

export const QUERY_SCOPES = ['Personal', 'Project'] as const;
export type QueryScope = (typeof QUERY_SCOPES)[number];

export const QUERY_MATCH_MODES = ['all', 'any'] as const;
export type QueryMatchMode = (typeof QUERY_MATCH_MODES)[number];

export const QUERY_CHART_TYPES = ['table', 'bar', 'line', 'pie'] as const;
export type QueryChartType = (typeof QUERY_CHART_TYPES)[number];

export const queryConditionSchema = z.object({
  field: z.string().trim().min(1).max(60),
  op: z.string().trim().min(1).max(30),
  values: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])).default([]),
});
export type QueryCondition = z.infer<typeof queryConditionSchema>;

export const querySortSchema = z.object({
  field: z.string().trim().min(1).max(60),
  direction: z.enum(['asc', 'desc']).default('desc'),
});
export type QuerySort = z.infer<typeof querySortSchema>;

export const queryDefinitionSchema = z.object({
  match: z.enum(QUERY_MATCH_MODES).default('all'),
  conditions: z.array(queryConditionSchema).max(50).default([]),
  sort: z.array(querySortSchema).max(5).default([]),
  groupBy: z.string().trim().max(60).nullable().optional(),
  secondaryGroupBy: z.string().trim().max(60).nullable().optional(),
  chartType: z.enum(QUERY_CHART_TYPES).default('table'),
  includeArchived: z.boolean().default(false),
});
export type QueryDefinition = z.infer<typeof queryDefinitionSchema>;

export const adHocQuerySchema = z.object({
  projectId: z.string().trim().min(1).optional().nullable(),
  definition: queryDefinitionSchema,
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export type AdHocQueryInput = z.infer<typeof adHocQuerySchema>;

export const createSavedQuerySchema = z.object({
  projectId: z.string().trim().min(1).nullable().optional(),
  name: z
    .string()
    .trim()
    .min(1, 'Query name is required.')
    .max(200, 'Query name must be at most 200 characters.'),
  description: z.string().max(2000).nullable().optional(),
  scope: z.enum(QUERY_SCOPES).default('Personal'),
  definition: queryDefinitionSchema,
});
export type CreateSavedQueryInput = z.infer<typeof createSavedQuerySchema>;

export const updateSavedQuerySchema = createSavedQuerySchema.partial();
export type UpdateSavedQueryInput = z.infer<typeof updateSavedQuerySchema>;

export const createDashboardWidgetSchema = z.object({
  savedQueryId: z.string().trim().min(1, 'Saved query ID is required.'),
  projectId: z.string().trim().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(200).optional(),
  scope: z.enum(QUERY_SCOPES).default('Personal'),
  chartType: z.enum(QUERY_CHART_TYPES).default('table'),
  order: z.number().int().min(0).default(0),
});
export type CreateDashboardWidgetInput = z.infer<
  typeof createDashboardWidgetSchema
>;

export const reportPanelSchema = z.object({
  id: z.string().trim().min(1).optional(),
  savedQueryId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(200),
  chartType: z.enum(QUERY_CHART_TYPES).default('bar'),
  width: z.enum(['half', 'full']).default('half'),
});
export type ReportPanelInput = z.infer<typeof reportPanelSchema>;

export const createReportSchema = z.object({
  projectId: z.string().trim().min(1).nullable().optional(),
  name: z.string().trim().min(1, 'Report name is required.').max(200),
  description: z.string().max(2000).nullable().optional(),
  panels: z
    .array(reportPanelSchema)
    .max(50, 'A report can have at most 50 panels.')
    .default([]),
});
export type CreateReportInput = z.infer<typeof createReportSchema>;

export const updateReportSchema = createReportSchema.partial();
export type UpdateReportInput = z.infer<typeof updateReportSchema>;

export interface QueryPresetDto {
  id: string;
  name: string;
  description: string;
  definition: QueryDefinition;
}

export interface SavedQueryDto {
  id: string;
  projectId: string | null;
  name: string;
  description: string | null;
  scope: QueryScope;
  ownerId: string;
  definition: QueryDefinition;
  createdAt: string;
  updatedAt: string;
}

export interface QueryGroupBucketDto {
  key: string;
  label: string;
  count: number;
  value: number;
  secondary?: Array<{ key: string; label: string; count: number; value: number }>;
}

export interface QueryRunResultDto {
  items: Array<{
    id: string;
    projectId: string;
    key: string;
    type: string;
    title: string;
    statusId: string;
    statusName: string;
    priority: string;
    storyPoints: number | null;
    estimateHours: number | null;
    spentHours: number;
    assigneeId: string | null;
    assigneeName: string | null;
    dueDate: string | null;
    createdAt: string;
  }>;
  total: number;
  page: number;
  pageSize: number;
  groups: QueryGroupBucketDto[];
  groupByAxis: 'workItem' | 'timeLog' | null;
}

export interface DashboardWidgetDto {
  id: string;
  savedQueryId: string;
  savedQueryName: string;
  projectId: string | null;
  title: string;
  scope: QueryScope;
  ownerId: string;
  chartType: QueryChartType;
  order: number;
  createdAt: string;
}

export interface ReportDto {
  id: string;
  projectId: string | null;
  name: string;
  description: string | null;
  ownerId: string;
  panels: Array<{
    id: string;
    savedQueryId: string;
    title: string;
    chartType: QueryChartType;
    width: 'half' | 'full';
  }>;
  createdAt: string;
  updatedAt: string;
}
