import { Inject, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { uuidv7 } from 'uuidv7';
import type {
  AutomationRuleDto,
  AutomationTrigger,
  CreateAutomationRuleInput,
  UpdateAutomationRuleInput,
} from '@ktask/contracts';
import { runInWorkspace } from '../../../../core/context/request-context';
import {
  BadRequestError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { IntegrationsFacade } from '../../../integrations';
import { NotificationsFacade } from '../../../notifications';
import { ProjectsFacade } from '../../../projects';
import {
  WORK_ITEM_EVENTS,
  type WorkItemEventPayload,
  WorkItemsFacade,
} from '../../../work-items';
import { WorkspacesFacade } from '../../../workspaces';
import {
  evaluateAutomationConditions,
  isActiveAction,
  isActiveTrigger,
  runWithAutomationGuard,
  validateAutomationConditions,
} from '../../domain/automation.policy';
import {
  AUTOMATION_REPOSITORY,
  type AutomationRepository,
  type AutomationRuleEntity,
} from '../ports/automation.repository';

@Injectable()
export class AutomationUseCase {
  private readonly logger = new Logger(AutomationUseCase.name);

  constructor(
    @Inject(AUTOMATION_REPOSITORY) private readonly repo: AutomationRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly workspaces: WorkspacesFacade,
    private readonly notifications: NotificationsFacade,
    private readonly integrations: IntegrationsFacade,
  ) {}

  async listRules(
    actorId: string,
    projectId: string,
  ): Promise<AutomationRuleDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'AutomationManage');
    const rules = await this.repo.listByProject(projectId);
    return rules.map((r) => this.toDto(r));
  }

  async getRule(actorId: string, id: string): Promise<AutomationRuleDto> {
    const rule = await this.repo.findById(id);
    if (!rule) throw new NotFoundError('Automation rule not found.');
    await this.projects.ensurePermission(
      rule.projectId,
      actorId,
      'AutomationManage',
    );
    return this.toDto(rule);
  }

  async createRule(
    actorId: string,
    input: CreateAutomationRuleInput,
  ): Promise<AutomationRuleDto> {
    await this.projects.ensurePermission(
      input.projectId,
      actorId,
      'AutomationManage',
    );
    await this.entitlements.ensureFeature('Automation');

    this.validateRuleDefinition(input.trigger, input.action, input.conditions);

    const created = await this.repo.create({
      id: uuidv7(),
      projectId: input.projectId,
      name: input.name,
      trigger: input.trigger,
      conditions: input.conditions,
      action: input.action,
      actionConfig: input.actionConfig,
      isEnabled: input.isEnabled,
      actorId,
    });
    return this.toDto(created);
  }

  async updateRule(
    actorId: string,
    id: string,
    input: UpdateAutomationRuleInput,
  ): Promise<AutomationRuleDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Automation rule not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      actorId,
      'AutomationManage',
    );
    await this.entitlements.ensureFeature('Automation');

    this.validateRuleDefinition(
      input.trigger ?? existing.trigger,
      input.action ?? existing.action,
      input.conditions ?? existing.conditions,
    );

    const updated = await this.repo.update(id, {
      name: input.name,
      trigger: input.trigger,
      conditions: input.conditions,
      action: input.action,
      actionConfig: input.actionConfig,
      isEnabled: input.isEnabled,
    });
    if (!updated) throw new NotFoundError('Automation rule not found.');
    return this.toDto(updated);
  }

  async toggleRule(actorId: string, id: string): Promise<AutomationRuleDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Automation rule not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      actorId,
      'AutomationManage',
    );
    const updated = await this.repo.toggle(id, !existing.isEnabled);
    if (!updated) throw new NotFoundError('Automation rule not found.');
    return this.toDto(updated);
  }

  async deleteRule(actorId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Automation rule not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      actorId,
      'AutomationManage',
    );
    await this.repo.delete(id);
  }

  @OnEvent(WORK_ITEM_EVENTS.created)
  async onTaskCreated(payload: WorkItemEventPayload): Promise<void> {
    await this.handleEvent('TaskCreated', payload);
  }

  @OnEvent(WORK_ITEM_EVENTS.statusChanged)
  async onTaskMoved(payload: WorkItemEventPayload): Promise<void> {
    await this.handleEvent('TaskMoved', payload);
  }

  @OnEvent(WORK_ITEM_EVENTS.assigned)
  async onTaskAssigned(payload: WorkItemEventPayload): Promise<void> {
    await this.handleEvent('TaskAssigned', payload);
  }

  private async handleEvent(
    trigger: AutomationTrigger,
    payload: WorkItemEventPayload,
  ): Promise<void> {
    await runInWorkspace(payload.workspaceId, async () => {
      if (!(await this.entitlements.hasFeature('Automation'))) return;
      const rules = await this.repo.listEnabledByProjectAndTrigger(
        payload.projectId,
        trigger,
      );
      if (rules.length === 0) return;

      const item = await this.workItems.findById(payload.workItemId);
      const context: Record<string, unknown> = {
        key: payload.workItemKey,
        title: payload.workItemTitle,
        assigneeId: item?.assigneeId ?? payload.assigneeId ?? null,
        previousAssigneeId: payload.previousAssigneeId ?? null,
        fromStatusId: payload.fromStatusId ?? null,
        toStatusId: payload.toStatusId ?? item?.statusId ?? null,
        fromStatusName: payload.fromStatusName ?? null,
        toStatusName: payload.toStatusName ?? null,
        statusId: item?.statusId ?? payload.toStatusId ?? null,
        statusName: payload.toStatusName ?? null,
        type: item?.type ?? null,
        priority: item?.priority ?? null,
        labels: item?.labelIds ?? [],
        storyPoints: item?.storyPoints ?? null,
        isUrgent: item?.priority === 'Critical',
        sprintId: item?.sprintId ?? null,
      };

      for (const rule of rules) {
        if (!isActiveAction(rule.action)) continue;
        if (!evaluateAutomationConditions(rule.conditions, context)) continue;

        const guarded = await runWithAutomationGuard(rule.id, async () => {
          await this.executeAction(rule, payload);
          await this.repo.recordRun(rule.id);
        });
        if (!guarded.executed) {
          this.logger.warn(
            `Skipped automation rule ${rule.id}: ${guarded.reason}`,
          );
        }
      }
    });
  }

  private async executeAction(
    rule: AutomationRuleEntity,
    payload: WorkItemEventPayload,
  ): Promise<void> {
    const cfg = rule.actionConfig;
    const customMsg =
      typeof cfg.message === 'string' && cfg.message.trim().length > 0
        ? cfg.message.trim()
        : `Rule "${rule.name}" triggered on ${payload.workItemKey}: ${payload.workItemTitle}`;

    if (rule.action === 'SendWebhook') {
      const targetUrl = typeof cfg.url === 'string' ? cfg.url.trim() : '';
      const secret =
        typeof cfg.secret === 'string' ? cfg.secret.trim() : undefined;
      if (targetUrl) {
        await this.integrations.sendAdHocWebhook(
          targetUrl,
          `automation.${rule.trigger}`,
          {
            ruleId: rule.id,
            ruleName: rule.name,
            trigger: rule.trigger,
            workItem: payload,
          },
          secret,
        );
      }
      return;
    }

    if (rule.action === 'SendNotification') {
      let recipientIds: string[] = [];
      if (Array.isArray(cfg.recipientIds)) {
        recipientIds = cfg.recipientIds.filter(
          (id): id is string => typeof id === 'string' && id.length > 0,
        );
      }
      if (recipientIds.length === 0) {
        recipientIds = await this.workItems.resolveNotificationRecipients(
          payload.workItemId,
          '',
        );
      }
      if (recipientIds.length > 0) {
        await this.notifications.dispatch({
          workspaceId: payload.workspaceId,
          recipientUserIds: recipientIds,
          actorId: payload.actorId,
          eventType: 'AutomationTriggered',
          title: `[Automation] ${rule.name}`,
          message: customMsg,
          resourceType: 'WorkItem',
          resourceId: payload.workItemId,
          projectId: payload.projectId,
          linkPath: `/projects/${payload.projectId}/work-items/${payload.workItemId}`,
          variables: {
            workItemKey: payload.workItemKey,
            workItemTitle: payload.workItemTitle,
            ruleName: rule.name,
          },
        });
      }
      return;
    }

    if (rule.action === 'EscalateToManager') {
      const [projectOwners, wsMembers] = await Promise.all([
        this.projects.getProjectOwnerIds(payload.projectId),
        this.workspaces.listActiveMembers(payload.workspaceId),
      ]);
      const managers = new Set<string>(projectOwners);
      for (const m of wsMembers) {
        if (m.role === 'WorkspaceOwner' || m.role === 'WorkspaceAdmin') {
          managers.add(m.userId);
        }
      }
      if (managers.size > 0) {
        await this.notifications.dispatch({
          workspaceId: payload.workspaceId,
          recipientUserIds: Array.from(managers),
          actorId: payload.actorId,
          eventType: 'Escalation',
          title: `[Escalation] ${payload.workItemKey}: ${payload.workItemTitle}`,
          message: customMsg,
          resourceType: 'WorkItem',
          resourceId: payload.workItemId,
          projectId: payload.projectId,
          linkPath: `/projects/${payload.projectId}/work-items/${payload.workItemId}`,
          variables: {
            workItemKey: payload.workItemKey,
            workItemTitle: payload.workItemTitle,
            ruleName: rule.name,
          },
        });
      }
    }
  }

  private validateRuleDefinition(
    trigger: AutomationTrigger,
    action: AutomationRuleEntity['action'],
    conditions: AutomationRuleEntity['conditions'],
  ): void {
    if (!isActiveTrigger(trigger)) {
      throw new BadRequestError(
        `Automation trigger '${trigger}' is not currently available.`,
      );
    }
    if (!isActiveAction(action)) {
      throw new BadRequestError(
        `Automation action '${action}' is not currently available.`,
      );
    }
    const condErr = validateAutomationConditions(conditions);
    if (condErr) {
      throw new BadRequestError(condErr);
    }
  }

  private toDto(entity: AutomationRuleEntity): AutomationRuleDto {
    return {
      id: entity.id,
      projectId: entity.projectId,
      name: entity.name,
      trigger: entity.trigger,
      conditions: [...entity.conditions],
      action: entity.action,
      actionConfig: { ...entity.actionConfig },
      isEnabled: entity.isEnabled,
      runCount: entity.runCount,
      lastRunAt: entity.lastRunAt?.toISOString() ?? null,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
