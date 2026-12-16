import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { Env } from './core/config/env';
import { WorkerModule } from './worker.module';

async function bootstrap() {
  const logger = new Logger('KtaskWorker');
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const hasRedis = Boolean(config.get('REDIS_URL', { infer: true }));
  const hasS3 = Boolean(config.get('S3_BUCKET', { infer: true }));
  logger.log(
    `Worker started (queue=${hasRedis ? 'bullmq+redis' : 'inline+mongo-outbox'}, lock=${hasRedis ? 'redis' : 'mongo'}, storage=${hasS3 ? 's3' : 'local'})`,
  );

  const shutdown = async (signal: string) => {
    logger.log(`Received ${signal}; shutting down worker cleanly...`);
    await app.close();
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
