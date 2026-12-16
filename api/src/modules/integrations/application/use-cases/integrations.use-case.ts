import { randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { uuidv7 } from 'uuidv7';
import type {
  BuildStatus,
  CreateIntegrationInput,
  CreateWebhookSubscriptionInput,
  ExternalRefDto,
  ExternalRefKind,
  ProjectIntegrationDto,
  ProjectIntegrationSecretDto,
  WebhookDeliveryDto,
  WebhookSubscriptionDto,
} from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import { runInWorkspace } from '../../../../core/context/request-context';
import {
  BadRequestError,
  NotFoundError,
  UnauthorizedError,
} from '../../../../core/errors/app-error';
import { OutboxService } from '../../../../core/outbox/outbox.service';
import {
  DISTRIBUTED_LOCK,
  type DistributedLock,
} from '../../../../core/ports/distributed-lock';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { ProjectsFacade } from '../../../projects';
import {
  WORK_ITEM_EVENTS,
  type WorkItemEventPayload,
  WorkItemsFacade,
} from '../../../work-items';
import {
  assertSafeWebhookUrl,
  computeRetryBackoffMinutes,
  constantTimeEqual,
  decryptSecret,
  detectStatusDirective,
  encryptSecret,
  extractWorkItemKeys,
  signWebhookBody,
} from '../../domain/integrations.policy';
import {
  INTEGRATIONS_REPOSITORY,
  type IntegrationsRepository,
  type ProjectIntegrationEntity,
  type WebhookDeliveryEntity,
  type WebhookSubEntity,
} from '../ports/integrations.repository';

const MAX_WEBHOOK_ATTEMPTS = 5;

function asString(val: unknown): string {
  return typeof val === 'string' ? val : '';
}

function asScalarString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return '';
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function mapBuildStatus(raw: string): BuildStatus {
  const upper = raw.trim().toUpperCase();
  if (
    upper === 'STARTED' ||
    upper === 'RUNNING' ||
    upper === 'PENDING' ||
    upper === 'IN_PROGRESS'
  ) {
    return 'Started';
  }
  if (upper === 'SUCCESS' || upper === 'PASSED') return 'Success';
  if (upper === 'FAILED' || upper === 'FAILURE' || upper === 'ERROR') {
    return 'Failed';
  }
  if (upper === 'ABORTED' || upper === 'CANCELED' || upper === 'CANCELLED') {
    return 'Aborted';
  }
  return 'Unstable';
}

export interface InboundWebhookResult {
  ok: true;
  ignored?: boolean;
  matchedKeys: string[];
  refsCreated: number;
  statusUpdates: number;
}

@Injectable()
export class IntegrationsUseCase implements OnModuleInit {
  private readonly logger = new Logger(IntegrationsUseCase.name);
  private readonly masterSecret: string;
  private readonly appBaseUrl: string;
  private readonly allowlist: readonly string[];
  private readonly timeoutMs: number;

  constructor(
    @Inject(INTEGRATIONS_REPOSITORY)
    private readonly repo: IntegrationsRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    @Inject(DISTRIBUTED_LOCK) private readonly lock: DistributedLock,
    private readonly outbox: OutboxService,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    config: ConfigService<Env, true>,
  ) {
    this.masterSecret = config.get('SIGNED_URL_SECRET', { infer: true });
    this.appBaseUrl = config
      .get('OAUTH_CALLBACK_BASE_URL', { infer: true })
      .replace(/\/$/, '');
    this.allowlist = config.get('WEBHOOK_DOMAIN_ALLOW_LIST', { infer: true });
    this.timeoutMs = config.get('WEBHOOK_TIMEOUT_MS', { infer: true });
  }

  onModuleInit(): void {
    this.outbox.registerHandler(
      'webhooks',
      'webhook.deliver.v1',
      async (payload) => {
        const workspaceId = asString(payload.workspaceId);
        const subscriptionId = asString(payload.subscriptionId);
        const eventName = asString(payload.eventName);
        const bodyJson = asString(payload.bodyJson);
        if (!workspaceId || !subscriptionId || !eventName || !bodyJson) return;
        await runInWorkspace(workspaceId, async () => {
          const sub = await this.repo.findWebhookById(subscriptionId);
          if (!sub || !sub.isActive) return;
          await this.attemptSubscriptionDelivery(
            sub,
            eventName,
            bodyJson,
            1,
            null,
          );
        });
      },
    );
  }

  // ---- Inbound Integrations CRUD ----

  async listIntegrations(
    actorId: string,
    projectId: string,
  ): Promise<ProjectIntegrationDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'IntegrationManage');
    const items = await this.repo.listIntegrations(projectId);
    return items.map((e) => this.toIntegrationDto(e));
  }

  async createIntegration(
    actorId: string,
    projectId: string,
    input: CreateIntegrationInput,
  ): Promise<ProjectIntegrationDto> {
    await this.projects.ensurePermission(projectId, actorId, 'IntegrationManage');
    await this.entitlements.ensureFeature('Integrations');

    const secret = randomBytes(24).toString('hex');
    const encrypted = encryptSecret(secret, this.masterSecret);
    const created = await this.repo.createIntegration({
      id: uuidv7(),
      projectId,
      provider: input.provider,
      name: input.name,
      repositoryUrl: input.repositoryUrl ?? null,
      secretEncrypted: encrypted,
      actorId,
    });
    return this.toIntegrationDto(created);
  }

  async getIntegrationSecret(
    actorId: string,
    projectId: string,
    integrationId: string,
  ): Promise<ProjectIntegrationSecretDto> {
    await this.projects.ensurePermission(projectId, actorId, 'IntegrationManage');
    const item = await this.repo.findIntegration(projectId, integrationId);
    if (!item) throw new NotFoundError('Integration not found.');
    return {
      id: item.id,
      secret: decryptSecret(item.secretEncrypted, this.masterSecret),
      webhookUrl: this.buildInboundWebhookUrl(item),
    };
  }

  async deleteIntegration(
    actorId: string,
    projectId: string,
    integrationId: string,
  ): Promise<void> {
    await this.projects.ensurePermission(projectId, actorId, 'IntegrationManage');
    const deleted = await this.repo.deleteIntegration(projectId, integrationId);
    if (!deleted) throw new NotFoundError('Integration not found.');
  }

  async listExternalRefs(
    actorId: string,
    workItemId: string,
  ): Promise<ExternalRefDto[]> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, actorId, 'ProjectRead');
    const refs = await this.repo.listExternalRefs(workItemId);
    return refs.map((r) => ({
      id: r.id,
      workItemId: r.workItemId,
      provider: r.provider,
      kind: r.kind,
      externalId: r.externalId,
      title: r.title,
      url: r.url,
      author: r.author,
      buildStatus: r.buildStatus,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  // ---- Inbound Webhook Processing ----

  async handleGitLabWebhook(
    integrationId: string,
    gitlabTokenHeader: string | undefined,
    payload: Record<string, unknown>,
  ): Promise<InboundWebhookResult> {
    const integration = await this.repo.findIntegrationByIdUnscoped(integrationId);
    if (!integration || !integration.isActive || integration.provider !== 'GitLab') {
      throw new NotFoundError('GitLab integration not found.');
    }
    const expected = decryptSecret(integration.secretEncrypted, this.masterSecret);
    if (!gitlabTokenHeader || !constantTimeEqual(gitlabTokenHeader, expected)) {
      throw new UnauthorizedError('Invalid GitLab webhook token.');
    }

    return runInWorkspace(integration.workspaceId, async () => {
      if (!(await this.entitlements.hasFeature('Integrations'))) {
        return { ok: true, ignored: true, matchedKeys: [], refsCreated: 0, statusUpdates: 0 };
      }

      const candidates: Array<{
        kind: ExternalRefKind;
        externalId: string;
        text: string;
        title: string;
        url: string | null;
        author: string | null;
        buildStatus: BuildStatus | null;
      }> = [];

      const objectKind = asString(payload.object_kind).toLowerCase();
      if (Array.isArray(payload.commits)) {
        for (const raw of payload.commits) {
          const c = asRecord(raw);
          const id = asString(c.id) || asString(c.sha);
          const msg = asString(c.message) || asString(c.title);
          if (!id || !msg) continue;
          const authorObj = asRecord(c.author);
          candidates.push({
            kind: 'Commit',
            externalId: `commit:${id}`,
            text: msg,
            title: msg.split('\n')[0].slice(0, 200),
            url: asString(c.url) || null,
            author: asString(authorObj.name) || asString(payload.user_name) || null,
            buildStatus: null,
          });
        }
      } else if (objectKind === 'merge_request') {
        const attrs = asRecord(payload.object_attributes);
        const iid = asScalarString(attrs.iid);
        const title = asString(attrs.title);
        const desc = asString(attrs.description);
        const user = asRecord(payload.user);
        candidates.push({
          kind: 'MergeRequest',
          externalId: `mr:${iid || asScalarString(attrs.id) || uuidv7()}`,
          text: `${title}\n${desc}`,
          title: title || `MR !${iid}`,
          url: asString(attrs.url) || null,
          author: asString(user.name) || asString(user.username) || null,
          buildStatus: null,
        });
      } else if (objectKind === 'note') {
        const attrs = asRecord(payload.object_attributes);
        const note = asString(attrs.note);
        const user = asRecord(payload.user);
        candidates.push({
          kind: 'Note',
          externalId: `note:${asScalarString(attrs.id) || uuidv7()}`,
          text: note,
          title: note.split('\n')[0].slice(0, 200) || 'GitLab note',
          url: asString(attrs.url) || null,
          author: asString(user.name) || asString(user.username) || null,
          buildStatus: null,
        });
      } else if (objectKind === 'pipeline' || objectKind === 'build') {
        const attrs = asRecord(payload.object_attributes);
        const commit = asRecord(payload.commit);
        const text = `${asString(commit.message)} ${asString(attrs.ref)}`;
        const statusRaw = asString(attrs.status) || asString(payload.build_status);
        const buildId =
          asScalarString(attrs.id) || asScalarString(payload.build_id);
        candidates.push({
          kind: 'Build',
          externalId: `pipeline:${buildId || uuidv7()}`,
          text,
          title: `Pipeline #${buildId} (${statusRaw || 'run'})`,
          url: asString(commit.url) || null,
          author: asString(asRecord(payload.user).name) || null,
          buildStatus: mapBuildStatus(statusRaw),
        });
      }

      const result = await this.applyExternalCandidates(integration, candidates);
      await this.repo.touchIntegrationReceived(integration.id);
      return result;
    });
  }

  async handleJenkinsWebhook(
    integrationId: string,
    authHeader: string | undefined,
    payload: Record<string, unknown>,
  ): Promise<InboundWebhookResult> {
    const integration = await this.repo.findIntegrationByIdUnscoped(integrationId);
    if (!integration || !integration.isActive || integration.provider !== 'Jenkins') {
      throw new NotFoundError('Jenkins integration not found.');
    }
    const token =
      authHeader && authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';
    const expected = decryptSecret(integration.secretEncrypted, this.masterSecret);
    if (!token || !constantTimeEqual(token, expected)) {
      throw new UnauthorizedError('Invalid Jenkins webhook bearer secret.');
    }

    return runInWorkspace(integration.workspaceId, async () => {
      if (!(await this.entitlements.hasFeature('Integrations'))) {
        return { ok: true, ignored: true, matchedKeys: [], refsCreated: 0, statusUpdates: 0 };
      }

      const build = asRecord(payload.build);
      const scm = asRecord(build.scm ?? payload.scm);
      const jobName = asString(payload.name) || asString(payload.jobName) || 'Jenkins Build';
      const buildNumber =
        typeof build.number === 'number' || typeof build.number === 'string'
          ? String(build.number)
          : typeof payload.buildNumber === 'number' ||
              typeof payload.buildNumber === 'string'
            ? String(payload.buildNumber)
            : '1';
      const statusRaw =
        asString(build.status) ||
        asString(build.phase) ||
        asString(payload.status) ||
        'STARTED';
      const message =
        asString(scm.message) ||
        asString(payload.message) ||
        asString(payload.description) ||
        jobName;
      const url =
        asString(build.full_url) ||
        asString(build.url) ||
        asString(payload.url) ||
        null;
      const author = asString(scm.author) || asString(payload.author) || null;
      const externalId =
        asString(payload.externalId) || `jenkins:${jobName}#${buildNumber}`;

      const result = await this.applyExternalCandidates(integration, [
        {
          kind: 'Build',
          externalId,
          text: `${jobName} ${message}`,
          title: `${jobName} #${buildNumber}`,
          url,
          author,
          buildStatus: mapBuildStatus(statusRaw),
        },
      ]);
      await this.repo.touchIntegrationReceived(integration.id);
      return result;
    });
  }

  private async applyExternalCandidates(
    integration: ProjectIntegrationEntity,
    candidates: Array<{
      kind: ExternalRefKind;
      externalId: string;
      text: string;
      title: string;
      url: string | null;
      author: string | null;
      buildStatus: BuildStatus | null;
    }>,
  ): Promise<InboundWebhookResult> {
    const matchedKeys = new Set<string>();
    let refsCreated = 0;
    let statusUpdates = 0;

    const statuses = await this.projects.getStatuses(integration.projectId);
    const doneStatus = statuses.find((s) => s.category === 'Done') ?? null;
    const inProgressStatus =
      statuses.find((s) => s.category === 'InProgress') ?? null;

    for (const c of candidates) {
      const keys = extractWorkItemKeys(c.text);
      const directive = detectStatusDirective(c.text);
      for (const key of keys) {
        const item = await this.workItems.findByKey(key);
        if (!item || item.projectId !== integration.projectId) continue;
        matchedKeys.add(item.key);
        await this.repo.upsertExternalRef({
          id: uuidv7(),
          workItemId: item.id,
          projectId: item.projectId,
          provider: integration.provider,
          kind: c.kind,
          externalId: c.externalId,
          title: c.title,
          url: c.url,
          author: c.author,
          buildStatus: c.buildStatus,
        });
        refsCreated += 1;

        if (directive === 'Done' && doneStatus && item.statusId !== doneStatus.id) {
          await this.workItems.setStatusSystem(item.id, doneStatus.id);
          statusUpdates += 1;
        } else if (
          directive === 'InProgress' &&
          inProgressStatus &&
          item.statusId !== inProgressStatus.id
        ) {
          await this.workItems.setStatusSystem(item.id, inProgressStatus.id);
          statusUpdates += 1;
        }
      }
    }

    return {
      ok: true,
      matchedKeys: Array.from(matchedKeys),
      refsCreated,
      statusUpdates,
    };
  }

  // ---- Outbound Webhooks ----

  async listWebhooks(
    actorId: string,
    projectId: string,
  ): Promise<WebhookSubscriptionDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'WebhookManage');
    const subs = await this.repo.listWebhooks(projectId);
    return subs.map((s) => this.toWebhookDto(s));
  }

  async listWebhookDeliveries(
    actorId: string,
    webhookId: string,
  ): Promise<WebhookDeliveryDto[]> {
    const sub = await this.repo.findWebhookById(webhookId);
    if (!sub) throw new NotFoundError('Webhook subscription not found.');
    await this.projects.ensurePermission(sub.projectId, actorId, 'WebhookManage');
    const list = await this.repo.listDeliveriesBySubscription(webhookId);
    return list.map((d) => this.toDeliveryDto(d));
  }

  async createWebhook(
    actorId: string,
    input: CreateWebhookSubscriptionInput,
  ): Promise<WebhookSubscriptionDto & { secret: string }> {
    await this.projects.ensurePermission(
      input.projectId,
      actorId,
      'WebhookManage',
    );
    await this.entitlements.ensureFeature('Webhooks');

    try {
      await assertSafeWebhookUrl(input.targetUrl, this.allowlist);
    } catch (err) {
      throw new BadRequestError(
        err instanceof Error ? err.message : 'Invalid webhook target URL.',
      );
    }

    const secret = input.secret ?? `whsec_${randomBytes(20).toString('hex')}`;
    const preview = `${secret.slice(0, 6)}...${secret.slice(-4)}`;
    const created = await this.repo.createWebhook({
      id: uuidv7(),
      projectId: input.projectId,
      name: input.name,
      targetUrl: input.targetUrl,
      events: input.events,
      secretEncrypted: encryptSecret(secret, this.masterSecret),
      secretPreview: preview,
      actorId,
    });
    return { ...this.toWebhookDto(created), secret };
  }

  async deleteWebhook(actorId: string, webhookId: string): Promise<void> {
    const sub = await this.repo.findWebhookById(webhookId);
    if (!sub) throw new NotFoundError('Webhook subscription not found.');
    await this.projects.ensurePermission(sub.projectId, actorId, 'WebhookManage');
    await this.repo.deleteWebhook(webhookId);
  }

  @OnEvent(WORK_ITEM_EVENTS.created)
  async onWorkItemCreated(payload: WorkItemEventPayload): Promise<void> {
    await this.dispatchProjectEvent(payload.workspaceId, payload.projectId, 'TaskCreated', payload);
  }

  @OnEvent(WORK_ITEM_EVENTS.statusChanged)
  async onWorkItemMoved(payload: WorkItemEventPayload): Promise<void> {
    await this.dispatchProjectEvent(payload.workspaceId, payload.projectId, 'TaskMoved', payload);
  }

  @OnEvent(WORK_ITEM_EVENTS.assigned)
  async onWorkItemAssigned(payload: WorkItemEventPayload): Promise<void> {
    await this.dispatchProjectEvent(payload.workspaceId, payload.projectId, 'TaskAssigned', payload);
  }

  async dispatchProjectEvent(
    workspaceId: string,
    projectId: string,
    eventName: string,
    payload: unknown,
  ): Promise<void> {
    await runInWorkspace(workspaceId, async () => {
      if (!(await this.entitlements.hasFeature('Webhooks'))) return;
      const subs = await this.repo.listWebhooks(projectId);
      const matching = subs.filter(
        (s) =>
          s.isActive &&
          (s.events.includes('*') || s.events.includes(eventName)),
      );
      if (matching.length === 0) return;

      const bodyJson = JSON.stringify({
        event: eventName,
        timestamp: new Date().toISOString(),
        data: payload,
      });

      for (const sub of matching) {
        await this.outbox.enqueue({
          queue: 'webhooks',
          topic: 'webhook.deliver.v1',
          payload: {
            workspaceId,
            subscriptionId: sub.id,
            eventName,
            bodyJson,
          },
        });
      }
    });
  }

  async sendAdHocWebhook(
    targetUrl: string,
    eventName: string,
    payload: unknown,
    secret?: string,
  ): Promise<{ ok: boolean; statusCode: number | null; error: string | null }> {
    try {
      await assertSafeWebhookUrl(targetUrl, this.allowlist);
    } catch (err) {
      return {
        ok: false,
        statusCode: null,
        error: err instanceof Error ? err.message : 'Blocked webhook URL.',
      };
    }

    const bodyJson = JSON.stringify({
      event: eventName,
      timestamp: new Date().toISOString(),
      data: payload,
    });
    return this.executeHttpPost(targetUrl, eventName, bodyJson, secret ?? '');
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async retryDueDeliveries(): Promise<number> {
    const locked = await this.lock.withLock(
      'job:webhook-retry',
      55_000,
      async () => {
        const due = await this.repo.listDueRetriesUnscoped(new Date(), 50);
        let processed = 0;
        for (const d of due) {
          await runInWorkspace(d.workspaceId, async () => {
            const sub = await this.repo.findWebhookById(d.subscriptionId);
            if (!sub || !sub.isActive) {
              await this.repo.updateDelivery(d.id, {
                attempt: d.attempt,
                status: 'DeadLetter',
                responseStatus: d.responseStatus,
                errorMessage: 'Subscription deleted or inactive.',
                nextRetryAt: null,
              });
              return;
            }
            await this.attemptSubscriptionDelivery(
              sub,
              d.eventName,
              d.payloadJson,
              d.attempt + 1,
              d.id,
            );
            processed += 1;
          });
        }
        return processed;
      },
    );
    return locked.acquired ? locked.value : 0;
  }

  private async attemptSubscriptionDelivery(
    sub: WebhookSubEntity,
    eventName: string,
    bodyJson: string,
    attempt: number,
    existingDeliveryId: string | null,
  ): Promise<void> {
    let ok = false;
    let statusCode: number | null = null;
    let error: string | null = null;

    try {
      await assertSafeWebhookUrl(sub.targetUrl, this.allowlist);
      const secret = decryptSecret(sub.secretEncrypted, this.masterSecret);
      const res = await this.executeHttpPost(
        sub.targetUrl,
        eventName,
        bodyJson,
        secret,
      );
      ok = res.ok;
      statusCode = res.statusCode;
      error = res.error;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Webhook delivery failed.';
    }

    let status: WebhookDeliveryEntity['status'];
    let nextRetryAt: Date | null = null;
    if (ok) {
      status = 'Delivered';
    } else if (attempt >= MAX_WEBHOOK_ATTEMPTS) {
      status = 'DeadLetter';
    } else {
      status = 'Retrying';
      const delayMin = computeRetryBackoffMinutes(attempt);
      nextRetryAt = new Date(Date.now() + delayMin * 60_000);
    }

    if (existingDeliveryId) {
      await this.repo.updateDelivery(existingDeliveryId, {
        attempt,
        status,
        responseStatus: statusCode,
        errorMessage: error,
        nextRetryAt,
      });
    } else {
      await this.repo.recordDelivery({
        id: uuidv7(),
        subscriptionId: sub.id,
        eventName,
        payloadJson: bodyJson,
        attempt,
        status,
        responseStatus: statusCode,
        errorMessage: error,
        nextRetryAt,
      });
    }
    await this.repo.updateWebhookLastDelivery(sub.id, statusCode);
    if (!ok) {
      this.logger.warn(
        `Webhook ${sub.id} attempt ${attempt}/${MAX_WEBHOOK_ATTEMPTS} failed (${status}): ${error ?? 'HTTP error'}`,
      );
    }
  }

  private async executeHttpPost(
    targetUrl: string,
    eventName: string,
    bodyJson: string,
    secret: string,
  ): Promise<{ ok: boolean; statusCode: number | null; error: string | null }> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Ktask-Event': eventName,
      };
      if (secret) {
        headers['X-Ktask-Signature'] = signWebhookBody(secret, bodyJson);
      }
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers,
        body: bodyJson,
        redirect: 'manual',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (res.status >= 300 && res.status < 400) {
        return {
          ok: false,
          statusCode: res.status,
          error: 'Redirects are not allowed for webhooks.',
        };
      }
      if (res.ok) {
        return { ok: true, statusCode: res.status, error: null };
      }
      return {
        ok: false,
        statusCode: res.status,
        error: `Target responded with HTTP ${res.status}.`,
      };
    } catch (err) {
      return {
        ok: false,
        statusCode: null,
        error: err instanceof Error ? err.message : 'Network error.',
      };
    }
  }

  private buildInboundWebhookUrl(entity: ProjectIntegrationEntity): string {
    const providerPath = entity.provider.toLowerCase();
    return `${this.appBaseUrl}/api/integrations/${providerPath}/webhook/${entity.id}`;
  }

  private toIntegrationDto(
    entity: ProjectIntegrationEntity,
  ): ProjectIntegrationDto {
    return {
      id: entity.id,
      projectId: entity.projectId,
      provider: entity.provider,
      name: entity.name,
      repositoryUrl: entity.repositoryUrl,
      webhookUrl: this.buildInboundWebhookUrl(entity),
      isActive: entity.isActive,
      lastReceivedAt: entity.lastReceivedAt?.toISOString() ?? null,
      createdAt: entity.createdAt.toISOString(),
    };
  }

  private toWebhookDto(entity: WebhookSubEntity): WebhookSubscriptionDto {
    return {
      id: entity.id,
      projectId: entity.projectId,
      name: entity.name,
      targetUrl: entity.targetUrl,
      events: [...entity.events],
      isActive: entity.isActive,
      secretPreview: entity.secretPreview,
      lastStatusCode: entity.lastStatusCode,
      lastDeliveredAt: entity.lastDeliveredAt?.toISOString() ?? null,
      createdAt: entity.createdAt.toISOString(),
    };
  }

  private toDeliveryDto(entity: WebhookDeliveryEntity): WebhookDeliveryDto {
    return {
      id: entity.id,
      subscriptionId: entity.subscriptionId,
      eventName: entity.eventName,
      attempt: entity.attempt,
      status: entity.status,
      responseStatus: entity.responseStatus,
      errorMessage: entity.errorMessage,
      nextRetryAt: entity.nextRetryAt?.toISOString() ?? null,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
