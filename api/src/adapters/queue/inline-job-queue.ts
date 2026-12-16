import { Injectable, Logger } from '@nestjs/common';
import type {
  EnqueueJobOptions,
  JobHandler,
  JobQueue,
} from '../../core/ports/job-queue';

/**
 * In-process job dispatcher used when REDIS_URL is not configured (e.g. unit/e2e tests
 * or lightweight local dev). Durability is still preserved by MongoDB `outbox_messages`.
 */
@Injectable()
export class InlineJobQueue implements JobQueue {
  private readonly logger = new Logger(InlineJobQueue.name);
  private readonly handlers = new Map<string, JobHandler>();

  registerProcessor(queue: string, topic: string, handler: JobHandler): void {
    this.handlers.set(`${queue}:${topic}`, handler);
  }

  async enqueue(
    queue: string,
    topic: string,
    payload: Record<string, unknown>,
    _options?: EnqueueJobOptions,
  ): Promise<void> {
    const handler = this.handlers.get(`${queue}:${topic}`);
    if (!handler) {
      this.logger.warn(`No inline processor registered for ${queue}:${topic}`);
      return;
    }
    await handler(payload);
  }
}
