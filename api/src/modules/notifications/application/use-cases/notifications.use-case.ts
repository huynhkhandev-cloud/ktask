import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { uuidv7 } from 'uuidv7';
import {
  EMAIL_FLOW_TYPES,
  type AdminEmailSettingsResponse,
  type EmailBrandingDto,
  type EmailFlowType,
  type EmailPreferenceDto,
  type EmailTemplateDto,
  type NotificationDto,
  type PagedNotificationsResponse,
  type PreviewEmailTemplateInput,
  type PreviewEmailTemplateResponse,
  type UpdateEmailBrandingInput,
  type UpdateEmailPreferencesInput,
  type UpdateEmailTemplateInput,
} from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import {
  getWorkspaceRole,
  runInWorkspace,
} from '../../../../core/context/request-context';
import {
  BadRequestError,
  ForbiddenError,
} from '../../../../core/errors/app-error';
import { OutboxService } from '../../../../core/outbox/outbox.service';
import { MAIL_SENDER, type MailSender } from '../../../../core/ports/mail-sender';
import { IdentityFacade } from '../../../identity';
import {
  buildAppLink,
  DEFAULT_EMAIL_BRANDING,
  EMAIL_FLOW_CATALOG,
  isKnownEmailFlow,
  renderPlaceholders,
  sanitizeTemplateHtml,
  UNKNOWN_EMAIL_FLOW_ERROR,
  wrapResponsiveEmailHtml,
} from '../../domain/email-template.policy';
import type { NotificationRecord } from '../../domain/notifications.entity';
import {
  EMAIL_BRANDING_REPOSITORY,
  type EmailBrandingRepository,
  EMAIL_TEMPLATE_REPOSITORY,
  type EmailTemplateRepository,
  NOTIFICATION_PREF_REPOSITORY,
  NOTIFICATION_REPOSITORY,
  type NotificationPrefRepository,
  type NotificationRepository,
} from '../ports/notifications.repositories';

export const NOTIFICATION_REALTIME_PUSH = 'notifications.realtime.push.v1';

export interface DispatchNotificationInput {
  readonly workspaceId: string;
  readonly recipientUserIds: readonly string[];
  readonly actorId?: string | null;
  readonly eventType: EmailFlowType;
  readonly title: string;
  readonly message: string;
  readonly resourceType?: string | null;
  readonly resourceId?: string | null;
  readonly projectId?: string | null;
  readonly linkPath?: string;
  readonly variables?: Record<string, string>;
}

export interface SendDirectEmailInput {
  readonly workspaceId: string;
  readonly toEmail: string;
  readonly eventType: EmailFlowType;
  readonly linkPath?: string;
  readonly variables: Record<string, string>;
}

@Injectable()
export class NotificationsUseCase {
  private readonly logger = new Logger(NotificationsUseCase.name);
  private readonly mailEnabled: boolean;
  private readonly appBaseUrl: string;

  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notifications: NotificationRepository,
    @Inject(NOTIFICATION_PREF_REPOSITORY)
    private readonly prefs: NotificationPrefRepository,
    @Inject(EMAIL_TEMPLATE_REPOSITORY)
    private readonly templates: EmailTemplateRepository,
    @Inject(EMAIL_BRANDING_REPOSITORY)
    private readonly brandings: EmailBrandingRepository,
    @Inject(MAIL_SENDER) private readonly mail: MailSender,
    private readonly outbox: OutboxService,
    private readonly identity: IdentityFacade,
    private readonly events: EventEmitter2,
    config: ConfigService<Env, true>,
  ) {
    this.mailEnabled = config.get('MAIL_ENABLED', { infer: true });
    this.appBaseUrl = config.get('APP_BASE_URL', { infer: true });
  }

  // ---- User notification endpoints ----

  async list(userId: string): Promise<PagedNotificationsResponse> {
    const [items, unreadCount] = await Promise.all([
      this.notifications.listForUser(userId, 50),
      this.notifications.countUnread(userId),
    ]);
    return {
      items: items.map((n) => this.toDto(n)),
      unreadCount,
    };
  }

  async unreadCount(userId: string): Promise<{ count: number }> {
    const count = await this.notifications.countUnread(userId);
    return { count };
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    await this.notifications.markRead(userId, notificationId);
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const updated = await this.notifications.markAllRead(userId);
    return { updated };
  }

  async getEmailPreferences(userId: string): Promise<EmailPreferenceDto[]> {
    const saved = await this.prefs.listForUser(userId);
    const savedMap = new Map(saved.map((p) => [p.eventType, p.emailEnabled]));
    return EMAIL_FLOW_TYPES.map((eventType) => ({
      eventType,
      label: EMAIL_FLOW_CATALOG[eventType].label,
      emailEnabled: savedMap.get(eventType) ?? true,
    }));
  }

  async updateEmailPreferences(
    userId: string,
    input: UpdateEmailPreferencesInput,
  ): Promise<EmailPreferenceDto[]> {
    const entries: Array<{
      id: string;
      eventType: EmailFlowType;
      emailEnabled: boolean;
    }> = [];
    for (const entry of input.preferences) {
      if (!isKnownEmailFlow(entry.eventType)) {
        throw new BadRequestError(UNKNOWN_EMAIL_FLOW_ERROR);
      }
      entries.push({
        id: uuidv7(),
        eventType: entry.eventType,
        emailEnabled: entry.emailEnabled,
      });
    }
    await this.prefs.upsertMany(userId, entries);
    return this.getEmailPreferences(userId);
  }

  // ---- Admin email settings ----

  async getAdminEmailSettings(): Promise<AdminEmailSettingsResponse> {
    this.assertWorkspaceAdmin();
    const [brandingDoc, customTemplates] = await Promise.all([
      this.brandings.get(),
      this.templates.listAll(),
    ]);
    const branding: EmailBrandingDto = brandingDoc
      ? {
          brandName: brandingDoc.brandName,
          accentColor: brandingDoc.accentColor,
          logoUrl: brandingDoc.logoUrl,
          footerText: brandingDoc.footerText,
        }
      : { ...DEFAULT_EMAIL_BRANDING };
    const customMap = new Map(customTemplates.map((t) => [t.eventType, t]));

    const templates: EmailTemplateDto[] = EMAIL_FLOW_TYPES.map((eventType) => {
      const def = EMAIL_FLOW_CATALOG[eventType];
      const custom = customMap.get(eventType);
      return {
        eventType,
        label: def.label,
        enabled: custom?.enabled ?? def.defaultEnabled,
        isCustomized: Boolean(custom),
        subjectTemplate: custom?.subjectTemplate ?? def.subjectTemplate,
        bodyTemplate: custom?.bodyTemplate ?? def.bodyTemplate,
        placeholders: [...def.placeholders],
      };
    });

    return {
      mailEnabled: this.mailEnabled,
      branding,
      templates,
    };
  }

  async updateEmailBranding(
    input: UpdateEmailBrandingInput,
  ): Promise<EmailBrandingDto> {
    this.assertWorkspaceAdmin();
    const saved = await this.brandings.upsert({
      id: uuidv7(),
      brandName: input.brandName,
      accentColor: input.accentColor,
      logoUrl: input.logoUrl ?? null,
      footerText: input.footerText ?? null,
    });
    return {
      brandName: saved.brandName,
      accentColor: saved.accentColor,
      logoUrl: saved.logoUrl,
      footerText: saved.footerText,
    };
  }

  async updateEmailTemplate(
    eventType: string,
    input: UpdateEmailTemplateInput,
  ): Promise<EmailTemplateDto> {
    this.assertWorkspaceAdmin();
    if (!isKnownEmailFlow(eventType)) {
      throw new BadRequestError(UNKNOWN_EMAIL_FLOW_ERROR);
    }
    const def = EMAIL_FLOW_CATALOG[eventType];
    const cleanBody = sanitizeTemplateHtml(input.bodyTemplate);
    const saved = await this.templates.upsert({
      id: uuidv7(),
      eventType,
      enabled: input.enabled ?? def.defaultEnabled,
      subjectTemplate: input.subjectTemplate,
      bodyTemplate: cleanBody,
    });
    return {
      eventType,
      label: def.label,
      enabled: saved.enabled,
      isCustomized: true,
      subjectTemplate: saved.subjectTemplate,
      bodyTemplate: saved.bodyTemplate,
      placeholders: [...def.placeholders],
    };
  }

  async resetEmailTemplate(eventType: string): Promise<EmailTemplateDto> {
    this.assertWorkspaceAdmin();
    if (!isKnownEmailFlow(eventType)) {
      throw new BadRequestError(UNKNOWN_EMAIL_FLOW_ERROR);
    }
    await this.templates.deleteByEventType(eventType);
    const def = EMAIL_FLOW_CATALOG[eventType];
    return {
      eventType,
      label: def.label,
      enabled: def.defaultEnabled,
      isCustomized: false,
      subjectTemplate: def.subjectTemplate,
      bodyTemplate: def.bodyTemplate,
      placeholders: [...def.placeholders],
    };
  }

  async previewEmailTemplate(
    input: PreviewEmailTemplateInput,
  ): Promise<PreviewEmailTemplateResponse> {
    this.assertWorkspaceAdmin();
    if (!isKnownEmailFlow(input.eventType)) {
      throw new BadRequestError(UNKNOWN_EMAIL_FLOW_ERROR);
    }
    const def = EMAIL_FLOW_CATALOG[input.eventType];
    const [brandingDoc, saved] = await Promise.all([
      this.brandings.get(),
      this.templates.findByEventType(input.eventType),
    ]);
    const branding: EmailBrandingDto = brandingDoc
      ? {
          brandName: brandingDoc.brandName,
          accentColor: brandingDoc.accentColor,
          logoUrl: brandingDoc.logoUrl,
          footerText: brandingDoc.footerText,
        }
      : { ...DEFAULT_EMAIL_BRANDING };

    const vars: Record<string, string> = {
      actorName: 'Alex Rivera',
      workItemKey: 'CORE-42',
      workItemTitle: 'Harden checkout flow',
      fromStatus: 'In Progress',
      toStatus: 'Done',
      projectName: 'Core Platform',
      workspaceName: branding.brandName,
      role: 'Developer',
      excerpt: 'Looks ready for QA verification.',
      overdueCount: '3',
      overdueSummary: 'CORE-12, CORE-18, CORE-21',
      ruleName: 'High-priority blocker alert',
      title: 'Cycle time spike',
      message: 'Review current sprint blockers.',
      linkUrl: buildAppLink(this.appBaseUrl, '/dashboard'),
      ...input.sampleVariables,
    };

    const subjectTpl =
      input.subjectTemplate ?? saved?.subjectTemplate ?? def.subjectTemplate;
    const bodyTpl = sanitizeTemplateHtml(
      input.bodyTemplate ?? saved?.bodyTemplate ?? def.bodyTemplate,
    );

    const subject = renderPlaceholders(subjectTpl, vars, {
      escapeValues: false,
    });
    const renderedBody = renderPlaceholders(bodyTpl, vars, {
      escapeValues: true,
    });
    const html = wrapResponsiveEmailHtml(branding, subject, renderedBody);
    return { subject, html };
  }

  // ---- Single notification pipeline ----

  async dispatch(input: DispatchNotificationInput): Promise<void> {
    const recipients = Array.from(
      new Set(
        input.recipientUserIds.filter(
          (uid) => uid && uid !== (input.actorId ?? null),
        ),
      ),
    );
    if (recipients.length === 0) return;

    await runInWorkspace(input.workspaceId, async () => {
      const [users, templateDoc, brandingDoc] = await Promise.all([
        this.identity.findUsersByIds(recipients),
        this.templates.findByEventType(input.eventType),
        this.brandings.get(),
      ]);
      const userMap = new Map(users.map((u) => [u.id, u]));
      const def = EMAIL_FLOW_CATALOG[input.eventType];
      const flowEnabled = templateDoc?.enabled ?? def.defaultEnabled;
      const branding: EmailBrandingDto = brandingDoc
        ? {
            brandName: brandingDoc.brandName,
            accentColor: brandingDoc.accentColor,
            logoUrl: brandingDoc.logoUrl,
            footerText: brandingDoc.footerText,
          }
        : { ...DEFAULT_EMAIL_BRANDING };

      const vars: Record<string, string> = {
        linkUrl: buildAppLink(this.appBaseUrl, input.linkPath ?? '/dashboard'),
        ...input.variables,
      };

      for (const userId of recipients) {
        // 1. Save in-app notification row
        const saved = await this.notifications.create({
          id: uuidv7(),
          userId,
          eventType: input.eventType,
          title: input.title,
          message: input.message,
          resourceType: input.resourceType ?? null,
          resourceId: input.resourceId ?? null,
          projectId: input.projectId ?? null,
        });

        // 2. Push over realtime Socket.IO to user:{id}
        this.events.emit(NOTIFICATION_REALTIME_PUSH, {
          userId,
          notification: this.toDto(saved),
        });

        // 3. Email gate order: mailEnabled -> flowEnabled -> userPref -> recipient has email
        if (!this.mailEnabled || !flowEnabled) continue;
        const recipient = userMap.get(userId);
        if (!recipient?.email) continue;

        const userPrefs = await this.prefs.listForUser(userId);
        const prefEntry = userPrefs.find((p) => p.eventType === input.eventType);
        const userPrefOn = prefEntry ? prefEntry.emailEnabled : true;
        if (!userPrefOn) continue;

        const subjectTpl = templateDoc?.subjectTemplate ?? def.subjectTemplate;
        const bodyTpl = templateDoc?.bodyTemplate ?? def.bodyTemplate;
        const subject = renderPlaceholders(subjectTpl, vars, {
          escapeValues: false,
        });
        const renderedBody = renderPlaceholders(bodyTpl, vars, {
          escapeValues: true,
        });
        const html = wrapResponsiveEmailHtml(branding, subject, renderedBody);

        try {
          await this.outbox.enqueue({
            queue: 'mail',
            topic: 'mail.send.v1',
            payload: {
              to: recipient.email,
              subject,
              text: input.message,
              html,
            },
          });
        } catch (err) {
          this.logger.warn(
            `Email outbox enqueue failed for ${input.eventType} to ${recipient.email}: ${err instanceof Error ? err.message : 'unknown error'}`,
          );
          try {
            await this.mail.send({
              to: recipient.email,
              subject,
              text: input.message,
              html,
            });
          } catch {
            // logged above
          }
        }
      }
    });
  }

  async sendDirectEmail(input: SendDirectEmailInput): Promise<void> {
    if (!this.mailEnabled) return;
    await runInWorkspace(input.workspaceId, async () => {
      const def = EMAIL_FLOW_CATALOG[input.eventType];
      const [templateDoc, brandingDoc] = await Promise.all([
        this.templates.findByEventType(input.eventType),
        this.brandings.get(),
      ]);
      const flowEnabled = templateDoc?.enabled ?? def.defaultEnabled;
      if (!flowEnabled) return;

      const branding: EmailBrandingDto = brandingDoc
        ? {
            brandName: brandingDoc.brandName,
            accentColor: brandingDoc.accentColor,
            logoUrl: brandingDoc.logoUrl,
            footerText: brandingDoc.footerText,
          }
        : { ...DEFAULT_EMAIL_BRANDING };
      const vars: Record<string, string> = {
        linkUrl: buildAppLink(this.appBaseUrl, input.linkPath ?? '/dashboard'),
        ...input.variables,
      };
      const subject = renderPlaceholders(
        templateDoc?.subjectTemplate ?? def.subjectTemplate,
        vars,
        { escapeValues: false },
      );
      const renderedBody = renderPlaceholders(
        templateDoc?.bodyTemplate ?? def.bodyTemplate,
        vars,
        { escapeValues: true },
      );
      const html = wrapResponsiveEmailHtml(branding, subject, renderedBody);
      try {
        await this.outbox.enqueue({
          queue: 'mail',
          topic: 'mail.send.v1',
          payload: {
            to: input.toEmail,
            subject,
            text: subject,
            html,
          },
        });
      } catch (err) {
        this.logger.warn(
          `Direct email outbox enqueue failed for ${input.eventType}: ${err instanceof Error ? err.message : 'unknown error'}`,
        );
      }
    });
  }

  private assertWorkspaceAdmin(): void {
    const role = getWorkspaceRole();
    if (role !== 'WorkspaceOwner' && role !== 'WorkspaceAdmin') {
      throw new ForbiddenError('Workspace admin or owner access required.');
    }
  }

  private toDto(record: NotificationRecord): NotificationDto {
    return {
      id: record.id,
      eventType: record.eventType,
      title: record.title,
      message: record.message,
      resourceType: record.resourceType,
      resourceId: record.resourceId,
      projectId: record.projectId,
      isRead: record.isRead,
      readAt: record.readAt?.toISOString() ?? null,
      createdAt: record.createdAt.toISOString(),
    };
  }
}
