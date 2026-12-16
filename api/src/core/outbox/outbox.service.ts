import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import type { Model } from 'mongoose';
import { uuidv7 } from 'uuidv7';
import type { Env } from '../config/env';
import { getActiveSession } from '../database/unit-of-work';
import {
  DISTRIBUTED_LOCK,
  type DistributedLock,
} from '../ports/distributed-lock';
import { JOB_QUEUE, type JobHandler, type JobQueue } from '../ports/job-queue';
import {
  OUTBOX_MODEL_NAME,
  type OutboxMessageDocument,
} from './outbox.schema';

export interface AppendOutboxInput {
  readonly queue: string;
  readonly topic: string;
  readonly payload: Record<string, unknown>;
  readonly maxAttempts?: number;
}

@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);
  private readonly isTestEnv: boolean;
  private readonly workerInline: boolean;

  constructor(
    @InjectModel(OUTBOX_MODEL_NAME)
    private readonly model: Model<OutboxMessageDocument>,
    @Inject(JOB_QUEUE) private readonly jobQueue: JobQueue,
    @Inject(DISTRIBUTED_LOCK) private readonly lock: DistributedLock,
    config: ConfigService<Env, true>,
  ) {
    this.isTestEnv = config.get('NODE_ENV', { infer: true }) === 'test';
    this.workerInline = config.get('WORKER_INLINE', { infer: true });
  }

  registerHandler(queue: string, topic: string, handler: JobHandler): void {
    this.jobQueue.registerProcessor(queue, topic, handler);
  }

  /**
   * Durably appends a side effect to MongoDB `outbox_messages`.
   * Automatically participates in any active `UnitOfWork` transaction session.
   */
  async append(input: AppendOutboxInput): Promise<string> {
    const id = uuidv7();
    const now = new Date();
    const doc = {
      _id: id,
      queue: input.queue,
      topic: input.topic,
      payload: input.payload,
      status: 'Pending' as const,
      attempts: 0,
      max_attempts: input.maxAttempts ?? 5,
      next_attempt_at: now,
      last_error: null,
      created_at: now,
      dispatched_at: null,
    };
    const session = getActiveSession();
    if (session) {
      await this.model.create([doc], { session });
    } else {
      await this.model.create(doc);
    }
    return id;
  }

  /**
   * Durably appends the outbox message and immediately attempts dispatch when not
   * inside an uncommitted transaction. If dispatch fails, the message remains in
   * MongoDB with exponential backoff for the outbox relay worker.
   */
  async enqueue(input: AppendOutboxInput): Promise<string> {
    const id = await this.append(input);
    if (!getActiveSession()) {
      await this.dispatchById(id);
    }
    return id;
  }

  async dispatchById(id: string): Promise<boolean> {
    const claimed = await this.model
      .findOneAndUpdate(
        { _id: id, status: 'Pending' },
        { $set: { status: 'Processing' }, $inc: { attempts: 1 } },
        { returnDocument: 'after' },
      )
      .lean<OutboxMessageDocument>()
      .exec();
    if (!claimed) return false;
    return this.executeClaimed(claimed);
  }

  /** Polls pending outbox messages under a distributed lock so only one worker relays at a time. */
  @Cron('*/10 * * * * *')
  async relayScheduled(): Promise<void> {
    if (this.isTestEnv || !this.workerInline) return;
    await this.relayPending(50);
  }

  async relayPending(limit = 50): Promise<number> {
    const res = await this.lock.withLock('job:outbox-relay', 25_000, async () => {
      let processed = 0;
      const now = new Date();
      for (let i = 0; i < limit; i += 1) {
        const claimed = await this.model
          .findOneAndUpdate(
            { status: 'Pending', next_attempt_at: { $lte: now } },
            { $set: { status: 'Processing' }, $inc: { attempts: 1 } },
            { sort: { next_attempt_at: 1 }, returnDocument: 'after' },
          )
          .lean<OutboxMessageDocument>()
          .exec();
        if (!claimed) break;
        await this.executeClaimed(claimed);
        processed += 1;
      }
      return processed;
    });
    return res.acquired ? res.value : 0;
  }

  private async executeClaimed(doc: OutboxMessageDocument): Promise<boolean> {
    try {
      await this.jobQueue.enqueue(doc.queue, doc.topic, doc.payload, {
        jobId: doc._id,
        attempts: doc.max_attempts,
      });
      await this.model
        .updateOne(
          { _id: doc._id },
          {
            $set: {
              status: 'Dispatched',
              dispatched_at: new Date(),
              last_error: null,
            },
          },
        )
        .exec();
      return true;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Outbox dispatch failed';
      const exhausted = doc.attempts >= doc.max_attempts;
      const backoffMs = Math.min(60, 2 ** doc.attempts) * 60_000;
      await this.model
        .updateOne(
          { _id: doc._id },
          {
            $set: {
              status: exhausted ? 'Failed' : 'Pending',
              last_error: errorMessage,
              next_attempt_at: new Date(Date.now() + backoffMs),
            },
          },
        )
        .exec();
      this.logger.warn(
        `Outbox message ${doc._id} (${doc.topic}) attempt ${doc.attempts}/${doc.max_attempts} failed: ${errorMessage}`,
      );
      return false;
    }
  }
}
