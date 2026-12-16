import { Schema } from 'mongoose';

export const WORKSPACE_MODEL_NAME = 'Workspace';

export interface WorkspaceDocument {
  _id: string;
  name: string;
  slug: string;
  is_active: boolean;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export const WorkspaceSchema = new Schema<WorkspaceDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    is_active: { type: Boolean, default: true },
    created_by: { type: String, required: true },
  },
  {
    collection: 'workspaces',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);

WorkspaceSchema.index({ slug: 1 }, { unique: true, name: 'uq_workspaces_slug' });
