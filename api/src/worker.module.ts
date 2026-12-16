import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthenticationModule } from '@nestjs/authentication';
import { MailModule } from './adapters/mail/mail.module';
import { QueueModule } from './adapters/queue/queue.module';
import { RedisModule } from './adapters/redis/redis.module';
import { StorageModule } from './adapters/storage/storage.module';
import { type Env, parseEnv } from './core/config/env';
import { DatabaseModule } from './core/database/database.module';
import { OutboxModule } from './core/outbox/outbox.module';
import { AnalyticsModule } from './modules/analytics';
import { AuditModule } from './modules/audit';
import { AutomationModule } from './modules/automation';
import { BillingModule } from './modules/billing';
import { CollaborationModule } from './modules/collaboration';
import { IdentityModule } from './modules/identity';
import { IntegrationsModule } from './modules/integrations';
import { MetricsModule } from './modules/metrics';
import { NotificationsModule } from './modules/notifications';
import { PlanningModule } from './modules/planning';
import { ProjectsModule } from './modules/projects';
import { QueriesModule } from './modules/queries';
import { TestingModule } from './modules/testing';
import { WikiModule } from './modules/wiki';
import { WorkItemsModule } from './modules/work-items';
import { WorkspacesModule } from './modules/workspaces';

/**
 * Standalone background worker module running BullMQ consumers, Outbox relay,
 * and scheduled jobs under distributed locks without opening an HTTP listener.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: parseEnv }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    DatabaseModule,
    RedisModule,
    QueueModule.forRoot({ forceWorker: true }),
    OutboxModule,
    MailModule,
    StorageModule,
    AuthenticationModule.forRootAsync({
      isGlobal: true,
      globalGuard: false,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const appBaseUrl = config
          .get('APP_BASE_URL', { infer: true })
          .replace(/\/$/, '');
        const callbackBaseUrl = config
          .get('OAUTH_CALLBACK_BASE_URL', { infer: true })
          .replace(/\/$/, '');
        const secure = config.get('SESSION_COOKIE_SECURE', { infer: true });
        return {
          session: {
            idleTtl: `${config.get('SESSION_IDLE_DAYS', { infer: true })}d`,
            absoluteTtl: `${config.get('SESSION_ABSOLUTE_DAYS', { infer: true })}d`,
            cookie: { secure },
            trustedOrigins: [new URL(appBaseUrl).origin],
          },
          emailVerification: { url: `${appBaseUrl}/verify-email`, ttl: '24h' },
          passwordReset: { url: `${appBaseUrl}/reset-password`, ttl: '1h' },
          oidc: {
            callbackUrl: `${callbackBaseUrl}/api/auth/oauth/:provider/callback`,
            redirectAfterLogin: '/dashboard',
            cookie: { secure },
            providers: () => undefined,
          },
        };
      },
    }),
    IdentityModule,
    WorkspacesModule,
    ProjectsModule,
    QueriesModule,
    WorkItemsModule,
    PlanningModule,
    CollaborationModule,
    AuditModule,
    NotificationsModule,
    WikiModule,
    TestingModule,
    AnalyticsModule,
    MetricsModule,
    IntegrationsModule,
    AutomationModule,
    BillingModule,
  ],
})
export class WorkerModule {}
