import { z } from 'zod';

export const EMAIL_FLOW_TYPES = [
  'WorkItemAssigned',
  'WorkItemStatusChanged',
  'Mention',
  'ProjectMemberAdded',
  'ProjectMemberRoleChanged',
  'WorkItemOverdue',
  'StakeholderInvited',
  'AutomationTriggered',
  'Escalation',
  'PerformanceAlert',
] as const;
export type EmailFlowType = (typeof EMAIL_FLOW_TYPES)[number];

export const updateEmailPreferencesSchema = z.object({
  preferences: z
    .array(
      z.object({
        eventType: z.string().trim().min(1),
        emailEnabled: z.boolean(),
      }),
    )
    .min(1),
});
export type UpdateEmailPreferencesInput = z.infer<
  typeof updateEmailPreferencesSchema
>;

export const updateEmailBrandingSchema = z.object({
  brandName: z.string().trim().min(1).max(120),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be #RRGGBB.'),
  logoUrl: z.string().url().nullable().optional(),
  footerText: z.string().max(500).nullable().optional(),
});
export type UpdateEmailBrandingInput = z.infer<typeof updateEmailBrandingSchema>;

export const updateEmailTemplateSchema = z.object({
  enabled: z.boolean().optional(),
  subjectTemplate: z.string().trim().min(1).max(300),
  bodyTemplate: z.string().trim().min(1).max(20_000),
});
export type UpdateEmailTemplateInput = z.infer<typeof updateEmailTemplateSchema>;

export const previewEmailTemplateSchema = z.object({
  eventType: z.string().trim().min(1),
  subjectTemplate: z.string().trim().min(1).max(300).optional(),
  bodyTemplate: z.string().trim().min(1).max(20_000).optional(),
  sampleVariables: z.record(z.string(), z.string()).optional(),
});
export type PreviewEmailTemplateInput = z.infer<typeof previewEmailTemplateSchema>;

export interface NotificationDto {
  id: string;
  eventType: string;
  title: string;
  message: string;
  resourceType: string | null;
  resourceId: string | null;
  projectId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface PagedNotificationsResponse {
  items: NotificationDto[];
  unreadCount: number;
}

export interface EmailPreferenceDto {
  eventType: EmailFlowType;
  label: string;
  emailEnabled: boolean;
}

export interface EmailBrandingDto {
  brandName: string;
  accentColor: string;
  logoUrl: string | null;
  footerText: string | null;
}

export interface EmailTemplateDto {
  eventType: EmailFlowType;
  label: string;
  enabled: boolean;
  isCustomized: boolean;
  subjectTemplate: string;
  bodyTemplate: string;
  placeholders: string[];
}

export interface AdminEmailSettingsResponse {
  mailEnabled: boolean;
  branding: EmailBrandingDto;
  templates: EmailTemplateDto[];
}

export interface PreviewEmailTemplateResponse {
  subject: string;
  html: string;
}

export interface PresenceUserDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}
