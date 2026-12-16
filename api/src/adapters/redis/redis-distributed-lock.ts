import { randomUUID } from 'node:crypto';
import type {
  DistributedLock,
  LockResult,
} from '../../core/ports/distributed-lock';

export interface RedisLockClient {
  set(
    key: string,
    value: string,
    pxToken: 'PX',
    ttlMs: number,
    nxToken: 'NX',
  ): Promise<string | null>;
  eval(
    script: string,
    numKeys: number,
    key: string,
    token: string,
  ): Promise<unknown>;
}

const RELEASE_LUA =
  'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end';

/**
 * Redis SET NX PX distributed lock with atomic Lua release (never releases another owner's lease).
 */
export class RedisDistributedLock implements DistributedLock {
  constructor(
    private readonly client: RedisLockClient,
    private readonly prefix = 'ktask:lock:',
  ) {}

  async withLock<T>(
    key: string,
    ttlMs: number,
    fn: () => Promise<T>,
  ): Promise<LockResult<T>> {
    const lockKey = `${this.prefix}${key}`;
    const token = randomUUID();
    const ok = await this.client.set(lockKey, token, 'PX', ttlMs, 'NX');
    if (ok !== 'OK') {
      return { acquired: false };
    }

    try {
      const value = await fn();
      return { acquired: true, value };
    } finally {
      await this.client.eval(RELEASE_LUA, 1, lockKey, token);
    }
  }
}
