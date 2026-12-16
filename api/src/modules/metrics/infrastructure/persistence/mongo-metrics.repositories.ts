import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  MetricDirection,
  MetricScope,
  MetricSpec,
} from '@ktask/contracts';
import type {
  KpiRepository,
  MetricDefRepository,
  ObjectiveRepository,
} from '../../application/ports/metrics.repositories';
import type {
  KeyResultRecord,
  KpiRecord,
  MetricDefinition,
  ObjectiveRecord,
} from '../../domain/metrics.entity';
import {
  KPI_MODEL_NAME,
  type KpiDocument,
  METRIC_DEF_MODEL_NAME,
  type MetricDefDocument,
  OBJECTIVE_MODEL_NAME,
  type ObjectiveDocument,
} from './metrics.schemas';

const toDef = (doc: MetricDefDocument): MetricDefinition => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  key: doc.key,
  name: doc.name,
  description: doc.description,
  direction: doc.direction,
  scope: doc.scope,
  scopeId: doc.scope_id,
  isBuiltIn: doc.is_built_in,
  isPublicApiEnabled: doc.is_public_api_enabled,
  spec: doc.spec,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toKpi = (doc: KpiDocument): KpiRecord => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  name: doc.name,
  description: doc.description,
  metricDefinitionId: doc.metric_definition_id,
  scope: doc.scope,
  scopeId: doc.scope_id,
  targetValue: doc.target_value,
  warningValue: doc.warning_value,
  direction: doc.direction,
  reviewPeriod: doc.review_period,
  createdBy: doc.created_by,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toObjective = (doc: ObjectiveDocument): ObjectiveRecord => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  title: doc.title,
  description: doc.description,
  scope: doc.scope,
  scopeId: doc.scope_id,
  startDate: doc.start_date,
  endDate: doc.end_date,
  keyResults: doc.key_results.map((kr) => ({
    id: kr.id,
    title: kr.title,
    metricDefinitionId: kr.metric_definition_id,
    startValue: kr.start_value,
    targetValue: kr.target_value,
    weight: kr.weight,
  })),
  createdBy: doc.created_by,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

@Injectable()
export class MongoMetricDefRepository implements MetricDefRepository {
  constructor(
    @InjectModel(METRIC_DEF_MODEL_NAME)
    private readonly model: Model<MetricDefDocument>,
  ) {}

  async listCustom(): Promise<MetricDefinition[]> {
    const docs = await this.model
      .find({})
      .sort({ created_at: -1 })
      .lean<MetricDefDocument[]>()
      .exec();
    return docs.map(toDef);
  }

  async findCustomById(id: string): Promise<MetricDefinition | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<MetricDefDocument>()
      .exec();
    return doc ? toDef(doc) : null;
  }

  async create(input: {
    id: string;
    key: string;
    name: string;
    description: string | null;
    direction: MetricDirection;
    scope: MetricScope | null;
    scopeId: string | null;
    isPublicApiEnabled: boolean;
    spec: MetricSpec;
  }): Promise<MetricDefinition> {
    const created = await this.model.create({
      _id: input.id,
      key: input.key,
      name: input.name,
      description: input.description,
      direction: input.direction,
      scope: input.scope,
      scope_id: input.scopeId,
      is_built_in: false,
      is_public_api_enabled: input.isPublicApiEnabled,
      spec: input.spec,
    });
    return toDef(created.toObject());
  }

  async update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      direction: MetricDirection;
      isPublicApiEnabled: boolean;
      spec: MetricSpec;
    }>,
  ): Promise<MetricDefinition | null> {
    const set: Record<string, unknown> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.direction !== undefined) set.direction = patch.direction;
    if (patch.isPublicApiEnabled !== undefined)
      set.is_public_api_enabled = patch.isPublicApiEnabled;
    if (patch.spec !== undefined) set.spec = patch.spec;

    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' })
      .lean<MetricDefDocument>()
      .exec();
    return doc ? toDef(doc) : null;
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
export class MongoKpiRepository implements KpiRepository {
  constructor(
    @InjectModel(KPI_MODEL_NAME) private readonly model: Model<KpiDocument>,
  ) {}

  async list(
    scope?: MetricScope,
    scopeId?: string | null,
  ): Promise<KpiRecord[]> {
    const filter: Record<string, unknown> = {};
    if (scope) filter.scope = scope;
    if (scopeId) filter.scope_id = scopeId;
    const docs = await this.model
      .find(filter)
      .sort({ created_at: -1 })
      .lean<KpiDocument[]>()
      .exec();
    return docs.map(toKpi);
  }

  async findById(id: string): Promise<KpiRecord | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<KpiDocument>()
      .exec();
    return doc ? toKpi(doc) : null;
  }

  async existsUsingMetric(metricDefinitionId: string): Promise<boolean> {
    const found = await this.model
      .exists({ metric_definition_id: metricDefinitionId })
      .exec();
    return found !== null;
  }

  async create(input: {
    id: string;
    name: string;
    description: string | null;
    metricDefinitionId: string;
    scope: MetricScope;
    scopeId: string | null;
    targetValue: number;
    warningValue: number;
    direction: MetricDirection;
    reviewPeriod: 'week' | 'month' | 'quarter';
    actorId: string;
  }): Promise<KpiRecord> {
    const created = await this.model.create({
      _id: input.id,
      name: input.name,
      description: input.description,
      metric_definition_id: input.metricDefinitionId,
      scope: input.scope,
      scope_id: input.scopeId,
      target_value: input.targetValue,
      warning_value: input.warningValue,
      direction: input.direction,
      review_period: input.reviewPeriod,
      created_by: input.actorId,
    });
    return toKpi(created.toObject());
  }

  async update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      targetValue: number;
      warningValue: number;
      direction: MetricDirection;
      reviewPeriod: 'week' | 'month' | 'quarter';
    }>,
  ): Promise<KpiRecord | null> {
    const set: Record<string, unknown> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.targetValue !== undefined) set.target_value = patch.targetValue;
    if (patch.warningValue !== undefined) set.warning_value = patch.warningValue;
    if (patch.direction !== undefined) set.direction = patch.direction;
    if (patch.reviewPeriod !== undefined) set.review_period = patch.reviewPeriod;

    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' })
      .lean<KpiDocument>()
      .exec();
    return doc ? toKpi(doc) : null;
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
export class MongoObjectiveRepository implements ObjectiveRepository {
  constructor(
    @InjectModel(OBJECTIVE_MODEL_NAME)
    private readonly model: Model<ObjectiveDocument>,
  ) {}

  async list(
    scope?: MetricScope,
    scopeId?: string | null,
  ): Promise<ObjectiveRecord[]> {
    const filter: Record<string, unknown> = {};
    if (scope) filter.scope = scope;
    if (scopeId) filter.scope_id = scopeId;
    const docs = await this.model
      .find(filter)
      .sort({ end_date: -1 })
      .lean<ObjectiveDocument[]>()
      .exec();
    return docs.map(toObjective);
  }

  async findById(id: string): Promise<ObjectiveRecord | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<ObjectiveDocument>()
      .exec();
    return doc ? toObjective(doc) : null;
  }

  async findByKeyResultId(keyResultId: string): Promise<ObjectiveRecord | null> {
    const doc = await this.model
      .findOne({ 'key_results.id': keyResultId })
      .lean<ObjectiveDocument>()
      .exec();
    return doc ? toObjective(doc) : null;
  }

  async existsUsingMetric(metricDefinitionId: string): Promise<boolean> {
    const found = await this.model
      .exists({ 'key_results.metric_definition_id': metricDefinitionId })
      .exec();
    return found !== null;
  }

  async create(input: {
    id: string;
    title: string;
    description: string | null;
    scope: MetricScope;
    scopeId: string | null;
    startDate: Date;
    endDate: Date;
    actorId: string;
  }): Promise<ObjectiveRecord> {
    const created = await this.model.create({
      _id: input.id,
      title: input.title,
      description: input.description,
      scope: input.scope,
      scope_id: input.scopeId,
      start_date: input.startDate,
      end_date: input.endDate,
      key_results: [],
      created_by: input.actorId,
    });
    return toObjective(created.toObject());
  }

  async update(
    id: string,
    patch: Partial<{
      title: string;
      description: string | null;
      startDate: Date;
      endDate: Date;
    }>,
  ): Promise<ObjectiveRecord | null> {
    const set: Record<string, unknown> = {};
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.startDate !== undefined) set.start_date = patch.startDate;
    if (patch.endDate !== undefined) set.end_date = patch.endDate;

    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' })
      .lean<ObjectiveDocument>()
      .exec();
    return doc ? toObjective(doc) : null;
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

  async addKeyResult(
    objectiveId: string,
    kr: KeyResultRecord,
  ): Promise<ObjectiveRecord | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: objectiveId },
        {
          $push: {
            key_results: {
              id: kr.id,
              title: kr.title,
              metric_definition_id: kr.metricDefinitionId,
              start_value: kr.startValue,
              target_value: kr.targetValue,
              weight: kr.weight,
            },
          },
        },
        { returnDocument: 'after' },
      )
      .lean<ObjectiveDocument>()
      .exec();
    return doc ? toObjective(doc) : null;
  }

  async updateKeyResult(
    keyResultId: string,
    patch: Partial<{
      title: string;
      metricDefinitionId: string;
      startValue: number;
      targetValue: number;
      weight: number;
    }>,
  ): Promise<ObjectiveRecord | null> {
    const set: Record<string, unknown> = {};
    if (patch.title !== undefined) set['key_results.$.title'] = patch.title;
    if (patch.metricDefinitionId !== undefined)
      set['key_results.$.metric_definition_id'] = patch.metricDefinitionId;
    if (patch.startValue !== undefined)
      set['key_results.$.start_value'] = patch.startValue;
    if (patch.targetValue !== undefined)
      set['key_results.$.target_value'] = patch.targetValue;
    if (patch.weight !== undefined) set['key_results.$.weight'] = patch.weight;

    const doc = await this.model
      .findOneAndUpdate(
        { 'key_results.id': keyResultId },
        { $set: set },
        { returnDocument: 'after' },
      )
      .lean<ObjectiveDocument>()
      .exec();
    return doc ? toObjective(doc) : null;
  }

  async removeKeyResult(keyResultId: string): Promise<ObjectiveRecord | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { 'key_results.id': keyResultId },
        { $pull: { key_results: { id: keyResultId } } },
        { returnDocument: 'after' },
      )
      .lean<ObjectiveDocument>()
      .exec();
    return doc ? toObjective(doc) : null;
  }
}
