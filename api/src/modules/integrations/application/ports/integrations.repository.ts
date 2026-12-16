import type {
  BuildStatus,
  ExternalRefKind,
  IntegrationProvider,
} from '@ktask/contracts';

export const INTEGRATIONS_REPOSITORY = Symbol('IntegrationsRepository');

export interface ProjectIntegrationEntity {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly provider: IntegrationProvider;
  readonly name: string;
  readonly repositoryUrl: string | null;
  readonly secretEncrypted: string;
  readonly isActive: boolean;
  readonly lastReceivedAt: Date | null;
  readonly createdAt: Date;
}

export interface ExternalRefEntity {
  readonly id: string;
  readonly workItemId: string;
  readonly projectId: string;
  readonly provider: IntegrationProvider;
  readonly kind: ExternalRefKind;
  readonly externalId: string;
  readonly title: string;
  readonly url: string | null;
  readonly author: string | null;
  readonly buildStatus: BuildStatus | null;
  readonly createdAt: Date;
}

export interface WebhookSubEntity {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly name: string;
  readonly targetUrl: string;
  readonly events: readonly string[];
  readonly secretEncrypted: string;
  readonly secretPreview: string;
  readonly isActive: boolean;
  readonly lastStatusCode: number | null;
  readonly lastDeliveredAt: Date | null;
  readonly createdAt: Date;
}

export interface WebhookDeliveryEntity {
  readonly id: string;
  readonly workspaceId: string;
  readonly subscriptionId: string;
  readonly eventName: string;
  readonly payloadJson: string;
  readonly attempt: number;
  readonly status: 'Pending' | 'Delivered' | 'Retrying' | 'DeadLetter';
  readonly responseStatus: number | null;
  readonly errorMessage: string | null;
  readonly nextRetryAt: Date | null;
  readonly createdAt: Date;
}

export interface IntegrationsRepository {
  listIntegrations(projectId: string): Promise<ProjectIntegrationEntity[]>;
  findIntegration(projectId: string, id: string): Promise<ProjectIntegrationEntity | null>;
  findIntegrationByIdUnscoped(id: string): Promise<ProjectIntegrationEntity | null>;
  createIntegration(input: {
    id: string;
    projectId: string;
    provider: IntegrationProvider;
    name: string;
    repositoryUrl: string | null;
    secretEncrypted: string;
    actorId: string;
  }): Promise<ProjectIntegrationEntity>;
  touchIntegrationReceived(id: string): Promise<void>;
  deleteIntegration(projectId: string, id: string): Promise<boolean>;

  listExternalRefs(workItemId: string): Promise<ExternalRefEntity[]>;
  upsertExternalRef(input: {
    id: string;
    workItemId: string;
    projectId: string;
    provider: IntegrationProvider;
    kind: ExternalRefKind;
    externalId: string;
    title: string;
    url: string | null;
    author: string | null;
    buildStatus: BuildStatus | null;
  }): Promise<ExternalRefEntity>;

  listWebhooks(projectId: string): Promise<WebhookSubEntity[]>;
  findWebhookById(id: string): Promise<WebhookSubEntity | null>;
  createWebhook(input: {
    id: string;
    projectId: string;
    name: string;
    targetUrl: string;
    events: readonly string[];
    secretEncrypted: string;
    secretPreview: string;
    actorId: string;
  }): Promise<WebhookSubEntity>;
  deleteWebhook(id: string): Promise<boolean>;
  recordDelivery(input: {
    id: string;
    subscriptionId: string;
    eventName: string;
    payloadJson: string;
    attempt: number;
    status: 'Pending' | 'Delivered' | 'Retrying' | 'DeadLetter';
    responseStatus: number | null;
    errorMessage: string | null;
    nextRetryAt: Date | null;
  }): Promise<WebhookDeliveryEntity>;
  updateDelivery(
    id: string,
    patch: {
      attempt: number;
      status: 'Pending' | 'Delivered' | 'Retrying' | 'DeadLetter';
      responseStatus: number | null;
      errorMessage: string | null;
      nextRetryAt: Date | null;
    },
  ): Promise<void>;
  listDueRetriesUnscoped(now: Date, limit?: number): Promise<WebhookDeliveryEntity[]>;
  listDeliveriesBySubscription(subscriptionId: string): Promise<WebhookDeliveryEntity[]>;
  updateWebhookLastDelivery(
    id: string,
    statusCode: number | null,
  ): Promise<void>;
}
