import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron } from '@nestjs/schedule';
import type { Env } from '../../../../core/config/env';
import { runInWorkspace } from '../../../../core/context/request-context';
import {
  DISTRIBUTED_LOCK,
  type DistributedLock,
} from '../../../../core/ports/distributed-lock';
import {
  COLLABORATION_EVENTS,
  type MentionsAddedEvent,
} from '../../../collaboration';
import { IdentityFacade } from '../../../identity';
import {
  PROJECT_EVENTS,
  type ProjectMemberEvent,
  ProjectsFacade,
} from '../../../projects';
import {
  WORK_ITEM_EVENTS,
  type WorkItemEventPayload,
  WorkItemsFacade,
} from '../../../work-items';
import { WorkspacesFacade } from '../../../workspaces';
import { NotificationsUseCase } from './notifications.use-case';

@Injectable()
export class NotificationEventsListener {
  private readonly logger = new Logger(NotificationEventsListener.name);
  private readonly autoArchiveDays: number;
  private readonly isTestEnv: boolean;

  constructor(
    private readonly notifications: NotificationsUseCase,
    private readonly identity: IdentityFacade,
    private readonly workspaces: WorkspacesFacade,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    @Inject(DISTRIBUTED_LOCK) private readonly lock: DistributedLock,
    config: ConfigService<Env, true>,
  ) {
    this.autoArchiveDays = config.get('AUTO_ARCHIVE_DAYS', { infer: true });
    this.isTestEnv = config.get('NODE_ENV', { infer: true }) === 'test';
  }

  @OnEvent(WORK_ITEM_EVENTS.assigned)
  async onWorkItemAssigned(payload: WorkItemEventPayload): Promise<void> {
    if (!payload.assigneeId || payload.assigneeId === payload.actorId) return;
    const actor = await this.identity.findUserById(payload.actorId);
    const actorName = actor?.displayName ?? 'Someone';
    await this.notifications.dispatch({
      workspaceId: payload.workspaceId,
      recipientUserIds: [payload.assigneeId],
      actorId: payload.actorId,
      eventType: 'WorkItemAssigned',
      title: `Assigned: ${payload.workItemKey}`,
      message: `${actorName} assigned ${payload.workItemKey} (${payload.workItemTitle}) to you.`,
      resourceType: 'WorkItem',
      resourceId: payload.workItemId,
      projectId: payload.projectId,
      linkPath: `/projects/${payload.projectId}/work-items/${payload.workItemId}`,
      variables: {
        actorName,
        workItemKey: payload.workItemKey,
        workItemTitle: payload.workItemTitle,
      },
    });
  }

  @OnEvent(WORK_ITEM_EVENTS.statusChanged)
  async onWorkItemStatusChanged(payload: WorkItemEventPayload): Promise<void> {
    await runInWorkspace(payload.workspaceId, async () => {
      const recipients = await this.workItems.resolveNotificationRecipients(
        payload.workItemId,
        payload.actorId,
      );
      if (recipients.length === 0) return;
      const actor = await this.identity.findUserById(payload.actorId);
      const actorName = actor?.displayName ?? 'Someone';
      const fromStatus = payload.fromStatusName ?? 'previous status';
      const toStatus = payload.toStatusName ?? 'new status';

      await this.notifications.dispatch({
        workspaceId: payload.workspaceId,
        recipientUserIds: recipients,
        actorId: payload.actorId,
        eventType: 'WorkItemStatusChanged',
        title: `${payload.workItemKey} moved to ${toStatus}`,
        message: `${actorName} moved ${payload.workItemKey} from ${fromStatus} to ${toStatus}.`,
        resourceType: 'WorkItem',
        resourceId: payload.workItemId,
        projectId: payload.projectId,
        linkPath: `/projects/${payload.projectId}/work-items/${payload.workItemId}`,
        variables: {
          actorName,
          workItemKey: payload.workItemKey,
          workItemTitle: payload.workItemTitle,
          fromStatus,
          toStatus,
        },
      });
    });
  }

  @OnEvent(COLLABORATION_EVENTS.mentionsAdded)
  async onMentionsAdded(payload: MentionsAddedEvent): Promise<void> {
    if (payload.mentionedUserIds.length === 0) return;
    const actor = await this.identity.findUserById(payload.actorId);
    const actorName = actor?.displayName ?? 'Someone';
    await this.notifications.dispatch({
      workspaceId: payload.workspaceId,
      recipientUserIds: payload.mentionedUserIds,
      actorId: payload.actorId,
      eventType: 'Mention',
      title: `${actorName} mentioned you on ${payload.workItemKey}`,
      message: `${actorName} mentioned you: ${payload.excerpt}`,
      resourceType: 'WorkItem',
      resourceId: payload.workItemId,
      projectId: payload.projectId,
      linkPath: `/projects/${payload.projectId}/work-items/${payload.workItemId}`,
      variables: {
        actorName,
        workItemKey: payload.workItemKey,
        workItemTitle: payload.workItemTitle,
        excerpt: payload.excerpt,
      },
    });
  }

  @OnEvent(PROJECT_EVENTS.memberAdded)
  async onProjectMemberAdded(payload: ProjectMemberEvent): Promise<void> {
    const actor = await this.identity.findUserById(payload.actorId);
    const actorName = actor?.displayName ?? 'An admin';
    await this.notifications.dispatch({
      workspaceId: payload.workspaceId,
      recipientUserIds: [payload.userId],
      actorId: payload.actorId,
      eventType: 'ProjectMemberAdded',
      title: `Added to ${payload.projectName}`,
      message: `${actorName} added you to ${payload.projectName} as ${payload.role}.`,
      resourceType: 'Project',
      resourceId: payload.projectId,
      projectId: payload.projectId,
      linkPath: `/projects/${payload.projectId}/board`,
      variables: {
        actorName,
        projectName: payload.projectName,
        role: payload.role,
      },
    });
  }

  @OnEvent(PROJECT_EVENTS.memberRoleChanged)
  async onProjectMemberRoleChanged(payload: ProjectMemberEvent): Promise<void> {
    const actor = await this.identity.findUserById(payload.actorId);
    const actorName = actor?.displayName ?? 'An admin';
    await this.notifications.dispatch({
      workspaceId: payload.workspaceId,
      recipientUserIds: [payload.userId],
      actorId: payload.actorId,
      eventType: 'ProjectMemberRoleChanged',
      title: `Role updated in ${payload.projectName}`,
      message: `${actorName} changed your role in ${payload.projectName} to ${payload.role}.`,
      resourceType: 'Project',
      resourceId: payload.projectId,
      projectId: payload.projectId,
      linkPath: `/projects/${payload.projectId}/board`,
      variables: {
        actorName,
        projectName: payload.projectName,
        role: payload.role,
      },
    });
  }

  /** Hourly auto-archive of Done items older than AUTO_ARCHIVE_DAYS. */
  @Cron('0 * * * *')
  async runAutoArchiveSweep(): Promise<void> {
    if (this.isTestEnv) return;
    await this.lock.withLock('job:auto-archive', 15 * 60_000, async () => {
      try {
        const cutoff = new Date(Date.now() - this.autoArchiveDays * 86_400_000);
        const workspaces = await this.workspaces.listAllActiveWorkspaces();
        for (const ws of workspaces) {
          await runInWorkspace(ws.id, async () => {
            const projectIds = await this.projects.listAllProjectIds();
            if (projectIds.length === 0) return;
            const [items, statusCategories] = await Promise.all([
              this.workItems.listAllForProjects(projectIds, {
                includeArchived: false,
              }),
              this.projects.getStatusCategoriesForProjects(projectIds),
            ]);
            for (const item of items) {
              if (
                statusCategories.get(item.statusId) === 'Done' &&
                item.updatedAt < cutoff
              ) {
                await this.workItems.archiveItemSystem(item.id);
              }
            }
          });
        }
      } catch (err) {
        this.logger.warn(
          `Auto-archive sweep failed: ${err instanceof Error ? err.message : 'unknown error'}`,
        );
      }
    });
  }

  /** Daily 02:00 UTC overdue digest (max 20 items listed per user). */
  @Cron('0 2 * * *', { timeZone: 'UTC' })
  async runOverdueDigest(): Promise<void> {
    if (this.isTestEnv) return;
    await this.lock.withLock('job:overdue-digest', 30 * 60_000, async () => {
      try {
        const now = new Date();
        const workspaces = await this.workspaces.listAllActiveWorkspaces();
        for (const ws of workspaces) {
          await runInWorkspace(ws.id, async () => {
            const projectIds = await this.projects.listAllProjectIds();
            if (projectIds.length === 0) return;
            const [items, statusCategories] = await Promise.all([
              this.workItems.listAllForProjects(projectIds, {
                includeArchived: false,
              }),
              this.projects.getStatusCategoriesForProjects(projectIds),
            ]);

            const overdueByUser = new Map<string, string[]>();
            for (const item of items) {
              if (!item.assigneeId || !item.dueDate) continue;
              if (statusCategories.get(item.statusId) === 'Done') continue;
              if (item.dueDate < now) {
                const bucket = overdueByUser.get(item.assigneeId) ?? [];
                bucket.push(`${item.key}: ${item.title}`);
                overdueByUser.set(item.assigneeId, bucket);
              }
            }

            for (const [userId, keys] of overdueByUser.entries()) {
              const listed = keys.slice(0, 20);
              const suffix =
                keys.length > 20 ? ` (+${keys.length - 20} more)` : '';
              const summary = `${listed.join(', ')}${suffix}`;
              await this.notifications.dispatch({
                workspaceId: ws.id,
                recipientUserIds: [userId],
                eventType: 'WorkItemOverdue',
                title: `${keys.length} overdue work item(s)`,
                message: `Overdue items: ${summary}`,
                resourceType: 'MyTasks',
                linkPath: '/my-tasks',
                variables: {
                  overdueCount: String(keys.length),
                  overdueSummary: summary,
                },
              });
            }
          });
        }
      } catch (err) {
        this.logger.warn(
          `Overdue digest failed: ${err instanceof Error ? err.message : 'unknown error'}`,
        );
      }
    });
  }
}
