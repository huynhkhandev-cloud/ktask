import './e2e-env';
import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AppModule } from '../src/app.module';
import {
  DISTRIBUTED_LOCK,
  type DistributedLock,
} from '../src/core/ports/distributed-lock';
import {
  OUTBOX_MODEL_NAME,
  type OutboxMessageDocument,
} from '../src/core/outbox/outbox.schema';
import { OutboxService } from '../src/core/outbox/outbox.service';
import { WorkerModule } from '../src/worker.module';

describe('Infra: Outbox, Distributed Locks, and WorkerModule (e2e)', () => {
  it('enforces MongoDistributedLock mutual exclusion and Outbox durable retry/relay', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();

    try {
      const lock = moduleRef.get<DistributedLock>(DISTRIBUTED_LOCK);
      const outbox = moduleRef.get(OutboxService);
      const outboxModel = moduleRef.get<Model<OutboxMessageDocument>>(
        getModelToken(OUTBOX_MODEL_NAME),
      );
      await outboxModel.deleteMany({});

      // 1. Mutual exclusion under contention
      let releaseFirst!: () => void;
      const firstHolding = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      let enteredFirst!: () => void;
      const firstEntered = new Promise<void>((resolve) => {
        enteredFirst = resolve;
      });

      const run1 = lock.withLock('test:exclusive-job', 10_000, async () => {
        enteredFirst();
        await firstHolding;
        return 'winner';
      });

      await firstEntered;
      const run2 = await lock.withLock('test:exclusive-job', 10_000, async () => {
        return 'should-not-run';
      });
      expect(run2).toEqual({ acquired: false });

      releaseFirst();
      expect(await run1).toEqual({ acquired: true, value: 'winner' });

      // Lock is released; subsequent caller acquires cleanly
      const run3 = await lock.withLock('test:exclusive-job', 10_000, async () => {
        return 'second-round';
      });
      expect(run3).toEqual({ acquired: true, value: 'second-round' });

      // 2. Durable Outbox retry & relay
      let attempts = 0;
      const received: Record<string, unknown>[] = [];
      outbox.registerHandler('test', 'flaky.event.v1', async (payload) => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error('transient downstream timeout');
        }
        received.push(payload);
      });

      const id = await outbox.enqueue({
        queue: 'test',
        topic: 'flaky.event.v1',
        payload: { hello: 'world' },
      });

      // First attempt failed -> durably kept as Pending with backoff
      const afterFail = await outboxModel.findOne({ _id: id }).lean();
      expect(afterFail).not.toBeNull();
      expect(afterFail!.status).toBe('Pending');
      expect(afterFail!.attempts).toBe(1);
      expect(afterFail!.last_error).toContain('transient downstream timeout');

      // Make due now and run relayPending -> succeeds on attempt 2
      await outboxModel.updateOne(
        { _id: id },
        { $set: { next_attempt_at: new Date(Date.now() - 1000) } },
      );
      const relayed = await outbox.relayPending(10);
      expect(relayed).toBe(1);
      expect(received).toEqual([{ hello: 'world' }]);

      const afterSuccess = await outboxModel.findOne({ _id: id }).lean();
      expect(afterSuccess!.status).toBe('Dispatched');
      expect(afterSuccess!.attempts).toBe(2);
      expect(afterSuccess!.dispatched_at).toBeTruthy();
    } finally {
      await moduleRef.close();
    }
  });

  it('boots and shuts down standalone WorkerModule cleanly', async () => {
    const workerRef = await Test.createTestingModule({
      imports: [WorkerModule],
    }).compile();
    try {
      await workerRef.init();
      const outbox = workerRef.get(OutboxService);
      expect(outbox).toBeDefined();
    } finally {
      await workerRef.close();
    }
  });
});
