import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { RedisIoAdapter } from './adapters/redis/redis-io.adapter';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';
import type { Env } from './core/config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  setupApp(app);
  app.enableShutdownHooks();

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  // Behind a proxy, rate limits and session records need the real client address.
  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', config.get('TRUST_PROXY_HOPS', { infer: true }));
  const redisUrl = config.get('REDIS_URL', { infer: true });
  if (redisUrl) {
    const redisIoAdapter = new RedisIoAdapter(app, redisUrl);
    await redisIoAdapter.connectToRedis();
    app.useWebSocketAdapter(redisIoAdapter);
  }

  await app.listen(config.get('PORT', { infer: true }));
}
void bootstrap();
