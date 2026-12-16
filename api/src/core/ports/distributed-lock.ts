export type LockResult<T> =
  | { readonly acquired: true; readonly value: T }
  | { readonly acquired: false };

export interface DistributedLock {
  /**
   * Acquires an exclusive distributed lock for `key` with lease `ttlMs`, runs `fn`,
   * and releases the lock when `fn` finishes. Returns `{ acquired: false }` if another
   * instance currently holds the lock.
   */
  withLock<T>(
    key: string,
    ttlMs: number,
    fn: () => Promise<T>,
  ): Promise<LockResult<T>>;
}

export const DISTRIBUTED_LOCK = Symbol('DistributedLock');
