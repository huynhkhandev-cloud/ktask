import { Schema, Types } from 'mongoose';
import {
  ALL_WORK_ITEM_TYPES,
  type AnyWorkItemType,
  WORK_ITEM_LINK_TYPES,
  WORK_ITEM_PRIORITIES,
  type WorkItemLinkType,
  type WorkItemPriority,
} from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const WORK_ITEM_MODEL_NAME = 'WorkItem';
export const WORK_ITEM_LINK_MODEL_NAME = 'WorkItemLink';
export const TIME_LOG_MODEL_NAME = 'TimeLog';
export const STATUS_TRANSITION_MODEL_NAME = 'WorkItemStatusTransition';
export const REOPEN_MODEL_NAME = 'WorkItemReopen';
export const WORK_ITEM_TEMPLATE_MODEL_NAME = 'WorkItemTemplate';

export function fromDecimal(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  if (value instanceof Types.Decimal128) {
    const parsed = Number(value.toString());
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof value === 'object' && '$numberDecimal' in value) {
    const raw = (value as { $numberDecimal?: unknown }).$numberDecimal;
    if (typeof raw === 'string') {
      const parsed = Number(raw);
      return Number.isNaN(parsed) ? null : parsed;
    }
  }
  return null;
}

export function toDecimal(value: number): Types.Decimal128;
export function toDecimal(value: number | null | undefined): Types.Decimal128 | null;
export function toDecimal(value: number | null | undefined): Types.Decimal128 | null {
  if (value === null || value === undefined) return null;
  return Types.Decimal128.fromString(String(value));
}

export interface WorkItemDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  number: number;
  key: string;
  type: AnyWorkItemType;
  title: string;
  description: string | null;
  status_id: string;
  priority: WorkItemPriority;
  story_points: Types.Decimal128 | number | null;
  assignee_id: string | null;
  reporter_id: string | null;
  reporter_inherits: boolean;
  sprint_id: string | null;
  parent_id: string | null;
  due_date: Date | null;
  estimate_hours: Types.Decimal128 | number | null;
  spent_hours: Types.Decimal128 | number;
  order: number;
  is_archived: boolean;
  archived_at: Date | null;
  label_ids: string[];
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const WorkItemSchema = new Schema<WorkItemDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    number: { type: Number, required: true },
    key: { type: String, required: true, uppercase: true, trim: true },
    type: { type: String, enum: [...ALL_WORK_ITEM_TYPES], required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    status_id: { type: String, required: true },
    priority: {
      type: String,
      enum: [...WORK_ITEM_PRIORITIES],
      default: 'Medium',
    },
    story_points: { type: Schema.Types.Decimal128, default: null },
    assignee_id: { type: String, default: null },
    reporter_id: { type: String, default: null },
    reporter_inherits: { type: Boolean, default: false },
    sprint_id: { type: String, default: null },
    parent_id: { type: String, default: null },
    due_date: { type: Date, default: null },
    estimate_hours: { type: Schema.Types.Decimal128, default: null },
    spent_hours: {
      type: Schema.Types.Decimal128,
      default: () => Types.Decimal128.fromString('0'),
    },
    order: { type: Number, default: 0 },
    is_archived: { type: Boolean, default: false },
    archived_at: { type: Date, default: null },
    label_ids: { type: [String], default: [] },
    created_by: { type: String, required: true },
    updated_by: { type: String, required: true },
  },
  {
    collection: 'work_items',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
WorkItemSchema.plugin(workspacePlugin);
WorkItemSchema.plugin(softDeletePlugin);
WorkItemSchema.index(
  { workspace_id: 1, key: 1 },
  { unique: true, name: 'uq_work_items_workspace_id_key' },
);
WorkItemSchema.index(
  { workspace_id: 1, project_id: 1, status_id: 1, order: 1 },
  { name: 'idx_work_items_project_status_order' },
);
WorkItemSchema.index(
  { workspace_id: 1, assignee_id: 1 },
  { name: 'idx_work_items_assignee_id' },
);
WorkItemSchema.index(
  { workspace_id: 1, sprint_id: 1 },
  { name: 'idx_work_items_sprint_id' },
);
WorkItemSchema.index(
  { workspace_id: 1, parent_id: 1 },
  { name: 'idx_work_items_parent_id' },
);
WorkItemSchema.index(
  { workspace_id: 1, due_date: 1 },
  { name: 'idx_work_items_due_date' },
);

export interface WorkItemLinkDocument {
  _id: string;
  workspace_id: string;
  source_id: string;
  target_id: string;
  link_type: WorkItemLinkType;
  created_by: string;
  created_at: Date;
}

export const WorkItemLinkSchema = new Schema<WorkItemLinkDocument>(
  {
    _id: { type: String, required: true },
    source_id: { type: String, required: true },
    target_id: { type: String, required: true },
    link_type: {
      type: String,
      enum: [...WORK_ITEM_LINK_TYPES],
      required: true,
    },
    created_by: { type: String, required: true },
    created_at: { type: Date, required: true },
  },
  { collection: 'work_item_links', versionKey: false },
);
WorkItemLinkSchema.plugin(workspacePlugin);
WorkItemLinkSchema.index(
  { workspace_id: 1, source_id: 1, target_id: 1, link_type: 1 },
  { unique: true, name: 'uq_work_item_links_source_target_type' },
);
WorkItemLinkSchema.index(
  { workspace_id: 1, target_id: 1 },
  { name: 'idx_work_item_links_target_id' },
);

export interface TimeLogDocument {
  _id: string;
  workspace_id: string;
  work_item_id: string;
  project_id: string;
  user_id: string;
  hours: Types.Decimal128 | number;
  description: string | null;
  logged_at: Date;
  created_at: Date;
  updated_at: Date;
}

export const TimeLogSchema = new Schema<TimeLogDocument>(
  {
    _id: { type: String, required: true },
    work_item_id: { type: String, required: true },
    project_id: { type: String, required: true },
    user_id: { type: String, required: true },
    hours: { type: Schema.Types.Decimal128, required: true },
    description: { type: String, default: null },
    logged_at: { type: Date, required: true },
  },
  {
    collection: 'time_logs',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
TimeLogSchema.plugin(workspacePlugin);
TimeLogSchema.index(
  { workspace_id: 1, work_item_id: 1 },
  { name: 'idx_time_logs_work_item_id' },
);
TimeLogSchema.index(
  { workspace_id: 1, user_id: 1, logged_at: 1 },
  { name: 'idx_time_logs_user_logged_at' },
);

export interface WorkItemStatusTransitionDocument {
  _id: string;
  workspace_id: string;
  work_item_id: string;
  project_id: string;
  from_status_id: string | null;
  to_status_id: string;
  changed_by_id: string;
  changed_at: Date;
}

export const WorkItemStatusTransitionSchema =
  new Schema<WorkItemStatusTransitionDocument>(
    {
      _id: { type: String, required: true },
      work_item_id: { type: String, required: true },
      project_id: { type: String, required: true },
      from_status_id: { type: String, default: null },
      to_status_id: { type: String, required: true },
      changed_by_id: { type: String, required: true },
      changed_at: { type: Date, required: true },
    },
    { collection: 'work_item_status_transitions', versionKey: false },
  );
WorkItemStatusTransitionSchema.plugin(workspacePlugin);
WorkItemStatusTransitionSchema.index(
  { workspace_id: 1, work_item_id: 1, changed_at: 1 },
  { name: 'idx_work_item_status_transitions_item_changed_at' },
);

export interface WorkItemReopenDocument {
  _id: string;
  workspace_id: string;
  work_item_id: string;
  project_id: string;
  from_status_id: string;
  to_status_id: string;
  from_status_name: string;
  to_status_name: string;
  reopened_by_user_id: string;
  reopened_at: Date;
}

export const WorkItemReopenSchema = new Schema<WorkItemReopenDocument>(
  {
    _id: { type: String, required: true },
    work_item_id: { type: String, required: true },
    project_id: { type: String, required: true },
    from_status_id: { type: String, required: true },
    to_status_id: { type: String, required: true },
    from_status_name: { type: String, required: true },
    to_status_name: { type: String, required: true },
    reopened_by_user_id: { type: String, required: true },
    reopened_at: { type: Date, required: true },
  },
  { collection: 'work_item_reopens', versionKey: false },
);
WorkItemReopenSchema.plugin(workspacePlugin);
WorkItemReopenSchema.index(
  { workspace_id: 1, work_item_id: 1, reopened_at: -1 },
  { name: 'idx_work_item_reopens_item_at' },
);
WorkItemReopenSchema.index(
  { workspace_id: 1, project_id: 1, reopened_at: -1 },
  { name: 'idx_work_item_reopens_project_at' },
);

export interface WorkItemTemplateDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  type: AnyWorkItemType;
  body: string;
  updated_by: string;
  updated_at: Date;
}

export const WorkItemTemplateSchema = new Schema<WorkItemTemplateDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    type: { type: String, enum: [...ALL_WORK_ITEM_TYPES], required: true },
    body: { type: String, required: true },
    updated_by: { type: String, required: true },
    updated_at: { type: Date, required: true },
  },
  { collection: 'work_item_templates', versionKey: false },
);
WorkItemTemplateSchema.plugin(workspacePlugin);
WorkItemTemplateSchema.index(
  { workspace_id: 1, project_id: 1, type: 1 },
  { unique: true, name: 'uq_work_item_templates_project_type' },
);
