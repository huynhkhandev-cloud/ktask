import { Schema } from 'mongoose';
import { WORKSPACE_ROLES, type WorkspaceRole } from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const WORKSPACE_INVITATION_MODEL_NAME = 'WorkspaceInvitation';

export interface WorkspaceInvitationDocument {
  _id: string;
  workspace_id: string;
  email: string;
  display_name: string | null;
  role: WorkspaceRole;
  token_hash: string;
  expires_at: Date;
  accepted_at: Date | null;
  created_by: string;
  updated_by: string | null;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const WorkspaceInvitationSchema = new Schema<WorkspaceInvitationDocument>(
  {
    _id: { type: String, required: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    display_name: { type: String, default: null },
    role: {
      type: String,
      enum: [...WORKSPACE_ROLES],
      default: 'WorkspaceStakeholder',
    },
    token_hash: { type: String, required: true },
    expires_at: { type: Date, required: true },
    accepted_at: { type: Date, default: null },
    created_by: { type: String, required: true },
    updated_by: { type: String, default: null },
  },
  {
    collection: 'workspace_invitations',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);

WorkspaceInvitationSchema.plugin(workspacePlugin);
WorkspaceInvitationSchema.plugin(softDeletePlugin);

WorkspaceInvitationSchema.index(
  { token_hash: 1 },
  { unique: true, name: 'uq_workspace_invitations_token_hash' },
);
WorkspaceInvitationSchema.index(
  { workspace_id: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { is_deleted: false, accepted_at: null },
    name: 'uq_workspace_invitations_workspace_id_email',
  },
);
WorkspaceInvitationSchema.index(
  { email: 1, accepted_at: 1 },
  { name: 'idx_workspace_invitations_email_accepted_at' },
);
