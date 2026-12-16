import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import type { RetroTemplate, SprintStatus } from '@ktask/contracts';
import { getActiveSession } from '../../../../core/database/unit-of-work';
import type {
  BoardRepository,
  RetroRepository,
  SprintCapacityRepository,
  SprintItemRepository,
  SprintRepository,
} from '../../application/ports/planning.repositories';
import type {
  Board,
  RetroItem,
  Retrospective,
  Sprint,
  SprintItem,
  SprintMemberCapacity,
} from '../../domain/planning.entity';
import {
  BOARD_MODEL_NAME,
  type BoardDocument,
  RETRO_MODEL_NAME,
  type RetroDocument,
  SPRINT_CAPACITY_MODEL_NAME,
  SPRINT_ITEM_MODEL_NAME,
  SPRINT_MODEL_NAME,
  type SprintCapacityDocument,
  type SprintDocument,
  type SprintItemDocument,
} from './planning.schemas';

function decToNum(value: Types.Decimal128 | number): number {
  if (typeof value === 'number') return value;
  return Number(value.toString());
}

const toBoard = (doc: BoardDocument): Board => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  name: doc.name,
  isDefault: doc.is_default,
  createdBy: doc.created_by,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toSprint = (doc: SprintDocument): Sprint => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  name: doc.name,
  goal: doc.goal,
  status: doc.status,
  startDate: doc.start_date,
  endDate: doc.end_date,
  startedAt: doc.started_at,
  completedAt: doc.completed_at,
  createdBy: doc.created_by,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toSprintItem = (doc: SprintItemDocument): SprintItem => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  sprintId: doc.sprint_id,
  workItemId: doc.work_item_id,
  addedAt: doc.added_at,
});

const toCapacity = (doc: SprintCapacityDocument): SprintMemberCapacity => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  sprintId: doc.sprint_id,
  userId: doc.user_id,
  capacityHours: decToNum(doc.capacity_hours),
});

const toRetro = (doc: RetroDocument): Retrospective => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  sprintId: doc.sprint_id,
  title: doc.title,
  template: doc.template,
  status: doc.status,
  items: doc.items.map((item) => ({
    id: item.id,
    columnKey: item.column_key,
    content: item.content,
    authorId: item.author_id,
    voterIds: [...item.voter_ids],
    createdAt: item.created_at,
  })),
  createdBy: doc.created_by,
  createdAt: doc.created_at,
  closedAt: doc.closed_at,
});

@Injectable()
export class MongoBoardRepository implements BoardRepository {
  constructor(
    @InjectModel(BOARD_MODEL_NAME) private readonly model: Model<BoardDocument>,
  ) {}

  async listByProject(projectId: string): Promise<Board[]> {
    const docs = await this.model
      .find({ project_id: projectId })
      .sort({ is_default: -1, created_at: 1 })
      .lean<BoardDocument[]>()
      .exec();
    return docs.map(toBoard);
  }

  async findById(id: string): Promise<Board | null> {
    const doc = await this.model.findOne({ _id: id }).lean<BoardDocument>().exec();
    return doc ? toBoard(doc) : null;
  }

  async create(input: {
    id: string;
    projectId: string;
    name: string;
    isDefault: boolean;
    actorId: string;
  }): Promise<Board> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      name: input.name,
      is_default: input.isDefault,
      created_by: input.actorId,
    });
    return toBoard(created.toObject());
  }
}

@Injectable()
export class MongoSprintRepository implements SprintRepository {
  constructor(
    @InjectModel(SPRINT_MODEL_NAME)
    private readonly model: Model<SprintDocument>,
  ) {}

  async listByProject(
    projectId: string,
    status?: SprintStatus,
  ): Promise<Sprint[]> {
    const filter: Record<string, unknown> = { project_id: projectId };
    if (status) filter.status = status;
    const docs = await this.model
      .find(filter)
      .sort({ start_date: -1, created_at: -1 })
      .lean<SprintDocument[]>()
      .exec();
    return docs.map(toSprint);
  }

  async listByProjects(projectIds: readonly string[]): Promise<Sprint[]> {
    if (projectIds.length === 0) return [];
    const docs = await this.model
      .find({ project_id: { $in: [...projectIds] } })
      .sort({ start_date: -1 })
      .lean<SprintDocument[]>()
      .exec();
    return docs.map(toSprint);
  }

  async findById(id: string): Promise<Sprint | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<SprintDocument>()
      .exec();
    return doc ? toSprint(doc) : null;
  }

  async hasActiveOrPlanning(projectId: string): Promise<boolean> {
    const count = await this.model
      .countDocuments({
        project_id: projectId,
        status: { $in: ['Planning', 'Active'] },
      })
      .exec();
    return count > 0;
  }

  async create(input: {
    id: string;
    projectId: string;
    name: string;
    goal: string | null;
    startDate: Date;
    endDate: Date;
    actorId: string;
  }): Promise<Sprint> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      name: input.name,
      goal: input.goal,
      status: 'Planning',
      start_date: input.startDate,
      end_date: input.endDate,
      started_at: null,
      completed_at: null,
      created_by: input.actorId,
    });
    return toSprint(created.toObject());
  }

  async update(
    id: string,
    patch: Partial<{
      name: string;
      goal: string | null;
      startDate: Date;
      endDate: Date;
      status: SprintStatus;
      startedAt: Date | null;
      completedAt: Date | null;
    }>,
  ): Promise<Sprint | null> {
    const set: Record<string, unknown> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.goal !== undefined) set.goal = patch.goal;
    if (patch.startDate !== undefined) set.start_date = patch.startDate;
    if (patch.endDate !== undefined) set.end_date = patch.endDate;
    if (patch.status !== undefined) set.status = patch.status;
    if (patch.startedAt !== undefined) set.started_at = patch.startedAt;
    if (patch.completedAt !== undefined) set.completed_at = patch.completedAt;

    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' })
      .lean<SprintDocument>()
      .exec();
    return doc ? toSprint(doc) : null;
  }
}

@Injectable()
export class MongoSprintItemRepository implements SprintItemRepository {
  constructor(
    @InjectModel(SPRINT_ITEM_MODEL_NAME)
    private readonly model: Model<SprintItemDocument>,
  ) {}

  async listBySprint(sprintId: string): Promise<SprintItem[]> {
    const docs = await this.model
      .find({ sprint_id: sprintId })
      .lean<SprintItemDocument[]>()
      .exec();
    return docs.map(toSprintItem);
  }

  async listBySprints(sprintIds: readonly string[]): Promise<SprintItem[]> {
    if (sprintIds.length === 0) return [];
    const docs = await this.model
      .find({ sprint_id: { $in: [...sprintIds] } })
      .lean<SprintItemDocument[]>()
      .exec();
    return docs.map(toSprintItem);
  }

  async findByWorkItemId(workItemId: string): Promise<SprintItem | null> {
    const doc = await this.model
      .findOne({ work_item_id: workItemId })
      .lean<SprintItemDocument>()
      .exec();
    return doc ? toSprintItem(doc) : null;
  }

  async assignToSprint(
    id: string,
    sprintId: string,
    workItemId: string,
  ): Promise<void> {
    const session = getActiveSession();
    const existing = await this.model
      .findOneAndUpdate(
        { work_item_id: workItemId },
        { $set: { sprint_id: sprintId, added_at: new Date() } },
        { returnDocument: 'after' },
      )
      .session(session ?? null)
      .exec();
    if (!existing) {
      const payload = {
        _id: id,
        sprint_id: sprintId,
        work_item_id: workItemId,
        added_at: new Date(),
      };
      if (session) {
        await this.model.create([payload], { session });
      } else {
        await this.model.create(payload);
      }
    }
  }

  async removeFromSprint(
    sprintId: string,
    workItemId: string,
  ): Promise<boolean> {
    const res = await this.model
      .deleteOne({ sprint_id: sprintId, work_item_id: workItemId })
      .session(getActiveSession() ?? null)
      .exec();
    return (res.deletedCount ?? 0) > 0;
  }
}

@Injectable()
export class MongoSprintCapacityRepository implements SprintCapacityRepository {
  constructor(
    @InjectModel(SPRINT_CAPACITY_MODEL_NAME)
    private readonly model: Model<SprintCapacityDocument>,
  ) {}

  async listBySprint(sprintId: string): Promise<SprintMemberCapacity[]> {
    const docs = await this.model
      .find({ sprint_id: sprintId })
      .lean<SprintCapacityDocument[]>()
      .exec();
    return docs.map(toCapacity);
  }

  async replaceForSprint(
    sprintId: string,
    entries: ReadonlyArray<{ id: string; userId: string; capacityHours: number }>,
  ): Promise<SprintMemberCapacity[]> {
    await this.model.deleteMany({ sprint_id: sprintId }).exec();
    if (entries.length === 0) return [];
    const created = await this.model.insertMany(
      entries.map((entry) => ({
        _id: entry.id,
        sprint_id: sprintId,
        user_id: entry.userId,
        capacity_hours: Types.Decimal128.fromString(String(entry.capacityHours)),
      })),
    );
    return created.map((doc) => toCapacity(doc.toObject()));
  }
}

@Injectable()
export class MongoRetroRepository implements RetroRepository {
  constructor(
    @InjectModel(RETRO_MODEL_NAME) private readonly model: Model<RetroDocument>,
  ) {}

  async listByProject(projectId: string): Promise<Retrospective[]> {
    const docs = await this.model
      .find({ project_id: projectId })
      .sort({ created_at: -1 })
      .lean<RetroDocument[]>()
      .exec();
    return docs.map(toRetro);
  }

  async findById(id: string): Promise<Retrospective | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<RetroDocument>()
      .exec();
    return doc ? toRetro(doc) : null;
  }

  async create(input: {
    id: string;
    projectId: string;
    sprintId: string | null;
    title: string;
    template: RetroTemplate;
    actorId: string;
  }): Promise<Retrospective> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      sprint_id: input.sprintId,
      title: input.title,
      template: input.template,
      status: 'Open',
      items: [],
      created_by: input.actorId,
      created_at: new Date(),
      closed_at: null,
    });
    return toRetro(created.toObject());
  }

  async addItem(retroId: string, item: RetroItem): Promise<Retrospective | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: retroId },
        {
          $push: {
            items: {
              id: item.id,
              column_key: item.columnKey,
              content: item.content,
              author_id: item.authorId,
              voter_ids: [...item.voterIds],
              created_at: item.createdAt,
            },
          },
        },
        { returnDocument: 'after' },
      )
      .lean<RetroDocument>()
      .exec();
    return doc ? toRetro(doc) : null;
  }

  async removeItem(retroId: string, itemId: string): Promise<Retrospective | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: retroId },
        { $pull: { items: { id: itemId } } },
        { returnDocument: 'after' },
      )
      .lean<RetroDocument>()
      .exec();
    return doc ? toRetro(doc) : null;
  }

  async toggleVote(
    retroId: string,
    itemId: string,
    userId: string,
  ): Promise<Retrospective | null> {
    const current = await this.model
      .findOne({ _id: retroId })
      .lean<RetroDocument>()
      .exec();
    if (!current) return null;
    const item = current.items.find((i) => i.id === itemId);
    if (!item) return null;
    const hasVoted = item.voter_ids.includes(userId);
    const update = hasVoted
      ? { $pull: { 'items.$.voter_ids': userId } }
      : { $addToSet: { 'items.$.voter_ids': userId } };

    const doc = await this.model
      .findOneAndUpdate(
        { _id: retroId, 'items.id': itemId },
        update,
        { returnDocument: 'after' },
      )
      .lean<RetroDocument>()
      .exec();
    return doc ? toRetro(doc) : null;
  }

  async close(retroId: string, closedAt: Date): Promise<Retrospective | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: retroId },
        { $set: { status: 'Closed', closed_at: closedAt } },
        { returnDocument: 'after' },
      )
      .lean<RetroDocument>()
      .exec();
    return doc ? toRetro(doc) : null;
  }
}
