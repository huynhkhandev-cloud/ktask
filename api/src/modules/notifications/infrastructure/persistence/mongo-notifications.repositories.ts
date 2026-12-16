import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { EmailFlowType } from '@ktask/contracts';
import type {
  EmailBrandingRepository,
  EmailTemplateRepository,
  NotificationPrefRepository,
  NotificationRepository,
} from '../../application/ports/notifications.repositories';
import type {
  EmailBrandingRecord,
  EmailTemplateRecord,
  NotificationPreference,
  NotificationRecord,
} from '../../domain/notifications.entity';
import {
  EMAIL_BRANDING_MODEL_NAME,
  type EmailBrandingDocument,
  EMAIL_TEMPLATE_MODEL_NAME,
  type EmailTemplateDocument,
  NOTIFICATION_MODEL_NAME,
  NOTIFICATION_PREF_MODEL_NAME,
  type NotificationDocument,
  type NotificationPrefDocument,
} from './notifications.schemas';

const toNotification = (doc: NotificationDocument): NotificationRecord => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  userId: doc.user_id,
  eventType: doc.event_type,
  title: doc.title,
  message: doc.message,
  resourceType: doc.resource_type,
  resourceId: doc.resource_id,
  projectId: doc.project_id,
  isRead: doc.is_read,
  readAt: doc.read_at,
  createdAt: doc.created_at,
});

const toPref = (doc: NotificationPrefDocument): NotificationPreference => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  userId: doc.user_id,
  eventType: doc.event_type,
  emailEnabled: doc.email_enabled,
});

const toTemplate = (doc: EmailTemplateDocument): EmailTemplateRecord => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  eventType: doc.event_type,
  enabled: doc.enabled,
  subjectTemplate: doc.subject_template,
  bodyTemplate: doc.body_template,
  updatedAt: doc.updated_at,
});

const toBranding = (doc: EmailBrandingDocument): EmailBrandingRecord => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  brandName: doc.brand_name,
  accentColor: doc.accent_color,
  logoUrl: doc.logo_url,
  footerText: doc.footer_text,
  updatedAt: doc.updated_at,
});

@Injectable()
export class MongoNotificationRepository implements NotificationRepository {
  constructor(
    @InjectModel(NOTIFICATION_MODEL_NAME)
    private readonly model: Model<NotificationDocument>,
  ) {}

  async listForUser(userId: string, limit = 50): Promise<NotificationRecord[]> {
    const docs = await this.model
      .find({ user_id: userId })
      .sort({ created_at: -1 })
      .limit(limit)
      .lean<NotificationDocument[]>()
      .exec();
    return docs.map(toNotification);
  }

  async countUnread(userId: string): Promise<number> {
    return this.model.countDocuments({ user_id: userId, is_read: false }).exec();
  }

  async create(input: {
    id: string;
    userId: string;
    eventType: string;
    title: string;
    message: string;
    resourceType: string | null;
    resourceId: string | null;
    projectId: string | null;
  }): Promise<NotificationRecord> {
    const created = await this.model.create({
      _id: input.id,
      user_id: input.userId,
      event_type: input.eventType,
      title: input.title,
      message: input.message,
      resource_type: input.resourceType,
      resource_id: input.resourceId,
      project_id: input.projectId,
      is_read: false,
      read_at: null,
      created_at: new Date(),
    });
    return toNotification(created.toObject());
  }

  async markRead(userId: string, notificationId: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: notificationId, user_id: userId, is_read: false },
        { $set: { is_read: true, read_at: new Date() } },
      )
      .exec();
    return res.modifiedCount > 0;
  }

  async markAllRead(userId: string): Promise<number> {
    const res = await this.model
      .updateMany(
        { user_id: userId, is_read: false },
        { $set: { is_read: true, read_at: new Date() } },
      )
      .exec();
    return res.modifiedCount ?? 0;
  }
}

@Injectable()
export class MongoNotificationPrefRepository
  implements NotificationPrefRepository
{
  constructor(
    @InjectModel(NOTIFICATION_PREF_MODEL_NAME)
    private readonly model: Model<NotificationPrefDocument>,
  ) {}

  async listForUser(userId: string): Promise<NotificationPreference[]> {
    const docs = await this.model
      .find({ user_id: userId })
      .lean<NotificationPrefDocument[]>()
      .exec();
    return docs.map(toPref);
  }

  async upsertMany(
    userId: string,
    entries: ReadonlyArray<{
      id: string;
      eventType: EmailFlowType;
      emailEnabled: boolean;
    }>,
  ): Promise<void> {
    for (const entry of entries) {
      const updated = await this.model
        .findOneAndUpdate(
          { user_id: userId, event_type: entry.eventType },
          { $set: { email_enabled: entry.emailEnabled } },
          { returnDocument: 'after' },
        )
        .exec();
      if (!updated) {
        await this.model.create({
          _id: entry.id,
          user_id: userId,
          event_type: entry.eventType,
          email_enabled: entry.emailEnabled,
        });
      }
    }
  }
}

@Injectable()
export class MongoEmailTemplateRepository implements EmailTemplateRepository {
  constructor(
    @InjectModel(EMAIL_TEMPLATE_MODEL_NAME)
    private readonly model: Model<EmailTemplateDocument>,
  ) {}

  async listAll(): Promise<EmailTemplateRecord[]> {
    const docs = await this.model.find({}).lean<EmailTemplateDocument[]>().exec();
    return docs.map(toTemplate);
  }

  async findByEventType(
    eventType: EmailFlowType,
  ): Promise<EmailTemplateRecord | null> {
    const doc = await this.model
      .findOne({ event_type: eventType })
      .lean<EmailTemplateDocument>()
      .exec();
    return doc ? toTemplate(doc) : null;
  }

  async upsert(input: {
    id: string;
    eventType: EmailFlowType;
    enabled: boolean;
    subjectTemplate: string;
    bodyTemplate: string;
  }): Promise<EmailTemplateRecord> {
    const now = new Date();
    const updated = await this.model
      .findOneAndUpdate(
        { event_type: input.eventType },
        {
          $set: {
            enabled: input.enabled,
            subject_template: input.subjectTemplate,
            body_template: input.bodyTemplate,
            updated_at: now,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<EmailTemplateDocument>()
      .exec();
    if (updated) return toTemplate(updated);
    const created = await this.model.create({
      _id: input.id,
      event_type: input.eventType,
      enabled: input.enabled,
      subject_template: input.subjectTemplate,
      body_template: input.bodyTemplate,
      updated_at: now,
    });
    return toTemplate(created.toObject());
  }

  async deleteByEventType(eventType: EmailFlowType): Promise<void> {
    await this.model.deleteOne({ event_type: eventType }).exec();
  }
}

@Injectable()
export class MongoEmailBrandingRepository implements EmailBrandingRepository {
  constructor(
    @InjectModel(EMAIL_BRANDING_MODEL_NAME)
    private readonly model: Model<EmailBrandingDocument>,
  ) {}

  async get(): Promise<EmailBrandingRecord | null> {
    const doc = await this.model.findOne({}).lean<EmailBrandingDocument>().exec();
    return doc ? toBranding(doc) : null;
  }

  async upsert(input: {
    id: string;
    brandName: string;
    accentColor: string;
    logoUrl: string | null;
    footerText: string | null;
  }): Promise<EmailBrandingRecord> {
    const now = new Date();
    const updated = await this.model
      .findOneAndUpdate(
        {},
        {
          $set: {
            brand_name: input.brandName,
            accent_color: input.accentColor,
            logo_url: input.logoUrl,
            footer_text: input.footerText,
            updated_at: now,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<EmailBrandingDocument>()
      .exec();
    if (updated) return toBranding(updated);
    const created = await this.model.create({
      _id: input.id,
      brand_name: input.brandName,
      accent_color: input.accentColor,
      logo_url: input.logoUrl,
      footer_text: input.footerText,
      updated_at: now,
    });
    return toBranding(created.toObject());
  }
}
