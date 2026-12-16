import { Schema } from 'mongoose';
import { workspacePlugin } from './workspace.plugin';

export const COUNTER_MODEL_NAME = 'Counter';

export interface CounterDocument {
  _id: string;
  workspace_id: string;
  scope: string;
  project_id: string;
  value: number;
}

export const CounterSchema = new Schema<CounterDocument>(
  {
    _id: { type: String, required: true },
    scope: { type: String, required: true },
    project_id: { type: String, required: true },
    value: { type: Number, required: true, default: 0 },
  },
  {
    collection: 'counters',
    versionKey: false,
  },
);

CounterSchema.plugin(workspacePlugin);
CounterSchema.index(
  { workspace_id: 1, scope: 1, project_id: 1 },
  { unique: true, name: 'uq_counters_workspace_id_scope_project_id' },
);
