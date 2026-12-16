import { Schema } from 'mongoose';
import {
  METRIC_DIRECTIONS,
  METRIC_SCOPES,
  type MetricDirection,
  type MetricScope,
  type MetricSpec,
} from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const METRIC_DEF_MODEL_NAME = 'MetricDefinition';
export const KPI_MODEL_NAME = 'Kpi';
export const OBJECTIVE_MODEL_NAME = 'Objective';

export interface MetricDefDocument {
  _id: string;
  workspace_id: string;
  key: string;
  name: string;
  description: string | null;
  direction: MetricDirection;
  scope: MetricScope | null;
  scope_id: string | null;
  is_built_in: boolean;
  is_public_api_enabled: boolean;
  spec: MetricSpec;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const MetricDefSchema = new Schema<MetricDefDocument>(
  {
    _id: { type: String, required: true },
    key: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    direction: { type: String, enum: [...METRIC_DIRECTIONS], default: 'Increase' },
    scope: { type: String, enum: [...METRIC_SCOPES, null], default: null },
    scope_id: { type: String, default: null },
    is_built_in: { type: Boolean, default: false },
    is_public_api_enabled: { type: Boolean, default: false },
    spec: { type: Schema.Types.Mixed, required: true },
  },
  {
    collection: 'metric_definitions',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
MetricDefSchema.plugin(workspacePlugin);
MetricDefSchema.plugin(softDeletePlugin);
MetricDefSchema.index(
  { workspace_id: 1, key: 1 },
  { unique: true, name: 'uq_metric_defs_workspace_key' },
);

export interface KpiDocument {
  _id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  metric_definition_id: string;
  scope: MetricScope;
  scope_id: string | null;
  target_value: number;
  warning_value: number;
  direction: MetricDirection;
  review_period: 'week' | 'month' | 'quarter';
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const KpiSchema = new Schema<KpiDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    metric_definition_id: { type: String, required: true },
    scope: { type: String, enum: [...METRIC_SCOPES], required: true },
    scope_id: { type: String, default: null },
    target_value: { type: Number, required: true },
    warning_value: { type: Number, required: true },
    direction: { type: String, enum: [...METRIC_DIRECTIONS], default: 'Increase' },
    review_period: {
      type: String,
      enum: ['week', 'month', 'quarter'],
      default: 'month',
    },
    created_by: { type: String, required: true },
  },
  {
    collection: 'kpis',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
KpiSchema.plugin(workspacePlugin);
KpiSchema.plugin(softDeletePlugin);
KpiSchema.index(
  { workspace_id: 1, scope: 1, scope_id: 1 },
  { name: 'idx_kpis_scope' },
);

export interface KeyResultSubdoc {
  id: string;
  title: string;
  metric_definition_id: string;
  start_value: number;
  target_value: number;
  weight: number;
}

export interface ObjectiveDocument {
  _id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  scope: MetricScope;
  scope_id: string | null;
  start_date: Date;
  end_date: Date;
  key_results: KeyResultSubdoc[];
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

const KeyResultSubSchema = new Schema<KeyResultSubdoc>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    metric_definition_id: { type: String, required: true },
    start_value: { type: Number, default: 0 },
    target_value: { type: Number, required: true },
    weight: { type: Number, default: 1 },
  },
  { _id: false },
);

export const ObjectiveSchema = new Schema<ObjectiveDocument>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    scope: { type: String, enum: [...METRIC_SCOPES], required: true },
    scope_id: { type: String, default: null },
    start_date: { type: Date, required: true },
    end_date: { type: Date, required: true },
    key_results: { type: [KeyResultSubSchema], default: [] },
    created_by: { type: String, required: true },
  },
  {
    collection: 'objectives',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
ObjectiveSchema.plugin(workspacePlugin);
ObjectiveSchema.plugin(softDeletePlugin);
ObjectiveSchema.index(
  { workspace_id: 1, scope: 1, scope_id: 1 },
  { name: 'idx_objectives_scope' },
);
