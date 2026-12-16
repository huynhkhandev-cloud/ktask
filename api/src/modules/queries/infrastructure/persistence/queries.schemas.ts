import { Schema } from 'mongoose';
import {
  QUERY_CHART_TYPES,
  QUERY_SCOPES,
  type QueryChartType,
  type QueryDefinition,
  type QueryScope,
} from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const SAVED_QUERY_MODEL_NAME = 'SavedQuery';
export const DASHBOARD_WIDGET_MODEL_NAME = 'DashboardWidget';
export const REPORT_MODEL_NAME = 'Report';

export interface SavedQueryDocument {
  _id: string;
  workspace_id: string;
  project_id: string | null;
  name: string;
  description: string | null;
  scope: QueryScope;
  owner_id: string;
  definition: QueryDefinition;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const SavedQuerySchema = new Schema<SavedQueryDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, default: null },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    scope: { type: String, enum: [...QUERY_SCOPES], default: 'Personal' },
    owner_id: { type: String, required: true },
    definition: { type: Schema.Types.Mixed, required: true },
  },
  {
    collection: 'saved_queries',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
SavedQuerySchema.plugin(workspacePlugin);
SavedQuerySchema.plugin(softDeletePlugin);
SavedQuerySchema.index(
  { workspace_id: 1, project_id: 1, owner_id: 1 },
  { name: 'idx_saved_queries_project_owner' },
);

export interface DashboardWidgetDocument {
  _id: string;
  workspace_id: string;
  saved_query_id: string;
  project_id: string | null;
  title: string;
  scope: QueryScope;
  owner_id: string;
  chart_type: QueryChartType;
  order: number;
  created_at: Date;
}

export const DashboardWidgetSchema = new Schema<DashboardWidgetDocument>(
  {
    _id: { type: String, required: true },
    saved_query_id: { type: String, required: true },
    project_id: { type: String, default: null },
    title: { type: String, required: true },
    scope: { type: String, enum: [...QUERY_SCOPES], default: 'Personal' },
    owner_id: { type: String, required: true },
    chart_type: {
      type: String,
      enum: [...QUERY_CHART_TYPES],
      default: 'table',
    },
    order: { type: Number, default: 0 },
    created_at: { type: Date, required: true },
  },
  { collection: 'dashboard_widgets', versionKey: false },
);
DashboardWidgetSchema.plugin(workspacePlugin);
DashboardWidgetSchema.index(
  { workspace_id: 1, owner_id: 1, order: 1 },
  { name: 'idx_dashboard_widgets_owner_order' },
);

export interface ReportPanelSubdoc {
  id: string;
  saved_query_id: string;
  title: string;
  chart_type: QueryChartType;
  width: 'half' | 'full';
}

export interface ReportDocument {
  _id: string;
  workspace_id: string;
  project_id: string | null;
  name: string;
  description: string | null;
  owner_id: string;
  panels: ReportPanelSubdoc[];
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

const ReportPanelSubSchema = new Schema<ReportPanelSubdoc>(
  {
    id: { type: String, required: true },
    saved_query_id: { type: String, required: true },
    title: { type: String, required: true },
    chart_type: {
      type: String,
      enum: [...QUERY_CHART_TYPES],
      default: 'bar',
    },
    width: { type: String, enum: ['half', 'full'], default: 'half' },
  },
  { _id: false },
);

export const ReportSchema = new Schema<ReportDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, default: null },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    owner_id: { type: String, required: true },
    panels: { type: [ReportPanelSubSchema], default: [] },
  },
  {
    collection: 'reports',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
ReportSchema.plugin(workspacePlugin);
ReportSchema.plugin(softDeletePlugin);
ReportSchema.index(
  { workspace_id: 1, project_id: 1 },
  { name: 'idx_reports_project_id' },
);
