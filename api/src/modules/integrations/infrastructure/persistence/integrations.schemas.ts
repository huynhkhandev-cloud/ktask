import { Schema } from 'mongoose';
import {
  BUILD_STATUSES,
  type BuildStatus,
  EXTERNAL_REF_KINDS,
  type ExternalRefKind,
  INTEGRATION_PROVIDERS,
  type IntegrationProvider,
} from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const PROJECT_INTEGRATION_MODEL_NAME = 'ProjectIntegration';
export const EXTERNAL_REF_MODEL_NAME = 'WorkItemExternalRef';
export const WEBHOOK_SUB_MODEL_NAME = 'WebhookSubscription';
export const WEBHOOK_DELIVERY_MODEL_NAME = 'WebhookDelivery';

export interface ProjectIntegrationDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  provider: IntegrationProvider;
  name: string;
  repository_url: string | null;
  secret_encrypted: string;
  is_active: boolean;
  last_received_at: Date | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const ProjectIntegrationSchema = new Schema<ProjectIntegrationDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    provider: { type: String, enum: [...INTEGRATION_PROVIDERS], required: true },
    name: { type: String, required: true, trim: true },
    repository_url: { type: String, default: null },
    secret_encrypted: { type: String, required: true },
    is_active: { type: Boolean, default: true },
    last_received_at: { type: Date, default: null },
    created_by: { type: String, required: true },
  },
  {
    collection: 'project_integrations',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
ProjectIntegrationSchema.plugin(workspacePlugin);
ProjectIntegrationSchema.plugin(softDeletePlugin);
ProjectIntegrationSchema.index(
  { workspace_id: 1, project_id: 1 },
  { name: 'idx_project_integrations_project' },
);

export interface ExternalRefDocument {
  _id: string;
  workspace_id: string;
  work_item_id: string;
  project_id: string;
  provider: IntegrationProvider;
  kind: ExternalRefKind;
  external_id: string;
  title: string;
  url: string | null;
  author: string | null;
  build_status: BuildStatus | null;
  created_at: Date;
}

export const ExternalRefSchema = new Schema<ExternalRefDocument>(
  {
    _id: { type: String, required: true },
    work_item_id: { type: String, required: true },
    project_id: { type: String, required: true },
    provider: { type: String, enum: [...INTEGRATION_PROVIDERS], required: true },
    kind: { type: String, enum: [...EXTERNAL_REF_KINDS], required: true },
    external_id: { type: String, required: true },
    title: { type: String, required: true },
    url: { type: String, default: null },
    author: { type: String, default: null },
    build_status: { type: String, enum: [...BUILD_STATUSES, null], default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'work_item_external_refs', versionKey: false },
);
ExternalRefSchema.plugin(workspacePlugin);
ExternalRefSchema.index(
  { workspace_id: 1, work_item_id: 1, provider: 1, external_id: 1 },
  { unique: true, name: 'uq_external_refs_item_provider_ext' },
);

export interface WebhookSubDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  name: string;
  target_url: string;
  events: string[];
  secret_encrypted: string;
  secret_preview: string;
  is_active: boolean;
  last_status_code: number | null;
  last_delivered_at: Date | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const WebhookSubSchema = new Schema<WebhookSubDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    target_url: { type: String, required: true },
    events: { type: [String], default: [] },
    secret_encrypted: { type: String, required: true },
    secret_preview: { type: String, required: true },
    is_active: { type: Boolean, default: true },
    last_status_code: { type: Number, default: null },
    last_delivered_at: { type: Date, default: null },
    created_by: { type: String, required: true },
  },
  {
    collection: 'webhook_subscriptions',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
WebhookSubSchema.plugin(workspacePlugin);
WebhookSubSchema.plugin(softDeletePlugin);
WebhookSubSchema.index(
  { workspace_id: 1, project_id: 1 },
  { name: 'idx_webhook_subs_project' },
);

export interface WebhookDeliveryDocument {
  _id: string;
  workspace_id: string;
  subscription_id: string;
  event_name: string;
  payload_json: string;
  attempt: number;
  status: 'Pending' | 'Delivered' | 'Retrying' | 'DeadLetter';
  response_status: number | null;
  error_message: string | null;
  next_retry_at: Date | null;
  created_at: Date;
}

export const WebhookDeliverySchema = new Schema<WebhookDeliveryDocument>(
  {
    _id: { type: String, required: true },
    subscription_id: { type: String, required: true },
    event_name: { type: String, required: true },
    payload_json: { type: String, required: true },
    attempt: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['Pending', 'Delivered', 'Retrying', 'DeadLetter'],
      default: 'Pending',
    },
    response_status: { type: Number, default: null },
    error_message: { type: String, default: null },
    next_retry_at: { type: Date, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'webhook_deliveries', versionKey: false },
);
WebhookDeliverySchema.plugin(workspacePlugin);
WebhookDeliverySchema.index(
  { workspace_id: 1, subscription_id: 1, created_at: -1 },
  { name: 'idx_webhook_deliveries_sub' },
);
