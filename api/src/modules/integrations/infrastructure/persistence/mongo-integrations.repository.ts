import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  bypassWorkspaceIsolation,
  getWorkspaceId,
} from '../../../../core/context/request-context';
import type {
  ExternalRefEntity,
  IntegrationsRepository,
  ProjectIntegrationEntity,
  WebhookDeliveryEntity,
  WebhookSubEntity,
} from '../../application/ports/integrations.repository';
import {
  EXTERNAL_REF_MODEL_NAME,
  type ExternalRefDocument,
  PROJECT_INTEGRATION_MODEL_NAME,
  type ProjectIntegrationDocument,
  WEBHOOK_DELIVERY_MODEL_NAME,
  type WebhookDeliveryDocument,
  WEBHOOK_SUB_MODEL_NAME,
  type WebhookSubDocument,
} from './integrations.schemas';

function toIntegration(doc: ProjectIntegrationDocument): ProjectIntegrationEntity {
  return {
    id: doc._id,
    workspaceId: doc.workspace_id,
    projectId: doc.project_id,
    provider: doc.provider,
    name: doc.name,
    repositoryUrl: doc.repository_url ?? null,
    secretEncrypted: doc.secret_encrypted,
    isActive: doc.is_active,
    lastReceivedAt: doc.last_received_at ?? null,
    createdAt: doc.created_at,
  };
}

function toExternalRef(doc: ExternalRefDocument): ExternalRefEntity {
  return {
    id: doc._id,
    workItemId: doc.work_item_id,
    projectId: doc.project_id,
    provider: doc.provider,
    kind: doc.kind,
    externalId: doc.external_id,
    title: doc.title,
    url: doc.url ?? null,
    author: doc.author ?? null,
    buildStatus: doc.build_status ?? null,
    createdAt: doc.created_at,
  };
}

function toWebhookSub(doc: WebhookSubDocument): WebhookSubEntity {
  return {
    id: doc._id,
    workspaceId: doc.workspace_id,
    projectId: doc.project_id,
    name: doc.name,
    targetUrl: doc.target_url,
    events: doc.events ?? [],
    secretEncrypted: doc.secret_encrypted,
    secretPreview: doc.secret_preview,
    isActive: doc.is_active,
    lastStatusCode: doc.last_status_code ?? null,
    lastDeliveredAt: doc.last_delivered_at ?? null,
    createdAt: doc.created_at,
  };
}

function toDelivery(doc: WebhookDeliveryDocument): WebhookDeliveryEntity {
  return {
    id: doc._id,
    workspaceId: doc.workspace_id,
    subscriptionId: doc.subscription_id,
    eventName: doc.event_name,
    payloadJson: doc.payload_json,
    attempt: doc.attempt,
    status: doc.status,
    responseStatus: doc.response_status ?? null,
    errorMessage: doc.error_message ?? null,
    nextRetryAt: doc.next_retry_at ?? null,
    createdAt: doc.created_at,
  };
}

@Injectable()
export class MongoIntegrationsRepository implements IntegrationsRepository {
  constructor(
    @InjectModel(PROJECT_INTEGRATION_MODEL_NAME)
    private readonly integrations: Model<ProjectIntegrationDocument>,
    @InjectModel(EXTERNAL_REF_MODEL_NAME)
    private readonly refs: Model<ExternalRefDocument>,
    @InjectModel(WEBHOOK_SUB_MODEL_NAME)
    private readonly webhooks: Model<WebhookSubDocument>,
    @InjectModel(WEBHOOK_DELIVERY_MODEL_NAME)
    private readonly deliveries: Model<WebhookDeliveryDocument>,
  ) {}

  async listIntegrations(projectId: string): Promise<ProjectIntegrationEntity[]> {
    const docs = await this.integrations
      .find({ project_id: projectId })
      .sort({ created_at: -1 })
      .lean();
    return docs.map(toIntegration);
  }

  async findIntegration(
    projectId: string,
    id: string,
  ): Promise<ProjectIntegrationEntity | null> {
    const doc = await this.integrations
      .findOne({ _id: id, project_id: projectId })
      .lean();
    return doc ? toIntegration(doc) : null;
  }

  async findIntegrationByIdUnscoped(
    id: string,
  ): Promise<ProjectIntegrationEntity | null> {
    return bypassWorkspaceIsolation(async () => {
      const doc = await this.integrations.findOne({ _id: id }).lean();
      return doc ? toIntegration(doc) : null;
    });
  }

  async createIntegration(input: {
    id: string;
    projectId: string;
    provider: 'GitLab' | 'Jenkins';
    name: string;
    repositoryUrl: string | null;
    secretEncrypted: string;
    actorId: string;
  }): Promise<ProjectIntegrationEntity> {
    const doc = await this.integrations.create({
      _id: input.id,
      workspace_id: getWorkspaceId(),
      project_id: input.projectId,
      provider: input.provider,
      name: input.name,
      repository_url: input.repositoryUrl,
      secret_encrypted: input.secretEncrypted,
      is_active: true,
      last_received_at: null,
      created_by: input.actorId,
    });
    return toIntegration(doc.toObject());
  }

  async touchIntegrationReceived(id: string): Promise<void> {
    await this.integrations.updateOne(
      { _id: id },
      { $set: { last_received_at: new Date() } },
    );
  }

  async deleteIntegration(projectId: string, id: string): Promise<boolean> {
    const res = await this.integrations.updateOne(
      { _id: id, project_id: projectId },
      { $set: { is_deleted: true, deleted_at: new Date(), is_active: false } },
    );
    return res.modifiedCount > 0;
  }

  async listExternalRefs(workItemId: string): Promise<ExternalRefEntity[]> {
    const docs = await this.refs
      .find({ work_item_id: workItemId })
      .sort({ created_at: -1 })
      .lean();
    return docs.map(toExternalRef);
  }

  async upsertExternalRef(input: {
    id: string;
    workItemId: string;
    projectId: string;
    provider: 'GitLab' | 'Jenkins';
    kind: 'Commit' | 'MergeRequest' | 'Note' | 'Build';
    externalId: string;
    title: string;
    url: string | null;
    author: string | null;
    buildStatus: 'Started' | 'Success' | 'Failed' | 'Aborted' | 'Unstable' | null;
  }): Promise<ExternalRefEntity> {
    const doc = await this.refs
      .findOneAndUpdate(
        {
          work_item_id: input.workItemId,
          provider: input.provider,
          external_id: input.externalId,
        },
        {
          $setOnInsert: {
            _id: input.id,
            work_item_id: input.workItemId,
            project_id: input.projectId,
            provider: input.provider,
            external_id: input.externalId,
            created_at: new Date(),
          },
          $set: {
            kind: input.kind,
            title: input.title,
            url: input.url,
            author: input.author,
            build_status: input.buildStatus,
          },
        },
        { upsert: true, returnDocument: 'after' },
      )
      .lean();
    return toExternalRef(doc);
  }

  async listWebhooks(projectId: string): Promise<WebhookSubEntity[]> {
    const docs = await this.webhooks
      .find({ project_id: projectId })
      .sort({ created_at: -1 })
      .lean();
    return docs.map(toWebhookSub);
  }

  async findWebhookById(id: string): Promise<WebhookSubEntity | null> {
    const doc = await this.webhooks.findOne({ _id: id }).lean();
    return doc ? toWebhookSub(doc) : null;
  }

  async createWebhook(input: {
    id: string;
    projectId: string;
    name: string;
    targetUrl: string;
    events: readonly string[];
    secretEncrypted: string;
    secretPreview: string;
    actorId: string;
  }): Promise<WebhookSubEntity> {
    const doc = await this.webhooks.create({
      _id: input.id,
      workspace_id: getWorkspaceId(),
      project_id: input.projectId,
      name: input.name,
      target_url: input.targetUrl,
      events: [...input.events],
      secret_encrypted: input.secretEncrypted,
      secret_preview: input.secretPreview,
      is_active: true,
      last_status_code: null,
      last_delivered_at: null,
      created_by: input.actorId,
    });
    return toWebhookSub(doc.toObject());
  }

  async deleteWebhook(id: string): Promise<boolean> {
    const res = await this.webhooks.updateOne(
      { _id: id },
      { $set: { is_deleted: true, deleted_at: new Date(), is_active: false } },
    );
    return res.modifiedCount > 0;
  }

  async recordDelivery(input: {
    id: string;
    subscriptionId: string;
    eventName: string;
    payloadJson: string;
    attempt: number;
    status: 'Pending' | 'Delivered' | 'Retrying' | 'DeadLetter';
    responseStatus: number | null;
    errorMessage: string | null;
    nextRetryAt: Date | null;
  }): Promise<WebhookDeliveryEntity> {
    const doc = await this.deliveries.create({
      _id: input.id,
      workspace_id: getWorkspaceId(),
      subscription_id: input.subscriptionId,
      event_name: input.eventName,
      payload_json: input.payloadJson,
      attempt: input.attempt,
      status: input.status,
      response_status: input.responseStatus,
      error_message: input.errorMessage,
      next_retry_at: input.nextRetryAt,
      created_at: new Date(),
    });
    return toDelivery(doc.toObject());
  }

  async updateDelivery(
    id: string,
    patch: {
      attempt: number;
      status: 'Pending' | 'Delivered' | 'Retrying' | 'DeadLetter';
      responseStatus: number | null;
      errorMessage: string | null;
      nextRetryAt: Date | null;
    },
  ): Promise<void> {
    await this.deliveries.updateOne(
      { _id: id },
      {
        $set: {
          attempt: patch.attempt,
          status: patch.status,
          response_status: patch.responseStatus,
          error_message: patch.errorMessage,
          next_retry_at: patch.nextRetryAt,
        },
      },
    );
  }

  async listDueRetriesUnscoped(
    now: Date,
    limit = 50,
  ): Promise<WebhookDeliveryEntity[]> {
    return bypassWorkspaceIsolation(async () => {
      const docs = await this.deliveries
        .find({ status: 'Retrying', next_retry_at: { $lte: now } })
        .sort({ next_retry_at: 1 })
        .limit(limit)
        .lean();
      return docs.map(toDelivery);
    });
  }

  async listDeliveriesBySubscription(
    subscriptionId: string,
  ): Promise<WebhookDeliveryEntity[]> {
    const docs = await this.deliveries
      .find({ subscription_id: subscriptionId })
      .sort({ created_at: -1 })
      .limit(50)
      .lean();
    return docs.map(toDelivery);
  }

  async updateWebhookLastDelivery(
    id: string,
    statusCode: number | null,
  ): Promise<void> {
    await this.webhooks.updateOne(
      { _id: id },
      {
        $set: {
          last_status_code: statusCode,
          last_delivered_at: new Date(),
        },
      },
    );
  }
}
