import { Schema } from 'mongoose';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const COMMENT_MODEL_NAME = 'Comment';
export const ACTIVITY_LOG_MODEL_NAME = 'ActivityLog';
export const ATTACHMENT_MODEL_NAME = 'Attachment';

export interface CommentDocument {
  _id: string;
  workspace_id: string;
  work_item_id: string;
  project_id: string;
  author_id: string;
  body: string;
  mentioned_user_ids: string[];
  is_edited: boolean;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const CommentSchema = new Schema<CommentDocument>(
  {
    _id: { type: String, required: true },
    work_item_id: { type: String, required: true },
    project_id: { type: String, required: true },
    author_id: { type: String, required: true },
    body: { type: String, required: true },
    mentioned_user_ids: { type: [String], default: [] },
    is_edited: { type: Boolean, default: false },
  },
  {
    collection: 'comments',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
CommentSchema.plugin(workspacePlugin);
CommentSchema.plugin(softDeletePlugin);
CommentSchema.index(
  { workspace_id: 1, work_item_id: 1, created_at: 1 },
  { name: 'idx_comments_work_item_created' },
);

export interface ActivityLogDocument {
  _id: string;
  workspace_id: string;
  work_item_id: string;
  project_id: string;
  actor_id: string;
  action: string;
  field: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: Date;
}

export const ActivityLogSchema = new Schema<ActivityLogDocument>(
  {
    _id: { type: String, required: true },
    work_item_id: { type: String, required: true },
    project_id: { type: String, required: true },
    actor_id: { type: String, required: true },
    action: { type: String, required: true },
    field: { type: String, default: null },
    old_value: { type: String, default: null },
    new_value: { type: String, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'activity_logs', versionKey: false },
);
ActivityLogSchema.plugin(workspacePlugin);
ActivityLogSchema.index(
  { workspace_id: 1, work_item_id: 1, created_at: -1 },
  { name: 'idx_activity_logs_work_item_created' },
);

export interface AttachmentDocument {
  _id: string;
  workspace_id: string;
  work_item_id: string;
  project_id: string;
  file_name: string;
  storage_key: string;
  content_type: string;
  size_bytes: number;
  uploaded_by: string;
  created_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const AttachmentSchema = new Schema<AttachmentDocument>(
  {
    _id: { type: String, required: true },
    work_item_id: { type: String, required: true },
    project_id: { type: String, required: true },
    file_name: { type: String, required: true },
    storage_key: { type: String, required: true },
    content_type: { type: String, required: true },
    size_bytes: { type: Number, required: true },
    uploaded_by: { type: String, required: true },
    created_at: { type: Date, required: true },
  },
  { collection: 'attachments', versionKey: false },
);
AttachmentSchema.plugin(workspacePlugin);
AttachmentSchema.plugin(softDeletePlugin);
AttachmentSchema.index(
  { workspace_id: 1, work_item_id: 1, created_at: -1 },
  { name: 'idx_attachments_work_item_created' },
);
