import { Schema } from 'mongoose';
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  type AuditAction,
  type AuditEntity,
} from '@ktask/contracts';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const AUDIT_ENTRY_MODEL_NAME = 'AuditEntry';

export interface AuditEntryDocument {
  _id: string;
  workspace_id: string;
  entity_type: AuditEntity;
  entity_id: string;
  project_id: string;
  action: AuditAction;
  actor_id: string;
  summary: string;
  changes: Array<{
    field: string;
    old_value: string | null;
    new_value: string | null;
  }>;
  created_at: Date;
}

const ChangeSubSchema = new Schema(
  {
    field: { type: String, required: true },
    old_value: { type: String, default: null },
    new_value: { type: String, default: null },
  },
  { _id: false },
);

export const AuditEntrySchema = new Schema<AuditEntryDocument>(
  {
    _id: { type: String, required: true },
    entity_type: { type: String, enum: [...AUDIT_ENTITIES], required: true },
    entity_id: { type: String, required: true },
    project_id: { type: String, required: true },
    action: { type: String, enum: [...AUDIT_ACTIONS], required: true },
    actor_id: { type: String, required: true },
    summary: { type: String, required: true },
    changes: { type: [ChangeSubSchema], default: [] },
    created_at: { type: Date, required: true },
  },
  { collection: 'audit_entries', versionKey: false },
);
AuditEntrySchema.plugin(workspacePlugin);
AuditEntrySchema.index(
  { workspace_id: 1, project_id: 1, created_at: -1 },
  { name: 'idx_audit_entries_project_created' },
);
AuditEntrySchema.index(
  { workspace_id: 1, entity_type: 1, entity_id: 1, created_at: -1 },
  { name: 'idx_audit_entries_entity_created' },
);
