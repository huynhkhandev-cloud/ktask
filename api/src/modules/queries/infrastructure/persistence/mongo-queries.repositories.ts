import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  QueryChartType,
  QueryDefinition,
  QueryScope,
} from '@ktask/contracts';
import type {
  DashboardWidgetRepository,
  ReportRepository,
  SavedQueryRepository,
} from '../../application/ports/queries.repositories';
import type {
  DashboardWidget,
  Report,
  ReportPanel,
  SavedQuery,
} from '../../domain/queries.entity';
import {
  DASHBOARD_WIDGET_MODEL_NAME,
  type DashboardWidgetDocument,
  REPORT_MODEL_NAME,
  type ReportDocument,
  SAVED_QUERY_MODEL_NAME,
  type SavedQueryDocument,
} from './queries.schemas';

const toSavedQuery = (doc: SavedQueryDocument): SavedQuery => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  name: doc.name,
  description: doc.description,
  scope: doc.scope,
  ownerId: doc.owner_id,
  definition: doc.definition,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toWidget = (doc: DashboardWidgetDocument): DashboardWidget => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  savedQueryId: doc.saved_query_id,
  projectId: doc.project_id,
  title: doc.title,
  scope: doc.scope,
  ownerId: doc.owner_id,
  chartType: doc.chart_type,
  order: doc.order,
  createdAt: doc.created_at,
});

const toReport = (doc: ReportDocument): Report => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  name: doc.name,
  description: doc.description,
  ownerId: doc.owner_id,
  panels: doc.panels.map((p) => ({
    id: p.id,
    savedQueryId: p.saved_query_id,
    title: p.title,
    chartType: p.chart_type,
    width: p.width,
  })),
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

@Injectable()
export class MongoSavedQueryRepository implements SavedQueryRepository {
  constructor(
    @InjectModel(SAVED_QUERY_MODEL_NAME)
    private readonly model: Model<SavedQueryDocument>,
  ) {}

  async listAccessible(
    actorId: string,
    projectId?: string | null,
  ): Promise<SavedQuery[]> {
    const filter: Record<string, unknown> = {
      $or: [{ scope: 'Project' }, { owner_id: actorId }],
    };
    if (projectId !== undefined && projectId !== null) {
      filter.project_id = projectId;
    }
    const docs = await this.model
      .find(filter)
      .sort({ updated_at: -1 })
      .lean<SavedQueryDocument[]>()
      .exec();
    return docs.map(toSavedQuery);
  }

  async findById(id: string): Promise<SavedQuery | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<SavedQueryDocument>()
      .exec();
    return doc ? toSavedQuery(doc) : null;
  }

  async create(input: {
    id: string;
    projectId: string | null;
    name: string;
    description: string | null;
    scope: QueryScope;
    ownerId: string;
    definition: QueryDefinition;
  }): Promise<SavedQuery> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      name: input.name,
      description: input.description,
      scope: input.scope,
      owner_id: input.ownerId,
      definition: input.definition,
    });
    return toSavedQuery(created.toObject());
  }

  async update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      scope: QueryScope;
      definition: QueryDefinition;
    }>,
  ): Promise<SavedQuery | null> {
    const set: Record<string, unknown> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.scope !== undefined) set.scope = patch.scope;
    if (patch.definition !== undefined) set.definition = patch.definition;

    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' })
      .lean<SavedQueryDocument>()
      .exec();
    return doc ? toSavedQuery(doc) : null;
  }

  async softDelete(id: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id },
        { $set: { is_deleted: true, deleted_at: new Date() } },
      )
      .exec();
    return res.modifiedCount > 0;
  }
}

@Injectable()
export class MongoDashboardWidgetRepository
  implements DashboardWidgetRepository
{
  constructor(
    @InjectModel(DASHBOARD_WIDGET_MODEL_NAME)
    private readonly model: Model<DashboardWidgetDocument>,
  ) {}

  async listForUser(
    actorId: string,
    projectId?: string | null,
  ): Promise<DashboardWidget[]> {
    const filter: Record<string, unknown> = {
      $or: [{ scope: 'Project' }, { owner_id: actorId }],
    };
    if (projectId) filter.project_id = projectId;
    const docs = await this.model
      .find(filter)
      .sort({ order: 1, created_at: 1 })
      .lean<DashboardWidgetDocument[]>()
      .exec();
    return docs.map(toWidget);
  }

  async findById(id: string): Promise<DashboardWidget | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<DashboardWidgetDocument>()
      .exec();
    return doc ? toWidget(doc) : null;
  }

  async create(input: {
    id: string;
    savedQueryId: string;
    projectId: string | null;
    title: string;
    scope: QueryScope;
    ownerId: string;
    chartType: QueryChartType;
    order: number;
  }): Promise<DashboardWidget> {
    const created = await this.model.create({
      _id: input.id,
      saved_query_id: input.savedQueryId,
      project_id: input.projectId,
      title: input.title,
      scope: input.scope,
      owner_id: input.ownerId,
      chart_type: input.chartType,
      order: input.order,
      created_at: new Date(),
    });
    return toWidget(created.toObject());
  }

  async delete(id: string): Promise<boolean> {
    const res = await this.model.deleteOne({ _id: id }).exec();
    return (res.deletedCount ?? 0) > 0;
  }
}

@Injectable()
export class MongoReportRepository implements ReportRepository {
  constructor(
    @InjectModel(REPORT_MODEL_NAME)
    private readonly model: Model<ReportDocument>,
  ) {}

  async list(projectId?: string | null): Promise<Report[]> {
    const filter: Record<string, unknown> = {};
    if (projectId) filter.project_id = projectId;
    const docs = await this.model
      .find(filter)
      .sort({ updated_at: -1 })
      .lean<ReportDocument[]>()
      .exec();
    return docs.map(toReport);
  }

  async findById(id: string): Promise<Report | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<ReportDocument>()
      .exec();
    return doc ? toReport(doc) : null;
  }

  async create(input: {
    id: string;
    projectId: string | null;
    name: string;
    description: string | null;
    ownerId: string;
    panels: readonly ReportPanel[];
  }): Promise<Report> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      name: input.name,
      description: input.description,
      owner_id: input.ownerId,
      panels: input.panels.map((p) => ({
        id: p.id,
        saved_query_id: p.savedQueryId,
        title: p.title,
        chart_type: p.chartType,
        width: p.width,
      })),
    });
    return toReport(created.toObject());
  }

  async update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      panels: readonly ReportPanel[];
    }>,
  ): Promise<Report | null> {
    const set: Record<string, unknown> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.panels !== undefined) {
      set.panels = patch.panels.map((p) => ({
        id: p.id,
        saved_query_id: p.savedQueryId,
        title: p.title,
        chart_type: p.chartType,
        width: p.width,
      }));
    }
    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' })
      .lean<ReportDocument>()
      .exec();
    return doc ? toReport(doc) : null;
  }

  async softDelete(id: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id },
        { $set: { is_deleted: true, deleted_at: new Date() } },
      )
      .exec();
    return res.modifiedCount > 0;
  }
}
