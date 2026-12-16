import type { EmailFlowType } from '@ktask/contracts';
import type {
  EmailBrandingRecord,
  EmailTemplateRecord,
  NotificationPreference,
  NotificationRecord,
} from '../../domain/notifications.entity';

export const NOTIFICATION_REPOSITORY = Symbol('NotificationRepository');
export const NOTIFICATION_PREF_REPOSITORY = Symbol('NotificationPrefRepository');
export const EMAIL_TEMPLATE_REPOSITORY = Symbol('EmailTemplateRepository');
export const EMAIL_BRANDING_REPOSITORY = Symbol('EmailBrandingRepository');

export interface NotificationRepository {
  listForUser(userId: string, limit?: number): Promise<NotificationRecord[]>;
  countUnread(userId: string): Promise<number>;
  create(input: {
    id: string;
    userId: string;
    eventType: string;
    title: string;
    message: string;
    resourceType: string | null;
    resourceId: string | null;
    projectId: string | null;
  }): Promise<NotificationRecord>;
  markRead(userId: string, notificationId: string): Promise<boolean>;
  markAllRead(userId: string): Promise<number>;
}

export interface NotificationPrefRepository {
  listForUser(userId: string): Promise<NotificationPreference[]>;
  upsertMany(
    userId: string,
    entries: ReadonlyArray<{
      id: string;
      eventType: EmailFlowType;
      emailEnabled: boolean;
    }>,
  ): Promise<void>;
}

export interface EmailTemplateRepository {
  listAll(): Promise<EmailTemplateRecord[]>;
  findByEventType(eventType: EmailFlowType): Promise<EmailTemplateRecord | null>;
  upsert(input: {
    id: string;
    eventType: EmailFlowType;
    enabled: boolean;
    subjectTemplate: string;
    bodyTemplate: string;
  }): Promise<EmailTemplateRecord>;
  deleteByEventType(eventType: EmailFlowType): Promise<void>;
}

export interface EmailBrandingRepository {
  get(): Promise<EmailBrandingRecord | null>;
  upsert(input: {
    id: string;
    brandName: string;
    accentColor: string;
    logoUrl: string | null;
    footerText: string | null;
  }): Promise<EmailBrandingRecord>;
}
