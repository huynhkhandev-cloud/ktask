import { Schema } from 'mongoose';
import {
  AUTOMATION_ACTIONS,
  AUTOMATION_TRIGGERS,
  type AutomationAction,
  type AutomationCondition,
  type AutomationTrigger,
} from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const AUTOMATION_RULE_MODEL_NAME = 'AutomationRule';

export interface AutomationRuleDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  name: string;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  action: AutomationAction;
  action_config: Record<string, unknown>;
  is_enabled: boolean;
  run_count: number;
  last_run_at: Date | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const AutomationRuleSchema = new Schema<AutomationRuleDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    trigger: { type: String, enum: [...AUTOMATION_TRIGGERS], required: true },
    conditions: { type: Schema.Types.Mixed, default: [] },
    action: { type: String, enum: [...AUTOMATION_ACTIONS], required: true },
    action_config: { type: Schema.Types.Mixed, default: {} },
    is_enabled: { type: Boolean, default: true },
    run_count: { type: Number, default: 0 },
    last_run_at: { type: Date, default: null },
    created_by: { type: String, required: true },
  },
  {
    collection: 'automation_rules',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
AutomationRuleSchema.plugin(workspacePlugin);
AutomationRuleSchema.plugin(softDeletePlugin);
AutomationRuleSchema.index(
  { workspace_id: 1, project_id: 1, trigger: 1 },
  { name: 'idx_automation_rules_project_trigger' },
);
