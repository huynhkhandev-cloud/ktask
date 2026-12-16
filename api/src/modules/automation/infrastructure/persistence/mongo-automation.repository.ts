import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  AutomationAction,
  AutomationCondition,
  AutomationTrigger,
} from '@ktask/contracts';
import { getWorkspaceId } from '../../../../core/context/request-context';
import type {
  AutomationRepository,
  AutomationRuleEntity,
} from '../../application/ports/automation.repository';
import {
  AUTOMATION_RULE_MODEL_NAME,
  type AutomationRuleDocument,
} from './automation.schema';

function toEntity(doc: AutomationRuleDocument): AutomationRuleEntity {
  return {
    id: doc._id,
    workspaceId: doc.workspace_id,
    projectId: doc.project_id,
    name: doc.name,
    trigger: doc.trigger,
    conditions: Array.isArray(doc.conditions) ? doc.conditions : [],
    action: doc.action,
    actionConfig:
      doc.action_config && typeof doc.action_config === 'object'
        ? doc.action_config
        : {},
    isEnabled: doc.is_enabled,
    runCount: doc.run_count ?? 0,
    lastRunAt: doc.last_run_at ?? null,
    createdAt: doc.created_at,
    updatedAt: doc.updated_at,
  };
}

@Injectable()
export class MongoAutomationRepository implements AutomationRepository {
  constructor(
    @InjectModel(AUTOMATION_RULE_MODEL_NAME)
    private readonly model: Model<AutomationRuleDocument>,
  ) {}

  async listByProject(projectId: string): Promise<AutomationRuleEntity[]> {
    const docs = await this.model
      .find({ project_id: projectId })
      .sort({ created_at: -1 })
      .lean();
    return docs.map(toEntity);
  }

  async listEnabledByProjectAndTrigger(
    projectId: string,
    trigger: AutomationTrigger,
  ): Promise<AutomationRuleEntity[]> {
    const docs = await this.model
      .find({ project_id: projectId, trigger, is_enabled: true })
      .lean();
    return docs.map(toEntity);
  }

  async findById(id: string): Promise<AutomationRuleEntity | null> {
    const doc = await this.model.findOne({ _id: id }).lean();
    return doc ? toEntity(doc) : null;
  }

  async create(input: {
    id: string;
    projectId: string;
    name: string;
    trigger: AutomationTrigger;
    conditions: readonly AutomationCondition[];
    action: AutomationAction;
    actionConfig: Record<string, unknown>;
    isEnabled: boolean;
    actorId: string;
  }): Promise<AutomationRuleEntity> {
    const doc = await this.model.create({
      _id: input.id,
      workspace_id: getWorkspaceId(),
      project_id: input.projectId,
      name: input.name,
      trigger: input.trigger,
      conditions: [...input.conditions],
      action: input.action,
      action_config: input.actionConfig,
      is_enabled: input.isEnabled,
      run_count: 0,
      last_run_at: null,
      created_by: input.actorId,
    });
    return toEntity(doc.toObject());
  }

  async update(
    id: string,
    patch: {
      name?: string;
      trigger?: AutomationTrigger;
      conditions?: readonly AutomationCondition[];
      action?: AutomationAction;
      actionConfig?: Record<string, unknown>;
      isEnabled?: boolean;
    },
  ): Promise<AutomationRuleEntity | null> {
    const $set: Record<string, unknown> = {};
    if (patch.name !== undefined) $set.name = patch.name;
    if (patch.trigger !== undefined) $set.trigger = patch.trigger;
    if (patch.conditions !== undefined) $set.conditions = [...patch.conditions];
    if (patch.action !== undefined) $set.action = patch.action;
    if (patch.actionConfig !== undefined)
      $set.action_config = patch.actionConfig;
    if (patch.isEnabled !== undefined) $set.is_enabled = patch.isEnabled;

    const doc = await this.model
      .findOneAndUpdate({ _id: id }, { $set }, { returnDocument: 'after' })
      .lean();
    return doc ? toEntity(doc) : null;
  }

  async toggle(
    id: string,
    isEnabled: boolean,
  ): Promise<AutomationRuleEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id },
        { $set: { is_enabled: isEnabled } },
        { returnDocument: 'after' },
      )
      .lean();
    return doc ? toEntity(doc) : null;
  }

  async recordRun(id: string): Promise<void> {
    await this.model.updateOne(
      { _id: id },
      { $inc: { run_count: 1 }, $set: { last_run_at: new Date() } },
    );
  }

  async delete(id: string): Promise<boolean> {
    const res = await this.model.updateOne(
      { _id: id },
      { $set: { is_deleted: true, deleted_at: new Date(), is_enabled: false } },
    );
    return res.modifiedCount > 0;
  }
}
