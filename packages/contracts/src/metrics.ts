import { z } from 'zod';

export const METRIC_SOURCES = ['WorkItems', 'TestResults'] as const;
export type MetricSource = (typeof METRIC_SOURCES)[number];

export const METRIC_AGGREGATION_TYPES = [
  'Count',
  'Sum',
  'Avg',
  'Min',
  'Max',
  'Percentile',
  'Ratio',
] as const;
export type MetricAggregationType = (typeof METRIC_AGGREGATION_TYPES)[number];

export const METRIC_UNITS = [
  'Count',
  'Percentage',
  'Days',
  'Hours',
  'Minutes',
  'Points',
] as const;
export type MetricUnit = (typeof METRIC_UNITS)[number];

export const METRIC_DIRECTIONS = ['Increase', 'Decrease'] as const;
export type MetricDirection = (typeof METRIC_DIRECTIONS)[number];

export const METRIC_SCOPES = [
  'Workspace',
  'ProjectGroup',
  'Project',
  'Member',
] as const;
export type MetricScope = (typeof METRIC_SCOPES)[number];

export const KPI_STATUSES = ['NoData', 'OnTrack', 'AtRisk', 'OffTrack'] as const;
export type KpiStatus = (typeof KPI_STATUSES)[number];

export const metricConditionSchema = z.object({
  field: z.string().trim().min(1).max(60),
  op: z.string().trim().min(1).max(30),
  values: z
    .array(z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .default([]),
});
export type MetricCondition = z.infer<typeof metricConditionSchema>;

export const metricFilterSchema = z.object({
  match: z.enum(['All', 'Any']).default('All'),
  conditions: z.array(metricConditionSchema).max(50).default([]),
});
export type MetricFilter = z.infer<typeof metricFilterSchema>;

export const metricAggregationSchema = z.object({
  type: z.enum(METRIC_AGGREGATION_TYPES),
  field: z.string().trim().min(1).max(60).optional(),
  percentile: z.number().min(0).max(100).optional(),
  numerator: metricFilterSchema.optional(),
  denominator: metricFilterSchema.optional(),
  numeratorField: z.string().trim().min(1).max(60).optional(),
  denominatorField: z.string().trim().min(1).max(60).optional(),
});
export type MetricAggregation = z.infer<typeof metricAggregationSchema>;

export const metricWindowSchema = z.object({
  field: z.string().trim().min(1).max(60).default('completedAt'),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});
export type MetricWindow = z.infer<typeof metricWindowSchema>;

export const metricSpecSchema = z.object({
  source: z.enum(METRIC_SOURCES).default('WorkItems'),
  filter: metricFilterSchema.optional(),
  aggregation: metricAggregationSchema,
  window: metricWindowSchema.optional(),
  groupBy: z.string().trim().max(60).nullable().optional(),
  unit: z.enum(METRIC_UNITS).default('Count'),
  includeArchived: z.boolean().default(false),
});
export type MetricSpec = z.infer<typeof metricSpecSchema>;

export const createMetricDefinitionSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9_]+$/, 'Metric key must be snake_case alphanumeric.')
    .optional(),
  name: z.string().trim().min(1, 'Metric name is required.').max(200),
  description: z.string().max(2000).nullable().optional(),
  direction: z.enum(METRIC_DIRECTIONS).default('Increase'),
  scope: z.enum(METRIC_SCOPES).nullable().optional(),
  scopeId: z.string().trim().min(1).nullable().optional(),
  isPublicApiEnabled: z.boolean().default(false),
  spec: metricSpecSchema,
});
export type CreateMetricDefinitionInput = z.infer<
  typeof createMetricDefinitionSchema
>;

export const updateMetricDefinitionSchema =
  createMetricDefinitionSchema.partial();
export type UpdateMetricDefinitionInput = z.infer<
  typeof updateMetricDefinitionSchema
>;

export const previewMetricSchema = z.object({
  scope: z.enum(METRIC_SCOPES).default('Workspace'),
  scopeId: z.string().trim().min(1).nullable().optional(),
  spec: metricSpecSchema,
  from: z.string().optional(),
  to: z.string().optional(),
});
export type PreviewMetricInput = z.infer<typeof previewMetricSchema>;

export const createKpiSchema = z.object({
  name: z.string().trim().min(1, 'KPI name is required.').max(200),
  description: z.string().max(2000).nullable().optional(),
  metricDefinitionId: z.string().trim().min(1, 'Metric definition is required.'),
  scope: z.enum(METRIC_SCOPES).default('Project'),
  scopeId: z.string().trim().min(1).nullable().optional(),
  targetValue: z.number(),
  warningValue: z.number(),
  direction: z.enum(METRIC_DIRECTIONS).default('Increase'),
  reviewPeriod: z.enum(['week', 'month', 'quarter']).default('month'),
});
export type CreateKpiInput = z.infer<typeof createKpiSchema>;

export const updateKpiSchema = createKpiSchema.partial();
export type UpdateKpiInput = z.infer<typeof updateKpiSchema>;

export const createObjectiveSchema = z
  .object({
    title: z.string().trim().min(1, 'Objective title is required.').max(200),
    description: z.string().max(2000).nullable().optional(),
    scope: z.enum(METRIC_SCOPES).default('Project'),
    scopeId: z.string().trim().min(1).nullable().optional(),
    startDate: z.string().datetime({ offset: true }),
    endDate: z.string().datetime({ offset: true }),
  })
  .refine(
    (v) => new Date(v.endDate).getTime() > new Date(v.startDate).getTime(),
    { message: 'Period end date must be after start date.', path: ['endDate'] },
  );
export type CreateObjectiveInput = z.infer<typeof createObjectiveSchema>;

export const updateObjectiveSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  startDate: z.string().datetime({ offset: true }).optional(),
  endDate: z.string().datetime({ offset: true }).optional(),
});
export type UpdateObjectiveInput = z.infer<typeof updateObjectiveSchema>;

export const createKeyResultSchema = z.object({
  title: z.string().trim().min(1, 'Key result title is required.').max(200),
  metricDefinitionId: z.string().trim().min(1),
  startValue: z.number().default(0),
  targetValue: z.number(),
  weight: z.number().min(0).max(100).default(1),
});
export type CreateKeyResultInput = z.infer<typeof createKeyResultSchema>;

export const updateKeyResultSchema = createKeyResultSchema.partial();
export type UpdateKeyResultInput = z.infer<typeof updateKeyResultSchema>;

export interface MetricFieldDescriptorDto {
  field: string;
  label: string;
  kind: 'string' | 'number' | 'boolean' | 'date' | 'person';
  filterable: boolean;
  aggregatable: boolean;
  groupable: boolean;
}

export interface MetricDefinitionDto {
  id: string;
  key: string;
  name: string;
  description: string | null;
  direction: MetricDirection;
  scope: MetricScope | null;
  scopeId: string | null;
  isBuiltIn: boolean;
  isPublicApiEnabled: boolean;
  spec: MetricSpec;
  createdAt: string;
  updatedAt: string;
}

export interface MetricBucketValueDto {
  key: string;
  label: string;
  value: number | null;
  sampleSize: number;
}

export interface MetricValueDto {
  value: number | null;
  unit: MetricUnit;
  sampleSize: number;
  buckets: MetricBucketValueDto[];
}

export interface MetricTrendPointDto {
  periodStart: string;
  periodEnd: string;
  label: string;
  value: number | null;
  sampleSize: number;
}

export interface KpiDto {
  id: string;
  name: string;
  description: string | null;
  metricDefinitionId: string;
  metricName: string;
  unit: MetricUnit;
  scope: MetricScope;
  scopeId: string | null;
  targetValue: number;
  warningValue: number;
  direction: MetricDirection;
  reviewPeriod: 'week' | 'month' | 'quarter';
  currentValue: number | null;
  sampleSize: number;
  status: KpiStatus;
  buckets: MetricBucketValueDto[];
  createdAt: string;
  updatedAt: string;
}

export interface KeyResultDto {
  id: string;
  objectiveId: string;
  title: string;
  metricDefinitionId: string;
  metricName: string;
  unit: MetricUnit;
  startValue: number;
  targetValue: number;
  currentValue: number | null;
  sampleSize: number;
  progress: number;
  weight: number;
}

export interface ObjectiveDto {
  id: string;
  title: string;
  description: string | null;
  scope: MetricScope;
  scopeId: string | null;
  startDate: string;
  endDate: string;
  progress: number;
  keyResults: KeyResultDto[];
  createdAt: string;
  updatedAt: string;
}
