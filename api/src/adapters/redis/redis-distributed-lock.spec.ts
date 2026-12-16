import { jest } from '@jest/globals';
import {
  RedisDistributedLock,
  type RedisLockClient,
} from './redis-distributed-lock';

describe('RedisDistributedLock', () => {
  it('acquires lock with PX NX, runs work, and releases with Lua script', async () => {
    const setMock = jest.fn<RedisLockClient['set']>(async () => 'OK');
    const evalMock = jest.fn<RedisLockClient['eval']>(async () => 1);
    const client: RedisLockClient = { set: setMock, eval: evalMock };
    const lock = new RedisDistributedLock(client, 'test:lock:');
    const result = await lock.withLock('billing-job', 30_000, async () => 42);

    expect(result).toEqual({ acquired: true, value: 42 });
    expect(setMock).toHaveBeenCalledWith(
      'test:lock:billing-job',
      expect.any(String),
      'PX',
      30_000,
      'NX',
    );
    expect(evalMock).toHaveBeenCalledTimes(1);
  });

  it('returns acquired=false and skips fn when lock is held by another owner', async () => {
    const setMock = jest.fn<RedisLockClient['set']>(async () => null);
    const evalMock = jest.fn<RedisLockClient['eval']>(async () => 0);
    const client: RedisLockClient = { set: setMock, eval: evalMock };
    const lock = new RedisDistributedLock(client);
    const fn = jest.fn(async () => 'never');
    const result = await lock.withLock('job:x', 5000, fn);

    expect(result).toEqual({ acquired: false });
    expect(fn).not.toHaveBeenCalled();
    expect(evalMock).not.toHaveBeenCalled();
  });

  it('always releases lock even when fn throws', async () => {
    const setMock = jest.fn<RedisLockClient['set']>(async () => 'OK');
    const evalMock = jest.fn<RedisLockClient['eval']>(async () => 1);
    const client: RedisLockClient = { set: setMock, eval: evalMock };
    const lock = new RedisDistributedLock(client);
    await expect(
      lock.withLock('job:err', 5000, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(evalMock).toHaveBeenCalledTimes(1);
  });
});
