import { jest } from '@jest/globals';
import { parseRedisConnectionOptions } from './bullmq-job-queue';
import { InlineJobQueue } from './inline-job-queue';

describe('Queue adapters', () => {
  it('parses redis:// and rediss:// connection options for BullMQ', () => {
    expect(parseRedisConnectionOptions('redis://:secret@127.0.0.1:6380/2')).toEqual({
      host: '127.0.0.1',
      port: 6380,
      username: undefined,
      password: 'secret',
      db: 2,
      maxRetriesPerRequest: null,
    });
    expect(parseRedisConnectionOptions('rediss://user:pass@cache.ktask.dev:6380')).toMatchObject({
      host: 'cache.ktask.dev',
      port: 6380,
      username: 'user',
      password: 'pass',
      tls: {},
      maxRetriesPerRequest: null,
    });
  });

  it('InlineJobQueue executes registered processors and tolerates unknown topics', async () => {
    const queue = new InlineJobQueue();
    const received: Record<string, unknown>[] = [];
    queue.registerProcessor('mail', 'mail.send.v1', async (payload) => {
      received.push(payload);
    });
    await queue.enqueue('mail', 'mail.send.v1', { to: 'a@b.test' });
    expect(received).toEqual([{ to: 'a@b.test' }]);

    const handler = jest.fn(async () => undefined);
    await expect(
      queue.enqueue('unknown', 'missing', { x: 1 }),
    ).resolves.toBeUndefined();
    expect(handler).not.toHaveBeenCalled();
  });
});
