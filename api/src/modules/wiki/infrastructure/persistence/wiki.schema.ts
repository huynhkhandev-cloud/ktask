import { Schema } from 'mongoose';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const WIKI_PAGE_MODEL_NAME = 'WikiPage';

export interface WikiPageDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  parent_id: string | null;
  title: string;
  content: string;
  sort_order: number;
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const WikiPageSchema = new Schema<WikiPageDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    parent_id: { type: String, default: null },
    title: { type: String, required: true, trim: true },
    content: { type: String, default: '' },
    sort_order: { type: Number, default: 0 },
    created_by: { type: String, required: true },
    updated_by: { type: String, required: true },
  },
  {
    collection: 'wiki_pages',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
WikiPageSchema.plugin(workspacePlugin);
WikiPageSchema.plugin(softDeletePlugin);
WikiPageSchema.index(
  { workspace_id: 1, project_id: 1, parent_id: 1, sort_order: 1 },
  { name: 'idx_wiki_pages_project_parent_order' },
);
