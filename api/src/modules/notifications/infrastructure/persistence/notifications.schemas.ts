import { Schema } from 'mongoose';
import { EMAIL_FLOW_TYPES, type EmailFlowType } from '@ktask/contracts';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const NOTIFICATION_MODEL_NAME = 'Notification';
export const NOTIFICATION_PREF_MODEL_NAME = 'NotificationPreference';
export const EMAIL_TEMPLATE_MODEL_NAME = 'EmailTemplate';
export const EMAIL_BRANDING_MODEL_NAME = 'EmailBranding';

export interface NotificationDocument {
  _id: string;
  workspace_id: string;
  user_id: string;
  event_type: string;
  title: string;
  message: string;
  resource_type: string | null;
  resource_id: string | null;
  project_id: string | null;
  is_read: boolean;
  read_at: Date | null;
  created_at: Date;
}

export const NotificationSchema = new Schema<NotificationDocument>(
  {
    _id: { type: String, required: true },
    user_id: { type: String, required: true },
    event_type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    resource_type: { type: String, default: null },
    resource_id: { type: String, default: null },
    project_id: { type: String, default: null },
    is_read: { type: Boolean, default: false },
    read_at: { type: Date, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'notifications', versionKey: false },
);
NotificationSchema.plugin(workspacePlugin);
NotificationSchema.index(
  { workspace_id: 1, user_id: 1, created_at: -1 },
  { name: 'idx_notifications_user_created' },
);
NotificationSchema.index(
  { workspace_id: 1, user_id: 1, is_read: 1 },
  { name: 'idx_notifications_user_read' },
);

export interface NotificationPrefDocument {
  _id: string;
  workspace_id: string;
  user_id: string;
  event_type: EmailFlowType;
  email_enabled: boolean;
}

export const NotificationPrefSchema = new Schema<NotificationPrefDocument>(
  {
    _id: { type: String, required: true },
    user_id: { type: String, required: true },
    event_type: { type: String, enum: [...EMAIL_FLOW_TYPES], required: true },
    email_enabled: { type: Boolean, default: true },
  },
  { collection: 'notification_preferences', versionKey: false },
);
NotificationPrefSchema.plugin(workspacePlugin);
NotificationPrefSchema.index(
  { workspace_id: 1, user_id: 1, event_type: 1 },
  { unique: true, name: 'uq_notification_prefs_user_event' },
);

export interface EmailTemplateDocument {
  _id: string;
  workspace_id: string;
  event_type: EmailFlowType;
  enabled: boolean;
  subject_template: string;
  body_template: string;
  updated_at: Date;
}

export const EmailTemplateSchema = new Schema<EmailTemplateDocument>(
  {
    _id: { type: String, required: true },
    event_type: { type: String, enum: [...EMAIL_FLOW_TYPES], required: true },
    enabled: { type: Boolean, default: true },
    subject_template: { type: String, required: true },
    body_template: { type: String, required: true },
    updated_at: { type: Date, required: true },
  },
  { collection: 'email_templates', versionKey: false },
);
EmailTemplateSchema.plugin(workspacePlugin);
EmailTemplateSchema.index(
  { workspace_id: 1, event_type: 1 },
  { unique: true, name: 'uq_email_templates_event_type' },
);

export interface EmailBrandingDocument {
  _id: string;
  workspace_id: string;
  brand_name: string;
  accent_color: string;
  logo_url: string | null;
  footer_text: string | null;
  updated_at: Date;
}

export const EmailBrandingSchema = new Schema<EmailBrandingDocument>(
  {
    _id: { type: String, required: true },
    brand_name: { type: String, required: true },
    accent_color: { type: String, required: true },
    logo_url: { type: String, default: null },
    footer_text: { type: String, default: null },
    updated_at: { type: Date, required: true },
  },
  { collection: 'email_brandings', versionKey: false },
);
EmailBrandingSchema.plugin(workspacePlugin);
EmailBrandingSchema.index(
  { workspace_id: 1 },
  { unique: true, name: 'uq_email_brandings_workspace' },
);
