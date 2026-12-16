import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { Redis } from 'ioredis';
import type { Env } from '../../core/config/env';
import {
  DISTRIBUTED_LOCK,
  type DistributedLock,
} from '../../core/ports/distributed-lock';
import { JOB_LOCK_MODEL_NAME, JobLockSchema } from './lock.schema';
import { MongoDistributedLock } from './mongo-distributed-lock';
import { RedisDistributedLock } from './redis-distributed-lock';

export const REDIS_CLIENT = Symbol('RedisClient');

@Injectable()
class RedisLifecycle implements OnModuleDestroy {
  private readonly logger = new Logger(RedisLifecycle.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly client: Redis | null,
  ) {}

  async onModuleDestroy(): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
      this.logger.debug('Redis client disconnected.');
    }
  }
}

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: JOB_LOCK_MODEL_NAME, schema: JobLockSchema },
    ]),
  ],
  providers: [
    MongoDistributedLock,
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): Redis | null => {
        const url = config.get('REDIS_URL', { infer: true });
        if (!url) return null;
        return new Redis(url, { maxRetriesPerRequest: 3 });
      },
    },
    {
      provide: DISTRIBUTED_LOCK,
      inject: [REDIS_CLIENT, MongoDistributedLock],
      useFactory: (
        redis: Redis | null,
        mongoLock: MongoDistributedLock,
      ): DistributedLock => {
        if (redis) {
          return new RedisDistributedLock(redis);
        }
        return mongoLock;
      },
    },
    RedisLifecycle,
  ],
  exports: [REDIS_CLIENT, DISTRIBUTED_LOCK, MongoDistributedLock],
})
export class RedisModule {}
