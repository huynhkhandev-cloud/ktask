import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { setupApiDocs } from './core/api-docs/api-docs';
import type { Env } from './core/config/env';
import { requestContextMiddleware } from './core/context/request-context.middleware';
import { ErrorFilter } from './core/errors/error.filter';
import { sanitizeMongoMiddleware } from './core/security/sanitize-mongo.middleware';
import { createValidationPipe } from './core/validation/validation.pipe';

/** Global behaviour shared by the server and the end-to-end tests. */
export function setupApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const appBaseOrigin = new URL(config.get('APP_BASE_URL', { infer: true }))
    .origin;
  const trustedOrigins = Array.from(
    new Set([
      appBaseOrigin,
      ...config.get('TRUSTED_ORIGIN_LIST', { infer: true }),
    ]),
  );

  app.setGlobalPrefix('api', {
    exclude: [
      '.well-known/oauth-authorization-server',
      '.well-known/oauth-protected-resource',
      '.well-known/oauth-protected-resource/mcp',
      'oauth/register',
      'oauth/authorize',
      'oauth/token',
      'oauth/revoke',
      'mcp',
    ],
  });
  app.use(helmet());
  app.enableCsrfProtection({ trustedOrigins });
  app.use(requestContextMiddleware);
  app.use(sanitizeMongoMiddleware);
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
  setupApiDocs(app);
}
