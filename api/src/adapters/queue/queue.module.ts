import { type DynamicModule, Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../core/config/env';
import { JOB_QUEUE, type JobQueue } from '../../core/ports/job-queue';
import { BullMqJobQueue } from './bullmq-job-queue';
import { InlineJobQueue } from './inline-job-queue';

@Global()
@Module({})
export class QueueModule {
  static forRoot(options?: { forceWorker?: boolean }): DynamicModule {
    const forceWorker = options?.forceWorker ?? false;
    return {
      module: QueueModule,
      global: true,
      providers: [
        InlineJobQueue,
        {
          provide: JOB_QUEUE,
          inject: [ConfigService, InlineJobQueue],
          useFactory: (
            config: ConfigService<Env, true>,
            inline: InlineJobQueue,
          ): JobQueue => {
            const redisUrl = config.get('REDIS_URL', { infer: true });
            if (!redisUrl) return inline;
            const runWorkers =
              forceWorker || config.get('WORKER_INLINE', { infer: true });
            return new BullMqJobQueue(redisUrl, runWorkers);
          },
        },
      ],
      exports: [JOB_QUEUE, InlineJobQueue],
    };
  }
}
