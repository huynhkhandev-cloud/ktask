import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  AppendAuditInput,
  AuditRepository,
} from '../../application/ports/audit.repository';
import type { AuditEntry } from '../../domain/audit.entity';
import {
  AUDIT_ENTRY_MODEL_NAME,
  type AuditEntryDocument,
} from './audit.schema';

const toEntry = (doc: AuditEntryDocument): AuditEntry => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  entityType: doc.entity_type,
  entityId: doc.entity_id,
  projectId: doc.project_id,
  action: doc.action,
  actorId: doc.actor_id,
  summary: doc.summary,
  changes: doc.changes.map((c) => ({
    field: c.field,
    oldValue: c.old_value,
    newValue: c.new_value,
  })),
  createdAt: doc.created_at,
});

@Injectable()
export class MongoAuditRepository implements AuditRepository {
  constructor(
    @InjectModel(AUDIT_ENTRY_MODEL_NAME)
    private readonly model: Model<AuditEntryDocument>,
  ) {}

  async append(input: AppendAuditInput): Promise<void> {
    await this.model.create({
      _id: input.id,
      entity_type: input.entityType,
      entity_id: input.entityId,
      project_id: input.projectId,
      action: input.action,
      actor_id: input.actorId,
      summary: input.summary,
      changes: input.changes.map((c) => ({
        field: c.field,
        old_value: c.oldValue,
        new_value: c.newValue,
      })),
      created_at: input.createdAt,
    });
  }

  async listByWorkItem(
    workItemId: string,
    options: { skip: number; take: number; since?: Date },
  ): Promise<{ items: AuditEntry[]; total: number }> {
    const filter: Record<string, unknown> = {
      entity_type: 'WorkItem',
      entity_id: workItemId,
    };
    if (options.since) filter.created_at = { $gte: options.since };
    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ created_at: -1 })
        .skip(options.skip)
        .limit(options.take)
        .lean<AuditEntryDocument[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { items: docs.map(toEntry), total };
  }

  async listByProject(
    projectId: string,
    options: { skip: number; take: number; since?: Date },
  ): Promise<{ items: AuditEntry[]; total: number }> {
    const filter: Record<string, unknown> = { project_id: projectId };
    if (options.since) filter.created_at = { $gte: options.since };
    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ created_at: -1 })
        .skip(options.skip)
        .limit(options.take)
        .lean<AuditEntryDocument[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { items: docs.map(toEntry), total };
  }
}
