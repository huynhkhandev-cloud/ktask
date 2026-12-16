import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Env } from '../config/env';

export const API_DOCS_PATH = 'api/docs';

/**
 * Swagger UI at /api/docs and the OpenAPI file at /api/docs-json. Left out of
 * production so the route map is not published.
 */
export function setupApiDocs(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  if (config.get('NODE_ENV', { infer: true }) === 'production') return;

  const options = new DocumentBuilder()
    .setTitle('Ktask API')
    // The session cookie takes the __Host- prefix when it is Secure.
    .addCookieAuth(
      config.get('SESSION_COOKIE_SECURE', { infer: true }) ? '__Host-sid' : 'sid',
    )
    .addBearerAuth()
    .build();

  SwaggerModule.setup(API_DOCS_PATH, app, () =>
    SwaggerModule.createDocument(app, options),
  );
}
