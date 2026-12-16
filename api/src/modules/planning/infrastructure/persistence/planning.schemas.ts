import { Schema, Types } from 'mongoose';
import {
  RETRO_STATUSES,
  RETRO_TEMPLATES,
  type RetroStatus,
  type RetroTemplate,
  SPRINT_STATUSES,
  type SprintStatus,
} from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const BOARD_MODEL_NAME = 'Board';
export const SPRINT_MODEL_NAME = 'Sprint';
export const SPRINT_ITEM_MODEL_NAME = 'SprintItem';
export const SPRINT_CAPACITY_MODEL_NAME = 'SprintMemberCapacity';
export const RETRO_MODEL_NAME = 'Retrospective';

export interface BoardDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  name: string;
  is_default: boolean;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const BoardSchema = new Schema<BoardDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    is_default: { type: Boolean, default: false },
    created_by: { type: String, required: true },
  },
  {
    collection: 'boards',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
BoardSchema.plugin(workspacePlugin);
BoardSchema.plugin(softDeletePlugin);
BoardSchema.index(
  { workspace_id: 1, project_id: 1 },
  { name: 'idx_boards_project_id' },
);

export interface SprintDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  start_date: Date;
  end_date: Date;
  started_at: Date | null;
  completed_at: Date | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const SprintSchema = new Schema<SprintDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    goal: { type: String, default: null },
    status: {
      type: String,
      enum: [...SPRINT_STATUSES],
      default: 'Planning',
    },
    start_date: { type: Date, required: true },
    end_date: { type: Date, required: true },
    started_at: { type: Date, default: null },
    completed_at: { type: Date, default: null },
    created_by: { type: String, required: true },
  },
  {
    collection: 'sprints',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
SprintSchema.plugin(workspacePlugin);
SprintSchema.plugin(softDeletePlugin);
SprintSchema.index(
  { workspace_id: 1, project_id: 1, status: 1 },
  { name: 'idx_sprints_project_status' },
);

export interface SprintItemDocument {
  _id: string;
  workspace_id: string;
  sprint_id: string;
  work_item_id: string;
  added_at: Date;
}

export const SprintItemSchema = new Schema<SprintItemDocument>(
  {
    _id: { type: String, required: true },
    sprint_id: { type: String, required: true },
    work_item_id: { type: String, required: true },
    added_at: { type: Date, required: true },
  },
  { collection: 'sprint_items', versionKey: false },
);
SprintItemSchema.plugin(workspacePlugin);
SprintItemSchema.index(
  { workspace_id: 1, work_item_id: 1 },
  { unique: true, name: 'uq_sprint_items_work_item_id' },
);
SprintItemSchema.index(
  { workspace_id: 1, sprint_id: 1 },
  { name: 'idx_sprint_items_sprint_id' },
);

export interface SprintCapacityDocument {
  _id: string;
  workspace_id: string;
  sprint_id: string;
  user_id: string;
  capacity_hours: Types.Decimal128 | number;
}

export const SprintCapacitySchema = new Schema<SprintCapacityDocument>(
  {
    _id: { type: String, required: true },
    sprint_id: { type: String, required: true },
    user_id: { type: String, required: true },
    capacity_hours: { type: Schema.Types.Decimal128, required: true },
  },
  { collection: 'sprint_member_capacities', versionKey: false },
);
SprintCapacitySchema.plugin(workspacePlugin);
SprintCapacitySchema.index(
  { workspace_id: 1, sprint_id: 1, user_id: 1 },
  { unique: true, name: 'uq_sprint_capacity_sprint_user' },
);

export interface RetroItemSubdoc {
  id: string;
  column_key: string;
  content: string;
  author_id: string;
  voter_ids: string[];
  created_at: Date;
}

export interface RetroDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  sprint_id: string | null;
  title: string;
  template: RetroTemplate;
  status: RetroStatus;
  items: RetroItemSubdoc[];
  created_by: string;
  created_at: Date;
  closed_at: Date | null;
}

const RetroItemSubSchema = new Schema<RetroItemSubdoc>(
  {
    id: { type: String, required: true },
    column_key: { type: String, required: true },
    content: { type: String, required: true },
    author_id: { type: String, required: true },
    voter_ids: { type: [String], default: [] },
    created_at: { type: Date, required: true },
  },
  { _id: false },
);

export const RetroSchema = new Schema<RetroDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    sprint_id: { type: String, default: null },
    title: { type: String, required: true, trim: true },
    template: {
      type: String,
      enum: [...RETRO_TEMPLATES],
      default: 'StartStopContinue',
    },
    status: {
      type: String,
      enum: [...RETRO_STATUSES],
      default: 'Open',
    },
    items: { type: [RetroItemSubSchema], default: [] },
    created_by: { type: String, required: true },
    created_at: { type: Date, required: true },
    closed_at: { type: Date, default: null },
  },
  { collection: 'retrospectives', versionKey: false },
);
RetroSchema.plugin(workspacePlugin);
RetroSchema.index(
  { workspace_id: 1, project_id: 1, created_at: -1 },
  { name: 'idx_retros_project_created' },
);
