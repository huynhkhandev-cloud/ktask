import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import {
  AuthenticationModule,
  github,
  google,
  type OidcProviderConfig,
} from '@nestjs/authentication';
import { MailModule } from './adapters/mail/mail.module';
import { QueueModule } from './adapters/queue/queue.module';
import { RedisModule } from './adapters/redis/redis.module';
import { StorageModule } from './adapters/storage/storage.module';
import { type Env, parseEnv } from './core/config/env';
import { DatabaseModule } from './core/database/database.module';
import { OutboxModule } from './core/outbox/outbox.module';
import { RateLimitModule } from './core/security/rate-limit.module';
import { AiModule } from './modules/ai';
import { AnalyticsModule } from './modules/analytics';
import { AuditModule } from './modules/audit';
import { AutomationModule } from './modules/automation';
import { BillingModule } from './modules/billing';
import { CollaborationModule } from './modules/collaboration';
import { HealthModule } from './modules/health/health.module';
import { IdentityModule } from './modules/identity';
import { IntegrationsModule } from './modules/integrations';
import { McpModule } from './modules/mcp';
import { MetricsModule } from './modules/metrics';
import { NotificationsModule } from './modules/notifications';
import { PlanningModule } from './modules/planning';
import { ProjectsModule } from './modules/projects';
import { PublicApiModule } from './modules/public-api';
import { QueriesModule } from './modules/queries';
import { TestingModule } from './modules/testing';
import { WikiModule } from './modules/wiki';
import { WorkItemsModule } from './modules/work-items';
import { WorkspacesModule } from './modules/workspaces';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: parseEnv }),
    EventEmitterModule.forRoot(),
    ...(process.env.NODE_ENV === 'test' ? [] : [ScheduleModule.forRoot()]),
    DatabaseModule,
    RedisModule,
    QueueModule.forRoot(),
    OutboxModule,
    MailModule,
    StorageModule,
    AuthenticationModule.forRootAsync({
      isGlobal: true,
      globalGuard: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const appBaseUrl = config
          .get('APP_BASE_URL', { infer: true })
          .replace(/\/$/, '');
        const callbackBaseUrl = config
          .get('OAUTH_CALLBACK_BASE_URL', { infer: true })
          .replace(/\/$/, '');
        const secure = config.get('SESSION_COOKIE_SECURE', { infer: true });
        const idleDays = config.get('SESSION_IDLE_DAYS', { infer: true });
        const absoluteDays = config.get('SESSION_ABSOLUTE_DAYS', {
          infer: true,
        });
        const trustedOrigins = Array.from(
          new Set([
            new URL(appBaseUrl).origin,
            ...config.get('TRUSTED_ORIGIN_LIST', { infer: true }),
          ]),
        );

        const resolveOidcProvider = (
          name: string,
        ): OidcProviderConfig | undefined => {
          if (name === 'google') {
            const clientId = config.get('GOOGLE_CLIENT_ID', { infer: true });
            const clientSecret = config.get('GOOGLE_CLIENT_SECRET', {
              infer: true,
            });
            return clientId && clientSecret
              ? google({ clientId, clientSecret })
              : undefined;
          }
          if (name === 'github') {
            const clientId = config.get('GITHUB_CLIENT_ID', { infer: true });
            const clientSecret = config.get('GITHUB_CLIENT_SECRET', {
              infer: true,
            });
            return clientId && clientSecret
              ? github({ clientId, clientSecret })
              : undefined;
          }
          if (name === 'kauth') {
            const clientId = config.get('KAUTH_CLIENT_ID', { infer: true });
            const clientSecret = config.get('KAUTH_CLIENT_SECRET', {
              infer: true,
            });
            return clientId && clientSecret
              ? {
                  issuer: config.get('KAUTH_ISSUER', { infer: true }),
                  clientId,
                  clientSecret,
                }
              : undefined;
          }
          return undefined;
        };

        return {
          session: {
            idleTtl: `${idleDays}d`,
            absoluteTtl: `${absoluteDays}d`,
            cookie: { secure },
            trustedOrigins,
            metadata: (req) => ({
              userAgent:
                typeof req.headers['user-agent'] === 'string'
                  ? req.headers['user-agent']
                  : null,
              ip: req.ip ?? null,
            }),
          },
          emailVerification: {
            url: `${appBaseUrl}/verify-email`,
            ttl: '24h',
          },
          passwordReset: {
            url: `${appBaseUrl}/reset-password`,
            ttl: '1h',
          },
          oidc: {
            callbackUrl: `${callbackBaseUrl}/api/auth/oauth/:provider/callback`,
            redirectAfterLogin: '/dashboard',
            cookie: { secure },
            providers: resolveOidcProvider,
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
    McpModule,
    PublicApiModule,
    BillingModule,
    AiModule,
    RateLimitModule,
    HealthModule,
  ],
})
export class AppModule {}
