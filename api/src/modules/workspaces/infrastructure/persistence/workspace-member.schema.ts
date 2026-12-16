import { Schema } from 'mongoose';
import { WORKSPACE_ROLES, type WorkspaceRole } from '@ktask/contracts';

export const WORKSPACE_MEMBER_MODEL_NAME = 'WorkspaceMember';

export interface WorkspaceMemberDocument {
  _id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  joined_at: Date;
  is_active: boolean;
}

export const WorkspaceMemberSchema = new Schema<WorkspaceMemberDocument>(
  {
    _id: { type: String, required: true },
    workspace_id: { type: String, required: true },
    user_id: { type: String, required: true },
    role: { type: String, enum: [...WORKSPACE_ROLES], required: true },
    joined_at: { type: Date, required: true },
    is_active: { type: Boolean, default: true },
  },
  {
    collection: 'workspace_members',
    versionKey: false,
  },
);

WorkspaceMemberSchema.index(
  { workspace_id: 1, user_id: 1 },
  { unique: true, name: 'uq_workspace_members_workspace_id_user_id' },
);
WorkspaceMemberSchema.index(
  { user_id: 1 },
  { name: 'idx_workspace_members_user_id' },
);
