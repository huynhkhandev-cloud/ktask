import { Schema } from 'mongoose';
import {
  PROJECT_GROUP_STATUSES,
  PROJECT_ROLES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  type ProjectGroupStatus,
  type ProjectRole,
  type ProjectSettings,
  type ProjectStatus,
  type ProjectType,
  WORKFLOW_STATUS_CATEGORIES,
  type WorkflowStatusCategory,
} from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const PROJECT_GROUP_MODEL_NAME = 'ProjectGroup';
export const PROJECT_MODEL_NAME = 'Project';
export const PROJECT_MEMBER_MODEL_NAME = 'ProjectMember';
export const WORKFLOW_MODEL_NAME = 'Workflow';
export const LABEL_MODEL_NAME = 'Label';

export interface ProjectGroupDocument {
  _id: string;
  workspace_id: string;
  code: string;
  name: string;
  description: string | null;
  color: string;
  status: ProjectGroupStatus;
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const ProjectGroupSchema = new Schema<ProjectGroupDocument>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    color: { type: String, default: '#FF4B0B' },
    status: {
      type: String,
      enum: [...PROJECT_GROUP_STATUSES],
      default: 'Active',
    },
    created_by: { type: String, required: true },
    updated_by: { type: String, required: true },
  },
  {
    collection: 'project_groups',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
ProjectGroupSchema.plugin(workspacePlugin);
ProjectGroupSchema.plugin(softDeletePlugin);
ProjectGroupSchema.index(
  { workspace_id: 1, code: 1 },
  {
    unique: true,
    partialFilterExpression: { is_deleted: false },
    name: 'uq_project_groups_workspace_id_code',
  },
);

export interface ProjectDocument {
  _id: string;
  workspace_id: string;
  key: string;
  name: string;
  description: string | null;
  icon_url: string | null;
  color: string;
  type: ProjectType;
  status: ProjectStatus;
  owner_id: string;
  project_group_id: string | null;
  start_date: Date | null;
  end_date: Date | null;
  settings: ProjectSettings;
  definition_of_done: string | null;
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const ProjectSchema = new Schema<ProjectDocument>(
  {
    _id: { type: String, required: true },
    key: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    icon_url: { type: String, default: null },
    color: { type: String, default: '#FF4B0B' },
    type: { type: String, enum: [...PROJECT_TYPES], default: 'Scrum' },
    status: { type: String, enum: [...PROJECT_STATUSES], default: 'Active' },
    owner_id: { type: String, required: true },
    project_group_id: { type: String, default: null },
    start_date: { type: Date, default: null },
    end_date: { type: Date, default: null },
    settings: { type: Schema.Types.Mixed, required: true },
    definition_of_done: { type: String, default: null },
    created_by: { type: String, required: true },
    updated_by: { type: String, required: true },
  },
  {
    collection: 'projects',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
ProjectSchema.plugin(workspacePlugin);
ProjectSchema.plugin(softDeletePlugin);
// Keys are permanently reserved per workspace, INCLUDING deleted projects!
ProjectSchema.index(
  { workspace_id: 1, key: 1 },
  { unique: true, name: 'uq_projects_workspace_id_key' },
);
ProjectSchema.index(
  { workspace_id: 1, project_group_id: 1 },
  { name: 'idx_projects_workspace_id_project_group_id' },
);

export interface ProjectMemberDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  user_id: string;
  role: ProjectRole;
  joined_at: Date;
}

export const ProjectMemberSchema = new Schema<ProjectMemberDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    user_id: { type: String, required: true },
    role: { type: String, enum: [...PROJECT_ROLES], required: true },
    joined_at: { type: Date, required: true },
  },
  {
    collection: 'project_members',
    versionKey: false,
  },
);
ProjectMemberSchema.plugin(workspacePlugin);
ProjectMemberSchema.index(
  { workspace_id: 1, project_id: 1, user_id: 1 },
  { unique: true, name: 'uq_project_members_project_id_user_id' },
);
ProjectMemberSchema.index(
  { workspace_id: 1, user_id: 1 },
  { name: 'idx_project_members_workspace_id_user_id' },
);

export interface WorkflowStatusSubdoc {
  _id: string;
  name: string;
  color: string;
  order: number;
  category: WorkflowStatusCategory;
  wip_limit: number | null;
}

export interface WorkflowDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  name: string;
  is_default: boolean;
  statuses: WorkflowStatusSubdoc[];
}

const WorkflowStatusSubSchema = new Schema<WorkflowStatusSubdoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    color: { type: String, required: true },
    order: { type: Number, required: true },
    category: {
      type: String,
      enum: [...WORKFLOW_STATUS_CATEGORIES],
      required: true,
    },
    wip_limit: { type: Number, default: null },
  },
  { _id: false, versionKey: false },
);

export const WorkflowSchema = new Schema<WorkflowDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    name: { type: String, required: true },
    is_default: { type: Boolean, default: true },
    statuses: { type: [WorkflowStatusSubSchema], default: [] },
  },
  {
    collection: 'workflows',
    versionKey: false,
  },
);
WorkflowSchema.plugin(workspacePlugin);
WorkflowSchema.index(
  { workspace_id: 1, project_id: 1 },
  { name: 'idx_workflows_workspace_id_project_id' },
);

export interface LabelDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  name: string;
  color: string;
}

export const LabelSchema = new Schema<LabelDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, required: true },
  },
  {
    collection: 'labels',
    versionKey: false,
  },
);
LabelSchema.plugin(workspacePlugin);
LabelSchema.index(
  { workspace_id: 1, project_id: 1 },
  { name: 'idx_labels_workspace_id_project_id' },
);
