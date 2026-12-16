import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type {
  ProjectGroupStatus,
  ProjectRole,
  ProjectSettings,
  ProjectStatus,
  ProjectType,
} from '@ktask/contracts';
import type { Model } from 'mongoose';
import { ConflictError } from '../../../../core/errors/app-error';
import type {
  LabelRepository,
  ProjectGroupRepository,
  ProjectMemberRepository,
  ProjectRepository,
  WorkflowRepository,
} from '../../application/ports/projects.repositories';
import type {
  Label,
  Project,
  ProjectGroup,
  ProjectMember,
  Workflow,
  WorkflowStatus,
} from '../../domain/project.entity';
import {
  LABEL_MODEL_NAME,
  type LabelDocument,
  PROJECT_GROUP_MODEL_NAME,
  PROJECT_MEMBER_MODEL_NAME,
  PROJECT_MODEL_NAME,
  type ProjectDocument,
  type ProjectGroupDocument,
  type ProjectMemberDocument,
  WORKFLOW_MODEL_NAME,
  type WorkflowDocument,
  type WorkflowStatusSubdoc,
} from './projects.schemas';

const toProject = (doc: ProjectDocument): Project => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  key: doc.key,
  name: doc.name,
  description: doc.description ?? null,
  iconUrl: doc.icon_url ?? null,
  color: doc.color,
  type: doc.type,
  status: doc.status,
  ownerId: doc.owner_id,
  projectGroupId: doc.project_group_id ?? null,
  startDate: doc.start_date ?? null,
  endDate: doc.end_date ?? null,
  settings: doc.settings,
  definitionOfDone: doc.definition_of_done ?? null,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toGroup = (doc: ProjectGroupDocument): ProjectGroup => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  code: doc.code,
  name: doc.name,
  description: doc.description ?? null,
  color: doc.color,
  status: doc.status,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toMember = (doc: ProjectMemberDocument): ProjectMember => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  userId: doc.user_id,
  role: doc.role,
  joinedAt: doc.joined_at,
});

const toWorkflow = (doc: WorkflowDocument): Workflow => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  name: doc.name,
  isDefault: doc.is_default,
  statuses: doc.statuses.map((s) => ({
    id: s._id,
    name: s.name,
    color: s.color,
    order: s.order,
    category: s.category,
    wipLimit: s.wip_limit ?? null,
  })),
});

const toStatusSubdoc = (s: WorkflowStatus): WorkflowStatusSubdoc => ({
  _id: s.id,
  name: s.name,
  color: s.color,
  order: s.order,
  category: s.category,
  wip_limit: s.wipLimit,
});

const toLabel = (doc: LabelDocument): Label => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  name: doc.name,
  color: doc.color,
});

@Injectable()
export class MongoProjectRepository implements ProjectRepository {
  constructor(
    @InjectModel(PROJECT_MODEL_NAME)
    private readonly model: Model<ProjectDocument>,
  ) {}

  async findById(id: string): Promise<Project | null> {
    const doc = await this.model.findOne({ _id: id }).lean<ProjectDocument>().exec();
    return doc ? toProject(doc) : null;
  }

  async findByIds(ids: readonly string[]): Promise<Project[]> {
    if (ids.length === 0) return [];
    const docs = await this.model
      .find({ _id: { $in: [...ids] } })
      .lean<ProjectDocument[]>()
      .exec();
    return docs.map(toProject);
  }

  async existsById(id: string): Promise<boolean> {
    return (await this.model.countDocuments({ _id: id }).exec()) > 0;
  }

  async existsByKeyIncludingDeleted(key: string): Promise<boolean> {
    const found = await this.model
      .findOne({ key: key.toUpperCase() })
      .setOptions({ withDeleted: true })
      .select({ _id: 1 })
      .lean()
      .exec();
    return found !== null;
  }

  async list(options: {
    allowedIds?: readonly string[] | null;
    includeArchived: boolean;
    status?: ProjectStatus | null;
    page: number;
    pageSize: number;
  }): Promise<{ items: Project[]; total: number }> {
    const filter: Record<string, unknown> = {};
    if (options.allowedIds !== null && options.allowedIds !== undefined) {
      if (options.allowedIds.length === 0) return { items: [], total: 0 };
      filter._id = { $in: [...options.allowedIds] };
    }
    if (options.status) {
      filter.status = options.status;
    } else if (!options.includeArchived) {
      filter.status = { $ne: 'Archived' };
    }

    const skip = (options.page - 1) * options.pageSize;
    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(options.pageSize)
        .lean<ProjectDocument[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { items: docs.map(toProject), total };
  }

  async listAllActiveIds(): Promise<string[]> {
    const docs = await this.model
      .find({})
      .select({ _id: 1 })
      .lean<Array<{ _id: string }>>()
      .exec();
    return docs.map((d) => d._id);
  }

  async listByGroupId(groupId: string): Promise<Project[]> {
    const docs = await this.model
      .find({ project_group_id: groupId })
      .lean<ProjectDocument[]>()
      .exec();
    return docs.map(toProject);
  }

  async countByGroupIds(
    groupIds: readonly string[],
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (groupIds.length === 0) return counts;
    const rows = await this.model
      .aggregate<{ _id: string; count: number }>([
        { $match: { project_group_id: { $in: [...groupIds] } } },
        { $group: { _id: '$project_group_id', count: { $sum: 1 } } },
      ])
      .exec();
    for (const row of rows) counts.set(row._id, row.count);
    return counts;
  }

  async create(input: {
    id: string;
    key: string;
    name: string;
    description: string | null;
    color: string;
    type: ProjectType;
    ownerId: string;
    projectGroupId: string | null;
    startDate: Date | null;
    endDate: Date | null;
    settings: ProjectSettings;
    definitionOfDone: string | null;
    actorId: string;
  }): Promise<Project> {
    try {
      const created = await this.model.create({
        _id: input.id,
        key: input.key,
        name: input.name,
        description: input.description,
        icon_url: null,
        color: input.color,
        type: input.type,
        status: 'Active',
        owner_id: input.ownerId,
        project_group_id: input.projectGroupId,
        start_date: input.startDate,
        end_date: input.endDate,
        settings: input.settings,
        definition_of_done: input.definitionOfDone,
        created_by: input.actorId,
        updated_by: input.actorId,
      });
      return toProject(created.toObject());
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ConflictError(
          `The key '${input.key}' is already taken (it may belong to a deleted project; keys are permanently reserved in this workspace).`,
        );
      }
      throw error;
    }
  }

  async update(
    id: string,
    patch: {
      name?: string;
      description?: string | null;
      color?: string;
      iconUrl?: string | null;
      type?: ProjectType;
      status?: ProjectStatus;
      projectGroupId?: string | null;
      startDate?: Date | null;
      endDate?: Date | null;
      settings?: ProjectSettings;
      definitionOfDone?: string | null;
      actorId: string;
    },
  ): Promise<Project | null> {
    const update: Record<string, unknown> = { updated_by: patch.actorId };
    if (patch.name !== undefined) update.name = patch.name;
    if (patch.description !== undefined) update.description = patch.description;
    if (patch.color !== undefined) update.color = patch.color;
    if (patch.iconUrl !== undefined) update.icon_url = patch.iconUrl;
    if (patch.type !== undefined) update.type = patch.type;
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.projectGroupId !== undefined)
      update.project_group_id = patch.projectGroupId;
    if (patch.startDate !== undefined) update.start_date = patch.startDate;
    if (patch.endDate !== undefined) update.end_date = patch.endDate;
    if (patch.settings !== undefined) update.settings = patch.settings;
    if (patch.definitionOfDone !== undefined)
      update.definition_of_done = patch.definitionOfDone;

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id },
        { $set: update },
        { returnDocument: 'after' },
      )
      .lean<ProjectDocument>()
      .exec();
    return doc ? toProject(doc) : null;
  }

  async detachGroup(groupId: string): Promise<void> {
    await this.model
      .updateMany(
        { project_group_id: groupId },
        { $set: { project_group_id: null } },
      )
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
}

@Injectable()
export class MongoProjectMemberRepository implements ProjectMemberRepository {
  constructor(
    @InjectModel(PROJECT_MEMBER_MODEL_NAME)
    private readonly model: Model<ProjectMemberDocument>,
  ) {}

  async findByProjectAndUser(
    projectId: string,
    userId: string,
  ): Promise<ProjectMember | null> {
    const doc = await this.model
      .findOne({ project_id: projectId, user_id: userId })
      .lean<ProjectMemberDocument>()
      .exec();
    return doc ? toMember(doc) : null;
  }

  async listByProjectId(projectId: string): Promise<ProjectMember[]> {
    const docs = await this.model
      .find({ project_id: projectId })
      .lean<ProjectMemberDocument[]>()
      .exec();
    return docs.map(toMember);
  }

  async listByUserId(userId: string): Promise<ProjectMember[]> {
    const docs = await this.model
      .find({ user_id: userId })
      .lean<ProjectMemberDocument[]>()
      .exec();
    return docs.map(toMember);
  }

  async create(input: {
    id: string;
    projectId: string;
    userId: string;
    role: ProjectRole;
    joinedAt: Date;
  }): Promise<ProjectMember> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      user_id: input.userId,
      role: input.role,
      joined_at: input.joinedAt,
    });
    return toMember(created.toObject());
  }

  async updateRole(
    projectId: string,
    userId: string,
    role: ProjectRole,
  ): Promise<ProjectMember | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { project_id: projectId, user_id: userId },
        { $set: { role } },
        { returnDocument: 'after' },
      )
      .lean<ProjectMemberDocument>()
      .exec();
    return doc ? toMember(doc) : null;
  }

  async delete(projectId: string, userId: string): Promise<boolean> {
    const res = await this.model
      .deleteOne({ project_id: projectId, user_id: userId })
      .exec();
    return res.deletedCount > 0;
  }

  async deleteAllForUserInWorkspace(userId: string): Promise<void> {
    await this.model.deleteMany({ user_id: userId }).exec();
  }
}

@Injectable()
export class MongoWorkflowRepository implements WorkflowRepository {
  constructor(
    @InjectModel(WORKFLOW_MODEL_NAME)
    private readonly model: Model<WorkflowDocument>,
  ) {}

  async listByProjectId(projectId: string): Promise<Workflow[]> {
    const docs = await this.model
      .find({ project_id: projectId })
      .lean<WorkflowDocument[]>()
      .exec();
    return docs.map(toWorkflow);
  }

  async findDefaultByProjectId(projectId: string): Promise<Workflow | null> {
    const doc = await this.model
      .findOne({ project_id: projectId, is_default: true })
      .lean<WorkflowDocument>()
      .exec();
    return doc ? toWorkflow(doc) : null;
  }

  async findById(workflowId: string): Promise<Workflow | null> {
    const doc = await this.model
      .findOne({ _id: workflowId })
      .lean<WorkflowDocument>()
      .exec();
    return doc ? toWorkflow(doc) : null;
  }

  async findByStatusId(statusId: string): Promise<Workflow | null> {
    const doc = await this.model
      .findOne({ 'statuses._id': statusId })
      .lean<WorkflowDocument>()
      .exec();
    return doc ? toWorkflow(doc) : null;
  }

  async listByProjectIds(projectIds: readonly string[]): Promise<Workflow[]> {
    if (projectIds.length === 0) return [];
    const docs = await this.model
      .find({ project_id: { $in: [...projectIds] }, is_default: true })
      .lean<WorkflowDocument[]>()
      .exec();
    return docs.map(toWorkflow);
  }

  async create(input: {
    id: string;
    projectId: string;
    name: string;
    isDefault: boolean;
    statuses: readonly WorkflowStatus[];
  }): Promise<Workflow> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      name: input.name,
      is_default: input.isDefault,
      statuses: input.statuses.map(toStatusSubdoc),
    });
    return toWorkflow(created.toObject());
  }

  async updateStatuses(
    workflowId: string,
    statuses: readonly WorkflowStatus[],
  ): Promise<Workflow | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: workflowId },
        { $set: { statuses: statuses.map(toStatusSubdoc) } },
        { returnDocument: 'after' },
      )
      .lean<WorkflowDocument>()
      .exec();
    return doc ? toWorkflow(doc) : null;
  }
}

@Injectable()
export class MongoLabelRepository implements LabelRepository {
  constructor(
    @InjectModel(LABEL_MODEL_NAME)
    private readonly model: Model<LabelDocument>,
  ) {}

  async listByProjectId(projectId: string): Promise<Label[]> {
    const docs = await this.model
      .find({ project_id: projectId })
      .sort({ name: 1 })
      .lean<LabelDocument[]>()
      .exec();
    return docs.map(toLabel);
  }

  async findById(projectId: string, labelId: string): Promise<Label | null> {
    const doc = await this.model
      .findOne({ _id: labelId, project_id: projectId })
      .lean<LabelDocument>()
      .exec();
    return doc ? toLabel(doc) : null;
  }

  async create(input: {
    id: string;
    projectId: string;
    name: string;
    color: string;
  }): Promise<Label> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      name: input.name,
      color: input.color,
    });
    return toLabel(created.toObject());
  }

  async update(
    projectId: string,
    labelId: string,
    patch: { name?: string; color?: string },
  ): Promise<Label | null> {
    const update: Record<string, unknown> = {};
    if (patch.name !== undefined) update.name = patch.name;
    if (patch.color !== undefined) update.color = patch.color;
    const doc = await this.model
      .findOneAndUpdate(
        { _id: labelId, project_id: projectId },
        { $set: update },
        { returnDocument: 'after' },
      )
      .lean<LabelDocument>()
      .exec();
    return doc ? toLabel(doc) : null;
  }

  async delete(projectId: string, labelId: string): Promise<boolean> {
    const res = await this.model
      .deleteOne({ _id: labelId, project_id: projectId })
      .exec();
    return res.deletedCount > 0;
  }
}

@Injectable()
export class MongoProjectGroupRepository implements ProjectGroupRepository {
  constructor(
    @InjectModel(PROJECT_GROUP_MODEL_NAME)
    private readonly model: Model<ProjectGroupDocument>,
  ) {}

  async list(includeArchived: boolean): Promise<ProjectGroup[]> {
    const filter: Record<string, unknown> = includeArchived
      ? {}
      : { status: { $ne: 'Archived' } };
    const docs = await this.model
      .find(filter)
      .sort({ name: 1 })
      .lean<ProjectGroupDocument[]>()
      .exec();
    return docs.map(toGroup);
  }

  async findById(id: string): Promise<ProjectGroup | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<ProjectGroupDocument>()
      .exec();
    return doc ? toGroup(doc) : null;
  }

  async create(input: {
    id: string;
    code: string;
    name: string;
    description: string | null;
    color: string;
    actorId: string;
  }): Promise<ProjectGroup> {
    try {
      const created = await this.model.create({
        _id: input.id,
        code: input.code,
        name: input.name,
        description: input.description,
        color: input.color,
        status: 'Active',
        created_by: input.actorId,
        updated_by: input.actorId,
      });
      return toGroup(created.toObject());
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ConflictError(
          `Project group code '${input.code}' already exists.`,
        );
      }
      throw error;
    }
  }

  async update(
    id: string,
    patch: {
      code?: string;
      name?: string;
      description?: string | null;
      color?: string;
      status?: ProjectGroupStatus;
      actorId: string;
    },
  ): Promise<ProjectGroup | null> {
    const update: Record<string, unknown> = { updated_by: patch.actorId };
    if (patch.code !== undefined) update.code = patch.code;
    if (patch.name !== undefined) update.name = patch.name;
    if (patch.description !== undefined) update.description = patch.description;
    if (patch.color !== undefined) update.color = patch.color;
    if (patch.status !== undefined) update.status = patch.status;
    try {
      const doc = await this.model
        .findOneAndUpdate(
          { _id: id },
          { $set: update },
          { returnDocument: 'after' },
        )
        .lean<ProjectGroupDocument>()
        .exec();
      return doc ? toGroup(doc) : null;
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ConflictError(
          `Project group code '${patch.code}' already exists.`,
        );
      }
      throw error;
    }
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
}
