import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  DistributedLock,
  LockResult,
} from '../../core/ports/distributed-lock';
import { JOB_LOCK_MODEL_NAME, type JobLockDocument } from './lock.schema';

function isDuplicateKey(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

/**
 * MongoDB-backed distributed lock fallback used when REDIS_URL is not configured.
 * Guarantees mutual exclusion across multiple API/worker instances sharing MongoDB.
 */
@Injectable()
export class MongoDistributedLock implements DistributedLock {
  constructor(
    @InjectModel(JOB_LOCK_MODEL_NAME)
    private readonly model: Model<JobLockDocument>,
  ) {}

  async withLock<T>(
    key: string,
    ttlMs: number,
    fn: () => Promise<T>,
  ): Promise<LockResult<T>> {
    const owner = randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMs);

    try {
      const acquired = await this.model
        .findOneAndUpdate(
          { _id: key, expires_at: { $lte: now } },
          { $set: { owner, expires_at: expiresAt } },
          { upsert: true, returnDocument: 'after' },
        )
        .lean<JobLockDocument>()
        .exec();
      if (!acquired || acquired.owner !== owner) {
        return { acquired: false };
      }
    } catch (err) {
      if (isDuplicateKey(err)) {
        return { acquired: false };
      }
      throw err;
    }

    try {
      const value = await fn();
      return { acquired: true, value };
    } finally {
      await this.model.deleteOne({ _id: key, owner }).exec();
    }
  }
}
