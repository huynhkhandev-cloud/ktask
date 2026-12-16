import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type {
  AnyWorkItemType,
  WorkItemLinkType,
  WorkItemPriority,
} from '@ktask/contracts';
import type { Model } from 'mongoose';
import { getActiveSession } from '../../../../core/database/unit-of-work';
import { ConflictError } from '../../../../core/errors/app-error';
import type {
  ReopenRepository,
  StatusTransitionRepository,
  TimeLogRepository,
  WorkItemLinkRepository,
  WorkItemRepository,
  WorkItemTemplateRepository,
} from '../../application/ports/work-items.repositories';
import type {
  TimeLog,
  WorkItem,
  WorkItemLink,
  WorkItemReopen,
  WorkItemStatusTransition,
  WorkItemTemplate,
} from '../../domain/work-item.entity';
import {
  fromDecimal,
  REOPEN_MODEL_NAME,
  STATUS_TRANSITION_MODEL_NAME,
  TIME_LOG_MODEL_NAME,
  type TimeLogDocument,
  toDecimal,
  WORK_ITEM_LINK_MODEL_NAME,
  WORK_ITEM_MODEL_NAME,
  WORK_ITEM_TEMPLATE_MODEL_NAME,
  type WorkItemDocument,
  type WorkItemLinkDocument,
  type WorkItemReopenDocument,
  type WorkItemStatusTransitionDocument,
  type WorkItemTemplateDocument,
} from './work-items.schemas';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toWorkItem = (doc: WorkItemDocument): WorkItem => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  number: doc.number,
  key: doc.key,
  type: doc.type,
  title: doc.title,
  description: doc.description ?? null,
  statusId: doc.status_id,
  priority: doc.priority,
  storyPoints: fromDecimal(doc.story_points),
  assigneeId: doc.assignee_id ?? null,
  reporterId: doc.reporter_id ?? null,
  reporterInherits: Boolean(doc.reporter_inherits),
  sprintId: doc.sprint_id ?? null,
  parentId: doc.parent_id ?? null,
  dueDate: doc.due_date ?? null,
  estimateHours: fromDecimal(doc.estimate_hours),
  spentHours: fromDecimal(doc.spent_hours) ?? 0,
  order: doc.order ?? 0,
  isArchived: Boolean(doc.is_archived),
  archivedAt: doc.archived_at ?? null,
  labelIds: doc.label_ids ?? [],
  createdAt: doc.created_at,
  createdBy: doc.created_by,
  updatedAt: doc.updated_at,
  updatedBy: doc.updated_by,
});

const toLink = (doc: WorkItemLinkDocument): WorkItemLink => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  sourceId: doc.source_id,
  targetId: doc.target_id,
  linkType: doc.link_type,
  createdAt: doc.created_at,
  createdBy: doc.created_by,
});

const toTimeLog = (doc: TimeLogDocument): TimeLog => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  workItemId: doc.work_item_id,
  projectId: doc.project_id,
  userId: doc.user_id,
  hours: fromDecimal(doc.hours) ?? 0,
  description: doc.description ?? null,
  loggedAt: doc.logged_at,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toTransition = (
  doc: WorkItemStatusTransitionDocument,
): WorkItemStatusTransition => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  workItemId: doc.work_item_id,
  projectId: doc.project_id,
  fromStatusId: doc.from_status_id ?? null,
  toStatusId: doc.to_status_id,
  changedById: doc.changed_by_id,
  changedAt: doc.changed_at,
});

const toReopen = (doc: WorkItemReopenDocument): WorkItemReopen => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  workItemId: doc.work_item_id,
  projectId: doc.project_id,
  fromStatusId: doc.from_status_id,
  toStatusId: doc.to_status_id,
  fromStatusName: doc.from_status_name,
  toStatusName: doc.to_status_name,
  reopenedByUserId: doc.reopened_by_user_id,
  reopenedAt: doc.reopened_at,
});

const toTemplate = (doc: WorkItemTemplateDocument): WorkItemTemplate => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  type: doc.type,
  body: doc.body,
  updatedAt: doc.updated_at,
  updatedBy: doc.updated_by,
});

@Injectable()
export class MongoWorkItemRepository implements WorkItemRepository {
  constructor(
    @InjectModel(WORK_ITEM_MODEL_NAME)
    private readonly model: Model<WorkItemDocument>,
  ) {}

  async findById(id: string): Promise<WorkItem | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .session(getActiveSession() ?? null)
      .lean<WorkItemDocument>()
      .exec();
    return doc ? toWorkItem(doc) : null;
  }

  async findByIds(ids: readonly string[]): Promise<WorkItem[]> {
    if (ids.length === 0) return [];
    const docs = await this.model
      .find({ _id: { $in: [...ids] } })
      .lean<WorkItemDocument[]>()
      .exec();
    return docs.map(toWorkItem);
  }

  async findByKey(key: string): Promise<WorkItem | null> {
    const doc = await this.model
      .findOne({ key: key.trim().toUpperCase() })
      .lean<WorkItemDocument>()
      .exec();
    return doc ? toWorkItem(doc) : null;
  }

  async listByProject(options: {
    projectId: string;
    sprintId?: string;
    assigneeId?: string;
    type?: AnyWorkItemType;
    parentId?: string;
    archived: boolean;
    page: number;
    pageSize: number;
  }): Promise<{ items: WorkItem[]; total: number }> {
    const filter: Record<string, unknown> = {
      project_id: options.projectId,
      is_archived: options.archived,
    };
    if (options.sprintId) filter.sprint_id = options.sprintId;
    if (options.assigneeId) filter.assignee_id = options.assigneeId;
    if (options.type) filter.type = options.type;
    if (options.parentId) filter.parent_id = options.parentId;

    const skip = (options.page - 1) * options.pageSize;
    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        // _id breaks ties, so an item cannot repeat or vanish between pages.
        .sort({ order: 1, created_at: -1, _id: 1 })
        .skip(skip)
        .limit(options.pageSize)
        .lean<WorkItemDocument[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { items: docs.map(toWorkItem), total };
  }

  async listBacklog(projectId: string): Promise<WorkItem[]> {
    const docs = await this.model
      .find({ project_id: projectId, sprint_id: null, is_archived: false })
      .sort({ order: 1, created_at: -1 })
      .lean<WorkItemDocument[]>()
      .exec();
    return docs.map(toWorkItem);
  }

  async listMine(
    userId: string,
    accessibleProjectIds: readonly string[],
  ): Promise<WorkItem[]> {
    if (accessibleProjectIds.length === 0) return [];
    const docs = await this.model
      .find({
        project_id: { $in: [...accessibleProjectIds] },
        assignee_id: userId,
        is_archived: false,
      })
      .sort({ due_date: 1, updated_at: -1 })
      .lean<WorkItemDocument[]>()
      .exec();
    return docs.map(toWorkItem);
  }

  async search(
    query: string,
    accessibleProjectIds: readonly string[],
    limit: number,
  ): Promise<WorkItem[]> {
    if (accessibleProjectIds.length === 0) return [];
    const regex = new RegExp(escapeRegex(query.trim()), 'i');
    const numeric = /^\d+$/.test(query.trim()) ? Number(query.trim()) : null;
    const or: Record<string, unknown>[] = [{ key: regex }, { title: regex }];
    if (numeric !== null) or.push({ number: numeric });

    const docs = await this.model
      .find({
        project_id: { $in: [...accessibleProjectIds] },
        $or: or,
      })
      .sort({ updated_at: -1 })
      .limit(limit)
      .lean<WorkItemDocument[]>()
      .exec();
    return docs.map(toWorkItem);
  }

  async listChildren(parentId: string): Promise<WorkItem[]> {
    const docs = await this.model
      .find({ parent_id: parentId })
      .sort({ order: 1, created_at: 1 })
      .lean<WorkItemDocument[]>()
      .exec();
    return docs.map(toWorkItem);
  }

  async countChildren(parentId: string): Promise<number> {
    return this.model.countDocuments({ parent_id: parentId }).exec();
  }

  async hasItemsInStatus(
    projectId: string,
    statusId: string,
  ): Promise<boolean> {
    return (
      (await this.model
        .countDocuments({ project_id: projectId, status_id: statusId })
        .exec()) > 0
    );
  }

  async countNonArchivedInStatus(
    projectId: string,
    statusId: string,
    sprintId: string | null,
    excludeItemId?: string,
  ): Promise<number> {
    const filter: Record<string, unknown> = {
      project_id: projectId,
      status_id: statusId,
      is_archived: false,
    };
    if (sprintId) filter.sprint_id = sprintId;
    if (excludeItemId) filter._id = { $ne: excludeItemId };
    return this.model.countDocuments(filter).exec();
  }

  async countInProgressByAssignee(
    projectId: string,
    inProgressStatusIds: readonly string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (inProgressStatusIds.length === 0) return map;
    const rows = await this.model
      .aggregate<{ _id: string; count: number }>([
        {
          $match: {
            project_id: projectId,
            is_archived: false,
            status_id: { $in: [...inProgressStatusIds] },
            assignee_id: { $ne: null },
          },
        },
        { $group: { _id: '$assignee_id', count: { $sum: 1 } } },
      ])
      .exec();
    for (const r of rows) map.set(r._id, r.count);
    return map;
  }

  async maxOrderInStatus(projectId: string, statusId: string): Promise<number> {
    const last = await this.model
      .findOne({ project_id: projectId, status_id: statusId })
      .sort({ order: -1 })
      .select({ order: 1 })
      .lean<{ order?: number }>()
      .exec();
    return last?.order ?? -1;
  }

  async create(input: {
    id: string;
    projectId: string;
    number: number;
    key: string;
    type: AnyWorkItemType;
    title: string;
    description: string | null;
    statusId: string;
    priority: WorkItemPriority;
    storyPoints: number | null;
    assigneeId: string | null;
    reporterId: string | null;
    reporterInherits: boolean;
    sprintId: string | null;
    parentId: string | null;
    dueDate: Date | null;
    estimateHours: number | null;
    order: number;
    labelIds: readonly string[];
    actorId: string;
  }): Promise<WorkItem> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      number: input.number,
      key: input.key,
      type: input.type,
      title: input.title,
      description: input.description,
      status_id: input.statusId,
      priority: input.priority,
      story_points: toDecimal(input.storyPoints),
      assignee_id: input.assigneeId,
      reporter_id: input.reporterId,
      reporter_inherits: input.reporterInherits,
      sprint_id: input.sprintId,
      parent_id: input.parentId,
      due_date: input.dueDate,
      estimate_hours: toDecimal(input.estimateHours),
      spent_hours: toDecimal(0),
      order: input.order,
      is_archived: false,
      archived_at: null,
      label_ids: [...input.labelIds],
      created_by: input.actorId,
      updated_by: input.actorId,
    });
    return toWorkItem(created.toObject());
  }

  async update(
    id: string,
    patch: Partial<{
      type: AnyWorkItemType;
      title: string;
      description: string | null;
      statusId: string;
      priority: WorkItemPriority;
      storyPoints: number | null;
      assigneeId: string | null;
      reporterId: string | null;
      reporterInherits: boolean;
      sprintId: string | null;
      parentId: string | null;
      dueDate: Date | null;
      estimateHours: number | null;
      spentHours: number;
      order: number;
      isArchived: boolean;
      archivedAt: Date | null;
      labelIds: readonly string[];
    }> & { actorId: string },
  ): Promise<WorkItem | null> {
    const set: Record<string, unknown> = { updated_by: patch.actorId };
    if (patch.type !== undefined) set.type = patch.type;
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.statusId !== undefined) set.status_id = patch.statusId;
    if (patch.priority !== undefined) set.priority = patch.priority;
    if (patch.storyPoints !== undefined)
      set.story_points = toDecimal(patch.storyPoints);
    if (patch.assigneeId !== undefined) set.assignee_id = patch.assigneeId;
    if (patch.reporterId !== undefined) set.reporter_id = patch.reporterId;
    if (patch.reporterInherits !== undefined)
      set.reporter_inherits = patch.reporterInherits;
    if (patch.sprintId !== undefined) set.sprint_id = patch.sprintId;
    if (patch.parentId !== undefined) set.parent_id = patch.parentId;
    if (patch.dueDate !== undefined) set.due_date = patch.dueDate;
    if (patch.estimateHours !== undefined)
      set.estimate_hours = toDecimal(patch.estimateHours);
    if (patch.spentHours !== undefined)
      set.spent_hours = toDecimal(Math.max(0, patch.spentHours));
    if (patch.order !== undefined) set.order = patch.order;
    if (patch.isArchived !== undefined) set.is_archived = patch.isArchived;
    if (patch.archivedAt !== undefined) set.archived_at = patch.archivedAt;
    if (patch.labelIds !== undefined) set.label_ids = [...patch.labelIds];

    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' })
      .lean<WorkItemDocument>()
      .exec();
    return doc ? toWorkItem(doc) : null;
  }

  async adjustSpentHours(id: string, delta: number): Promise<void> {
    const roundedDelta = Math.round(delta * 1000) / 1000;
    if (roundedDelta === 0) return;
    const session = getActiveSession() ?? null;
    await this.model
      .updateOne(
        { _id: id },
        { $inc: { spent_hours: toDecimal(roundedDelta) } },
      )
      .session(session)
      .exec();
    if (roundedDelta < 0) {
      await this.model
        .updateOne(
          { _id: id, spent_hours: { $lt: toDecimal(0) } },
          { $set: { spent_hours: toDecimal(0) } },
        )
        .session(session)
        .exec();
    }
  }

  async setSprintForItem(
    id: string,
    sprintId: string | null,
    actorId: string,
  ): Promise<void> {
    const session = getActiveSession() ?? null;
    await this.model
      .updateOne(
        { _id: id },
        { $set: { sprint_id: sprintId, updated_by: actorId } },
      )
      .session(session)
      .exec();
  }

  async softDelete(id: string, actorId: string, at: Date): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id },
        { $set: { is_deleted: true, deleted_at: at, updated_by: actorId } },
      )
      .exec();
    return res.modifiedCount > 0;
  }

  async listAllForProjects(
    projectIds: readonly string[],
    options?: { includeArchived?: boolean },
  ): Promise<WorkItem[]> {
    if (projectIds.length === 0) return [];
    const filter: Record<string, unknown> = {
      project_id: { $in: [...projectIds] },
    };
    if (!options?.includeArchived) filter.is_archived = false;
    const docs = await this.model
      .find(filter)
      .lean<WorkItemDocument[]>()
      .exec();
    return docs.map(toWorkItem);
  }
}

@Injectable()
export class MongoWorkItemLinkRepository implements WorkItemLinkRepository {
  constructor(
    @InjectModel(WORK_ITEM_LINK_MODEL_NAME)
    private readonly model: Model<WorkItemLinkDocument>,
  ) {}

  async listForWorkItem(workItemId: string): Promise<WorkItemLink[]> {
    const docs = await this.model
      .find({ $or: [{ source_id: workItemId }, { target_id: workItemId }] })
      .sort({ created_at: -1 })
      .lean<WorkItemLinkDocument[]>()
      .exec();
    return docs.map(toLink);
  }

  async listForWorkItemIds(
    workItemIds: readonly string[],
  ): Promise<WorkItemLink[]> {
    if (workItemIds.length === 0) return [];
    const docs = await this.model
      .find({
        $or: [
          { source_id: { $in: [...workItemIds] } },
          { target_id: { $in: [...workItemIds] } },
        ],
      })
      .sort({ created_at: -1 })
      .lean<WorkItemLinkDocument[]>()
      .exec();
    return docs.map(toLink);
  }

  async create(input: {
    id: string;
    sourceId: string;
    targetId: string;
    linkType: WorkItemLinkType;
    actorId: string;
  }): Promise<WorkItemLink> {
    try {
      const created = await this.model.create({
        _id: input.id,
        source_id: input.sourceId,
        target_id: input.targetId,
        link_type: input.linkType,
        created_by: input.actorId,
        created_at: new Date(),
      });
      return toLink(created.toObject());
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ConflictError('That link already exists.');
      }
      throw error;
    }
  }

  async delete(linkId: string, workItemId: string): Promise<boolean> {
    const res = await this.model
      .deleteOne({
        _id: linkId,
        $or: [{ source_id: workItemId }, { target_id: workItemId }],
      })
      .exec();
    return res.deletedCount > 0;
  }
}

@Injectable()
export class MongoTimeLogRepository implements TimeLogRepository {
  constructor(
    @InjectModel(TIME_LOG_MODEL_NAME)
    private readonly model: Model<TimeLogDocument>,
  ) {}

  async findById(id: string): Promise<TimeLog | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .session(getActiveSession() ?? null)
      .lean<TimeLogDocument>()
      .exec();
    return doc ? toTimeLog(doc) : null;
  }

  async listByWorkItem(workItemId: string): Promise<TimeLog[]> {
    const docs = await this.model
      .find({ work_item_id: workItemId })
      .sort({ logged_at: -1 })
      .lean<TimeLogDocument[]>()
      .exec();
    return docs.map(toTimeLog);
  }

  async listByProject(options: {
    projectId: string;
    userId?: string;
    from?: Date;
    to?: Date;
    page: number;
    pageSize: number;
  }): Promise<{ items: TimeLog[]; total: number }> {
    const filter: Record<string, unknown> = { project_id: options.projectId };
    if (options.userId) filter.user_id = options.userId;
    if (options.from || options.to) {
      filter.logged_at = {
        ...(options.from ? { $gte: options.from } : {}),
        ...(options.to ? { $lte: options.to } : {}),
      };
    }
    const skip = (options.page - 1) * options.pageSize;
    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ logged_at: -1 })
        .skip(skip)
        .limit(options.pageSize)
        .lean<TimeLogDocument[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { items: docs.map(toTimeLog), total };
  }

  async listByWorkItemIds(
    workItemIds: readonly string[],
    options?: { from?: Date; to?: Date },
  ): Promise<TimeLog[]> {
    if (workItemIds.length === 0) return [];
    const filter: Record<string, unknown> = {
      work_item_id: { $in: [...workItemIds] },
    };
    if (options?.from || options?.to) {
      filter.logged_at = {
        ...(options.from ? { $gte: options.from } : {}),
        ...(options.to ? { $lte: options.to } : {}),
      };
    }
    const docs = await this.model
      .find(filter)
      .sort({ logged_at: -1 })
      .lean<TimeLogDocument[]>()
      .exec();
    return docs.map(toTimeLog);
  }

  async create(input: {
    id: string;
    workItemId: string;
    projectId: string;
    userId: string;
    hours: number;
    description: string | null;
    loggedAt: Date;
  }): Promise<TimeLog> {
    const session = getActiveSession();
    const payload = {
      _id: input.id,
      work_item_id: input.workItemId,
      project_id: input.projectId,
      user_id: input.userId,
      hours: toDecimal(input.hours),
      description: input.description,
      logged_at: input.loggedAt,
    };
    const [created] = session
      ? await this.model.create([payload], { session })
      : [await this.model.create(payload)];
    return toTimeLog(created.toObject());
  }

  async update(
    id: string,
    patch: { hours?: number; description?: string | null; loggedAt?: Date },
  ): Promise<TimeLog | null> {
    const set: Record<string, unknown> = {};
    if (patch.hours !== undefined) set.hours = toDecimal(patch.hours);
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.loggedAt !== undefined) set.logged_at = patch.loggedAt;
    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' })
      .session(getActiveSession() ?? null)
      .lean<TimeLogDocument>()
      .exec();
    return doc ? toTimeLog(doc) : null;
  }

  async delete(id: string): Promise<boolean> {
    const res = await this.model
      .deleteOne({ _id: id })
      .session(getActiveSession() ?? null)
      .exec();
    return res.deletedCount > 0;
  }
}

@Injectable()
export class MongoStatusTransitionRepository
  implements StatusTransitionRepository
{
  constructor(
    @InjectModel(STATUS_TRANSITION_MODEL_NAME)
    private readonly model: Model<WorkItemStatusTransitionDocument>,
  ) {}

  async record(input: {
    id: string;
    workItemId: string;
    projectId: string;
    fromStatusId: string | null;
    toStatusId: string;
    changedById: string;
    changedAt: Date;
  }): Promise<WorkItemStatusTransition> {
    const created = await this.model.create({
      _id: input.id,
      work_item_id: input.workItemId,
      project_id: input.projectId,
      from_status_id: input.fromStatusId,
      to_status_id: input.toStatusId,
      changed_by_id: input.changedById,
      changed_at: input.changedAt,
    });
    return toTransition(created.toObject());
  }

  async listForWorkItemIds(
    workItemIds: readonly string[],
  ): Promise<WorkItemStatusTransition[]> {
    if (workItemIds.length === 0) return [];
    const docs = await this.model
      .find({ work_item_id: { $in: [...workItemIds] } })
      .sort({ changed_at: 1 })
      .lean<WorkItemStatusTransitionDocument[]>()
      .exec();
    return docs.map(toTransition);
  }
}

@Injectable()
export class MongoReopenRepository implements ReopenRepository {
  constructor(
    @InjectModel(REOPEN_MODEL_NAME)
    private readonly model: Model<WorkItemReopenDocument>,
  ) {}

  async record(input: {
    id: string;
    workItemId: string;
    projectId: string;
    fromStatusId: string;
    toStatusId: string;
    fromStatusName: string;
    toStatusName: string;
    reopenedByUserId: string;
    reopenedAt: Date;
  }): Promise<WorkItemReopen> {
    const created = await this.model.create({
      _id: input.id,
      work_item_id: input.workItemId,
      project_id: input.projectId,
      from_status_id: input.fromStatusId,
      to_status_id: input.toStatusId,
      from_status_name: input.fromStatusName,
      to_status_name: input.toStatusName,
      reopened_by_user_id: input.reopenedByUserId,
      reopened_at: input.reopenedAt,
    });
    return toReopen(created.toObject());
  }

  async listByWorkItem(workItemId: string): Promise<WorkItemReopen[]> {
    const docs = await this.model
      .find({ work_item_id: workItemId })
      .sort({ reopened_at: -1 })
      .lean<WorkItemReopenDocument[]>()
      .exec();
    return docs.map(toReopen);
  }

  async countByWorkItemIds(
    workItemIds: readonly string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (workItemIds.length === 0) return map;
    const rows = await this.model
      .aggregate<{ _id: string; count: number }>([
        { $match: { work_item_id: { $in: [...workItemIds] } } },
        { $group: { _id: '$work_item_id', count: { $sum: 1 } } },
      ])
      .exec();
    for (const r of rows) map.set(r._id, r.count);
    return map;
  }

  async listByProject(
    projectId: string,
    from?: Date,
    to?: Date,
  ): Promise<WorkItemReopen[]> {
    const filter: Record<string, unknown> = { project_id: projectId };
    if (from || to) {
      filter.reopened_at = {
        ...(from ? { $gte: from } : {}),
        ...(to ? { $lte: to } : {}),
      };
    }
    const docs = await this.model
      .find(filter)
      .sort({ reopened_at: -1 })
      .lean<WorkItemReopenDocument[]>()
      .exec();
    return docs.map(toReopen);
  }
}

@Injectable()
export class MongoWorkItemTemplateRepository
  implements WorkItemTemplateRepository
{
  constructor(
    @InjectModel(WORK_ITEM_TEMPLATE_MODEL_NAME)
    private readonly model: Model<WorkItemTemplateDocument>,
  ) {}

  async listByProject(projectId: string): Promise<WorkItemTemplate[]> {
    const docs = await this.model
      .find({ project_id: projectId })
      .lean<WorkItemTemplateDocument[]>()
      .exec();
    return docs.map(toTemplate);
  }

  async upsert(input: {
    id: string;
    projectId: string;
    type: AnyWorkItemType;
    body: string;
    actorId: string;
    updatedAt: Date;
  }): Promise<WorkItemTemplate> {
    const existing = await this.model
      .findOneAndUpdate(
        { project_id: input.projectId, type: input.type },
        {
          $set: {
            body: input.body,
            updated_by: input.actorId,
            updated_at: input.updatedAt,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<WorkItemTemplateDocument>()
      .exec();
    if (existing) return toTemplate(existing);
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      type: input.type,
      body: input.body,
      updated_by: input.actorId,
      updated_at: input.updatedAt,
    });
    return toTemplate(created.toObject());
  }

  async delete(projectId: string, type: AnyWorkItemType): Promise<boolean> {
    const res = await this.model
      .deleteOne({ project_id: projectId, type })
      .exec();
    return res.deletedCount > 0;
  }
}
