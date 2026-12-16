import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { type ConnectionOptions, Queue, Worker } from 'bullmq';
import type {
  EnqueueJobOptions,
  JobHandler,
  JobQueue,
} from '../../core/ports/job-queue';

export function parseRedisConnectionOptions(redisUrl: string): ConnectionOptions {
  const parsed = new URL(redisUrl);
  const dbText = parsed.pathname.replace(/^\//, '');
  const db = dbText ? Number.parseInt(dbText, 10) : undefined;
  return {
    host: parsed.hostname || '127.0.0.1',
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
    username: parsed.username || undefined,
    password: parsed.password || undefined,
    ...(Number.isFinite(db) ? { db } : {}),
    ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

/**
 * Redis-backed BullMQ job queue and optional worker runner.
 * Producers enqueue with jobId deduplication + exponential backoff; workers process
 * asynchronously in `worker.ts` (or inline when `WORKER_INLINE=true`).
 */
export class BullMqJobQueue implements JobQueue, OnModuleDestroy {
  private readonly logger = new Logger(BullMqJobQueue.name);
  private readonly connection: ConnectionOptions;
  private readonly queues = new Map<string, Queue>();
  private readonly workers = new Map<string, Worker>();
  private readonly handlers = new Map<string, Map<string, JobHandler>>();

  constructor(
    redisUrl: string,
    private readonly runWorkers: boolean,
  ) {
    this.connection = parseRedisConnectionOptions(redisUrl);
  }

  registerProcessor(queue: string, topic: string, handler: JobHandler): void {
    let topicMap = this.handlers.get(queue);
    if (!topicMap) {
      topicMap = new Map<string, JobHandler>();
      this.handlers.set(queue, topicMap);
    }
    topicMap.set(topic, handler);

    if (this.runWorkers && !this.workers.has(queue)) {
      const worker = new Worker(
        `ktask-${queue}`,
        async (job) => {
          const fn = this.handlers.get(queue)?.get(job.name);
          if (!fn) {
            this.logger.warn(`No BullMQ processor for ${queue}:${job.name}`);
            return;
          }
          await fn((job.data ?? {}) as Record<string, unknown>);
        },
        { connection: this.connection, concurrency: 5 },
      );
      worker.on('failed', (job, err) => {
        this.logger.warn(
          `BullMQ job ${queue}:${job?.name ?? 'unknown'} (${job?.id ?? '?'}) failed: ${err.message}`,
        );
      });
      this.workers.set(queue, worker);
    }
  }

  async enqueue(
    queue: string,
    topic: string,
    payload: Record<string, unknown>,
    options?: EnqueueJobOptions,
  ): Promise<void> {
    const q = this.getOrCreateQueue(queue);
    await q.add(topic, payload, {
      jobId: options?.jobId,
      delay: options?.delayMs,
      attempts: options?.attempts ?? 5,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: { age: 24 * 3600, count: 1000 },
      removeOnFail: { age: 7 * 24 * 3600 },
    });
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([
      ...Array.from(this.workers.values()).map((w) =>
        w.close().catch(() => undefined),
      ),
      ...Array.from(this.queues.values()).map((q) =>
        q.close().catch(() => undefined),
      ),
    ]);
  }

  private getOrCreateQueue(queue: string): Queue {
    const existing = this.queues.get(queue);
    if (existing) return existing;
    const created = new Queue(`ktask-${queue}`, {
      connection: this.connection,
    });
    this.queues.set(queue, created);
    return created;
  }
}
