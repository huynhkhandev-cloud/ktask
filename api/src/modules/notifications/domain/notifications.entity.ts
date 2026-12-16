import type { EmailFlowType } from '@ktask/contracts';

export interface NotificationRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly userId: string;
  readonly eventType: string;
  readonly title: string;
  readonly message: string;
  readonly resourceType: string | null;
  readonly resourceId: string | null;
  readonly projectId: string | null;
  readonly isRead: boolean;
  readonly readAt: Date | null;
  readonly createdAt: Date;
}

export interface NotificationPreference {
  readonly id: string;
  readonly workspaceId: string;
  readonly userId: string;
  readonly eventType: EmailFlowType;
  readonly emailEnabled: boolean;
}

export interface EmailTemplateRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly eventType: EmailFlowType;
  readonly enabled: boolean;
  readonly subjectTemplate: string;
  readonly bodyTemplate: string;
  readonly updatedAt: Date;
}

export interface EmailBrandingRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly brandName: string;
  readonly accentColor: string;
  readonly logoUrl: string | null;
  readonly footerText: string | null;
  readonly updatedAt: Date;
}
