import { Schema } from 'mongoose';
import type { ViewPreferencesDto } from '@ktask/contracts';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const VIEW_PREFERENCE_MODEL_NAME = 'ViewPreference';

export interface ViewPreferenceDocument {
  _id: string;
  workspace_id: string;
  user_id: string;
  project_id: string | null;
  filters: ViewPreferencesDto;
  updated_at: Date;
}

export const ViewPreferenceSchema = new Schema<ViewPreferenceDocument>(
  {
    _id: { type: String, required: true },
    user_id: { type: String, required: true },
    project_id: { type: String, default: null },
    filters: { type: Schema.Types.Mixed, required: true },
    updated_at: { type: Date, required: true },
  },
  {
    collection: 'view_preferences',
    versionKey: false,
  },
);

ViewPreferenceSchema.plugin(workspacePlugin);

ViewPreferenceSchema.index(
  { workspace_id: 1, user_id: 1, project_id: 1 },
  {
    unique: true,
    name: 'uq_view_preferences_workspace_id_user_id_project_id',
  },
);
