import { randomUUID } from 'node:crypto';
import mongoose, { Schema } from 'mongoose';
import {
  bypassWorkspaceIsolation,
  runInWorkspace,
} from '../src/core/context/request-context';
import { softDeletePlugin } from '../src/core/database/soft-delete.plugin';
import { workspacePlugin } from '../src/core/database/workspace.plugin';
import {
  SubscriptionSchema,
  UsageCounterSchema,
  type SubscriptionDocument,
  type UsageCounterDocument,
} from '../src/modules/billing/infrastructure/persistence/billing.schemas';

const URI =
  process.env.MONGO_URI_TEST ??
  'mongodb://localhost:27019/ktask_test?directConnection=true';

interface Note {
  _id: string;
  title: string;
  workspace_id: string;
  is_deleted: boolean;
}

const schema = new Schema<Note>({
  _id: { type: String, default: () => randomUUID() },
  title: String,
});
schema.plugin(workspacePlugin);
schema.plugin(softDeletePlugin);

describe('workspace isolation', () => {
  const connection = mongoose.createConnection(URI);
  const Notes = connection.model<Note>('note', schema, 'notes');
  const inA = <T>(fn: () => PromiseLike<T>) => runInWorkspace('ws-a', fn);
  const inB = <T>(fn: () => PromiseLike<T>) => runInWorkspace('ws-b', fn);
  const everything = () =>
    bypassWorkspaceIsolation(() => Notes.find().sort({ title: 1 }).lean());

  beforeAll(async () => {
    await connection.asPromise();
  });
  beforeEach(async () => {
    await bypassWorkspaceIsolation(() => Notes.deleteMany({}));
    await inA(() => Notes.create({ title: 'a' }));
    await inB(() => Notes.create({ title: 'b' }));
  });
  afterAll(async () => {
    await connection.dropDatabase();
    await connection.close();
  });

  it('stamps inserts, including insertMany', async () => {
    await inA(() => Notes.insertMany([{ title: 'a2' }]));
    const rows = await everything();
    expect(rows.map((n) => n.workspace_id)).toEqual(['ws-a', 'ws-a', 'ws-b']);
  });

  it('only reads its own workspace, whatever the filter says', async () => {
    const titles = async (filter: object) =>
      (await inA(() => Notes.find(filter).lean())).map((n) => n.title);
    expect(await titles({})).toEqual(['a']);
    expect(await titles({ workspace_id: 'ws-b' })).toEqual([]);
    expect(await titles({ $or: [{ title: 'b' }] })).toEqual([]);
    expect(await inA(() => Notes.countDocuments())).toBe(1);
    expect(await inA(() => Notes.distinct('title'))).toEqual(['a']);
  });

  it('cannot update or delete another workspace', async () => {
    await inA(() => Notes.updateMany({}, { title: 'changed' }));
    await inA(() => Notes.deleteOne({ title: 'b' }));
    expect((await everything()).map((n) => n.title)).toEqual(['b', 'changed']);
  });

  it('cannot move a row to another workspace', async () => {
    await expect(
      inA(() => Notes.updateOne({}, { $set: { workspace_id: 'ws-b' } })),
    ).rejects.toThrow(/workspace_id/);
    await expect(
      inA(() => Notes.create({ title: 'x', workspace_id: 'ws-b' })),
    ).rejects.toThrow(/another workspace/);
  });

  it('cannot save a document loaded from another workspace', async () => {
    const foreign = await inB(() => Notes.findOne());
    foreign!.title = 'hijacked';
    await expect(inA(() => foreign!.save())).rejects.toThrow(
      /another workspace/,
    );
    await expect(inA(() => foreign!.deleteOne())).rejects.toThrow(
      /another workspace/,
    );
  });

  it('scopes aggregations and refuses joins', async () => {
    const rows = await inA(() => Notes.aggregate([{ $project: { title: 1 } }]));
    expect(rows).toHaveLength(1);
    await expect(
      inA(() => Notes.aggregate([{ $unionWith: { coll: 'notes' } }])),
    ).rejects.toThrow(/not allowed/);
  });

  it('returns nothing and refuses writes without a workspace', async () => {
    expect(await Notes.find()).toEqual([]);
    expect(await Notes.aggregate([{ $match: {} }])).toEqual([]);
    await expect(Notes.create({ title: 'x' })).rejects.toThrow(/workspace/);
    await expect(Notes.updateMany({}, { title: 'x' })).rejects.toThrow(
      /workspace/,
    );
    await expect(Notes.deleteMany({})).rejects.toThrow(/workspace/);
    await expect(Notes.bulkWrite([])).rejects.toThrow(/workspace/);
    expect(await everything()).toHaveLength(2);
  });

  it('hides soft deleted rows unless asked', async () => {
    await inA(() => Notes.updateOne({}, { is_deleted: true }));
    expect(await inA(() => Notes.find())).toEqual([]);
    expect(await inA(() => Notes.aggregate([{ $match: {} }]))).toEqual([]);
    expect(
      await inA(() => Notes.find().setOptions({ withDeleted: true })),
    ).toHaveLength(1);
  });

  it('enforces workspacePlugin isolation on billing tenant schemas', async () => {
    const Subs = connection.model<SubscriptionDocument>(
      'billing_sub_test',
      SubscriptionSchema,
      'subscriptions_isolation_test',
    );
    const Usage = connection.model<UsageCounterDocument>(
      'billing_usage_test',
      UsageCounterSchema,
      'usage_isolation_test',
    );
    await bypassWorkspaceIsolation(() =>
      Promise.all([Subs.deleteMany({}), Usage.deleteMany({})]),
    );
    await inA(() =>
      Subs.create({
        _id: randomUUID(),
        plan_id: 'plan-free',
        status: 'Trialing',
      }),
    );
    await inB(() =>
      Subs.create({
        _id: randomUUID(),
        plan_id: 'plan-pro',
        status: 'Active',
      }),
    );

    const aSubs = await inA(() => Subs.find({}).lean());
    expect(aSubs).toHaveLength(1);
    expect(aSubs[0].plan_id).toBe('plan-free');
    expect(await Subs.find({}).lean()).toEqual([]);

    await inA(() =>
      Usage.create({
        _id: randomUUID(),
        metric: 'ai_calls',
        period_start: new Date('2026-01-01T00:00:00Z'),
        value: 5,
      }),
    );
    expect(await inB(() => Usage.find({}).lean())).toEqual([]);
    await expect(
      Usage.create({
        _id: randomUUID(),
        metric: 'ai_calls',
        period_start: new Date('2026-01-01T00:00:00Z'),
        value: 1,
      }),
    ).rejects.toThrow(/workspace/);
  });
});
