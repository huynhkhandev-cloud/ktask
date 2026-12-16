import { Schema } from 'mongoose';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const PERF_SETTINGS_MODEL_NAME = 'PerformanceScoreSettings';
export const PERF_SNAPSHOT_MODEL_NAME = 'PerformanceSnapshot';
export const PERF_ALERT_MODEL_NAME = 'PerformanceAlert';
export const PROJECT_TARGET_MODEL_NAME = 'ProjectTargets';

export interface PerformanceSettingsDocument {
  _id: string;
  workspace_id: string;
  timezone: string;
  on_time_weight: number;
  quality_weight: number;
  output_weight: number;
  overdue_control_weight: number;
  wip_cap_per_member: number;
  updated_at: Date;
}

export const PerformanceSettingsSchema =
  new Schema<PerformanceSettingsDocument>(
    {
      _id: { type: String, required: true },
      timezone: { type: String, default: 'Asia/Ho_Chi_Minh' },
      on_time_weight: { type: Number, default: 30 },
      quality_weight: { type: Number, default: 30 },
      output_weight: { type: Number, default: 25 },
      overdue_control_weight: { type: Number, default: 15 },
      wip_cap_per_member: { type: Number, default: 3 },
      updated_at: { type: Date, required: true },
    },
    { collection: 'performance_score_settings', versionKey: false },
  );
PerformanceSettingsSchema.plugin(workspacePlugin);
PerformanceSettingsSchema.index(
  { workspace_id: 1 },
  { unique: true, name: 'uq_perf_settings_workspace' },
);

export interface PerformanceSnapshotDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  user_id: string | null;
  snapshot_date: string;
  health_score: number;
  open_count: number;
  in_progress_count: number;
  overdue_count: number;
  created_at: Date;
}

export const PerformanceSnapshotSchema =
  new Schema<PerformanceSnapshotDocument>(
    {
      _id: { type: String, required: true },
      project_id: { type: String, required: true },
      user_id: { type: String, default: null },
      snapshot_date: { type: String, required: true },
      health_score: { type: Number, required: true },
      open_count: { type: Number, required: true },
      in_progress_count: { type: Number, required: true },
      overdue_count: { type: Number, required: true },
      created_at: { type: Date, required: true },
    },
    { collection: 'performance_snapshots', versionKey: false },
  );
PerformanceSnapshotSchema.plugin(workspacePlugin);
PerformanceSnapshotSchema.index(
  { workspace_id: 1, project_id: 1, snapshot_date: -1 },
  { name: 'idx_perf_snapshots_project_date' },
);

export interface PerformanceAlertDocument {
  _id: string;
  workspace_id: string;
  user_id: string;
  alert_type: string;
  sent_at: Date;
}

export const PerformanceAlertSchema = new Schema<PerformanceAlertDocument>(
  {
    _id: { type: String, required: true },
    user_id: { type: String, required: true },
    alert_type: { type: String, required: true },
    sent_at: { type: Date, required: true },
  },
  { collection: 'performance_alerts', versionKey: false },
);
PerformanceAlertSchema.plugin(workspacePlugin);
PerformanceAlertSchema.index(
  { workspace_id: 1, user_id: 1, alert_type: 1, sent_at: -1 },
  { name: 'idx_perf_alerts_user_type_sent' },
);

export interface ProjectTargetsDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  wip_per_member_target: number | null;
  throughput_per_week_target: number | null;
  cycle_time_days_target: number | null;
  updated_at: Date;
}

export const ProjectTargetsSchema = new Schema<ProjectTargetsDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    wip_per_member_target: { type: Number, default: null },
    throughput_per_week_target: { type: Number, default: null },
    cycle_time_days_target: { type: Number, default: null },
    updated_at: { type: Date, required: true },
  },
  { collection: 'project_targets', versionKey: false },
);
ProjectTargetsSchema.plugin(workspacePlugin);
ProjectTargetsSchema.index(
  { workspace_id: 1, project_id: 1 },
  { unique: true, name: 'uq_project_targets_project' },
);
