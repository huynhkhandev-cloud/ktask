import type {
  AdminEmailSettingsResponse,
  EmailBrandingDto,
  EmailPreferenceDto,
  EmailTemplateDto,
  PagedNotificationsResponse,
  PreviewEmailTemplateInput,
  PreviewEmailTemplateResponse,
  UpdateEmailBrandingInput,
  UpdateEmailPreferencesInput,
  UpdateEmailTemplateInput,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const notificationKeys = {
  all: (workspaceId: string | null) => [workspaceId, 'notifications'] as const,
  list: (workspaceId: string | null) =>
    [workspaceId, 'notifications', 'list'] as const,
  unreadCount: (workspaceId: string | null) =>
    [workspaceId, 'notifications', 'unread'] as const,
  emailPrefs: (workspaceId: string | null) =>
    [workspaceId, 'notifications', 'email-prefs'] as const,
  adminEmail: (workspaceId: string | null) =>
    [workspaceId, 'notifications', 'admin-email'] as const,
}

export const notificationsApi = {
  list: () => apiFetch<PagedNotificationsResponse>('/notifications'),

  unreadCount: () => apiFetch<{ count: number }>('/notifications/unread-count'),

  markRead: (id: string) =>
    apiFetch<void>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    }),

  markAllRead: () =>
    apiFetch<{ updated: number }>('/notifications/read-all', { method: 'POST' }),

  getEmailPreferences: () =>
    apiFetch<EmailPreferenceDto[]>('/notifications/email-preferences'),

  updateEmailPreferences: (body: UpdateEmailPreferencesInput) =>
    apiFetch<EmailPreferenceDto[]>('/notifications/email-preferences', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  getAdminEmailSettings: () =>
    apiFetch<AdminEmailSettingsResponse>('/notifications/admin/email-settings'),

  updateEmailBranding: (body: UpdateEmailBrandingInput) =>
    apiFetch<EmailBrandingDto>('/notifications/admin/email-settings/branding', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  updateEmailTemplate: (eventType: string, body: UpdateEmailTemplateInput) =>
    apiFetch<EmailTemplateDto>(
      `/notifications/admin/email-templates/${encodeURIComponent(eventType)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  resetEmailTemplate: (eventType: string) =>
    apiFetch<EmailTemplateDto>(
      `/notifications/admin/email-templates/${encodeURIComponent(eventType)}/reset`,
      { method: 'POST' },
    ),

  previewEmailTemplate: (
    eventType: string,
    body: Omit<PreviewEmailTemplateInput, 'eventType'>,
  ) =>
    apiFetch<PreviewEmailTemplateResponse>(
      `/notifications/admin/email-templates/${encodeURIComponent(eventType)}/preview`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
}
