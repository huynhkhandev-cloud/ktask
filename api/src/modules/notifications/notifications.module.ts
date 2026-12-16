import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MailModule } from '../../adapters/mail/mail.module';
import { CollaborationModule } from '../collaboration';
import { IdentityModule } from '../identity';
import { ProjectsModule } from '../projects';
import { WorkItemsModule } from '../work-items';
import { WorkspacesModule } from '../workspaces';
import {
  EMAIL_BRANDING_REPOSITORY,
  EMAIL_TEMPLATE_REPOSITORY,
  NOTIFICATION_PREF_REPOSITORY,
  NOTIFICATION_REPOSITORY,
} from './application/ports/notifications.repositories';
import { NotificationEventsListener } from './application/use-cases/notification-events.listener';
import { NotificationsUseCase } from './application/use-cases/notifications.use-case';
import {
  MongoEmailBrandingRepository,
  MongoEmailTemplateRepository,
  MongoNotificationPrefRepository,
  MongoNotificationRepository,
} from './infrastructure/persistence/mongo-notifications.repositories';
import {
  EMAIL_BRANDING_MODEL_NAME,
  EMAIL_TEMPLATE_MODEL_NAME,
  EmailBrandingSchema,
  EmailTemplateSchema,
  NOTIFICATION_MODEL_NAME,
  NOTIFICATION_PREF_MODEL_NAME,
  NotificationPrefSchema,
  NotificationSchema,
} from './infrastructure/persistence/notifications.schemas';
import { NotificationsFacade } from './notifications.facade';
import { NotificationsController } from './presentation/http/notifications.controller';
import { RealtimeGateway } from './presentation/ws/realtime.gateway';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: NOTIFICATION_MODEL_NAME, schema: NotificationSchema },
      { name: NOTIFICATION_PREF_MODEL_NAME, schema: NotificationPrefSchema },
      { name: EMAIL_TEMPLATE_MODEL_NAME, schema: EmailTemplateSchema },
      { name: EMAIL_BRANDING_MODEL_NAME, schema: EmailBrandingSchema },
    ]),
    MailModule,
    IdentityModule,
    WorkspacesModule,
    ProjectsModule,
    WorkItemsModule,
    CollaborationModule,
  ],
  controllers: [NotificationsController],
  providers: [
    { provide: NOTIFICATION_REPOSITORY, useClass: MongoNotificationRepository },
    {
      provide: NOTIFICATION_PREF_REPOSITORY,
      useClass: MongoNotificationPrefRepository,
    },
    {
      provide: EMAIL_TEMPLATE_REPOSITORY,
      useClass: MongoEmailTemplateRepository,
    },
    {
      provide: EMAIL_BRANDING_REPOSITORY,
      useClass: MongoEmailBrandingRepository,
    },
    NotificationsUseCase,
    NotificationEventsListener,
    RealtimeGateway,
    NotificationsFacade,
  ],
  exports: [NotificationsFacade],
})
export class NotificationsModule {}
