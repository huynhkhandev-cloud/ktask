import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { uuidv7 } from 'uuidv7';
import type {
  AuditAction,
  AuditEntity,
  PagedAuditResponse,
} from '@ktask/contracts';
import { runInWorkspace } from '../../../../core/context/request-context';
import { NotFoundError } from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { IdentityFacade } from '../../../identity';
import {
  PROJECT_EVENTS,
  type ProjectChangedEvent,
  type ProjectMemberEvent,
  ProjectsFacade,
} from '../../../projects';
import {
  WORK_ITEM_EVENTS,
  type WorkItemEventPayload,
  WorkItemsFacade,
} from '../../../work-items';
import type { AuditChange, AuditEntry } from '../../domain/audit.entity';
import {
  AUDIT_REPOSITORY,
  type AuditRepository,
} from '../ports/audit.repository';

@Injectable()
export class AuditUseCase {
  constructor(
    @Inject(AUDIT_REPOSITORY) private readonly repo: AuditRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly identity: IdentityFacade,
  ) {}

  async listWorkItemAudit(
    actorId: string,
    workItemId: string,
    skip = 0,
    take = 50,
  ): Promise<PagedAuditResponse> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, actorId, 'AuditRead');
    const retentionDays = await this.entitlements.getLimit('AuditLogDays');
    const since =
      retentionDays && retentionDays > 0
        ? new Date(Date.now() - retentionDays * 86_400_000)
        : undefined;

    const { items, total } = await this.repo.listByWorkItem(workItemId, {
      skip,
      take,
      since,
    });
    return {
      items: await this.enrich(items),
      total,
      retentionDays,
    };
  }

  async listProjectAudit(
    actorId: string,
    projectId: string,
    skip = 0,
    take = 50,
  ): Promise<PagedAuditResponse> {
    await this.projects.ensurePermission(projectId, actorId, 'AuditRead');
    const retentionDays = await this.entitlements.getLimit('AuditLogDays');
    const since =
      retentionDays && retentionDays > 0
        ? new Date(Date.now() - retentionDays * 86_400_000)
        : undefined;

    const { items, total } = await this.repo.listByProject(projectId, {
      skip,
      take,
      since,
    });
    return {
      items: await this.enrich(items),
      total,
      retentionDays,
    };
  }

  // ---- WorkItem events ----

  @OnEvent(WORK_ITEM_EVENTS.created)
  onWorkItemCreated(payload: WorkItemEventPayload) {
    return this.append(
      payload.workspaceId,
      'WorkItem',
      payload.workItemId,
      payload.projectId,
      'Created',
      payload.actorId,
      `Created ${payload.workItemKey}: ${payload.workItemTitle}`,
      [],
    );
  }

  @OnEvent(WORK_ITEM_EVENTS.updated)
  onWorkItemUpdated(payload: WorkItemEventPayload) {
    return this.append(
      payload.workspaceId,
      'WorkItem',
      payload.workItemId,
      payload.projectId,
      'Updated',
      payload.actorId,
      `Updated ${payload.workItemKey}`,
      payload.changes ?? [],
    );
  }

  @OnEvent(WORK_ITEM_EVENTS.statusChanged)
  onWorkItemStatusChanged(payload: WorkItemEventPayload) {
    return this.append(
      payload.workspaceId,
      'WorkItem',
      payload.workItemId,
      payload.projectId,
      'StatusChanged',
      payload.actorId,
      `Moved ${payload.workItemKey} from ${payload.fromStatusName ?? '—'} to ${payload.toStatusName ?? '—'}`,
      [
        {
          field: 'status',
          oldValue: payload.fromStatusName ?? payload.fromStatusId ?? null,
          newValue: payload.toStatusName ?? payload.toStatusId ?? null,
        },
      ],
    );
  }

  @OnEvent(WORK_ITEM_EVENTS.assigned)
  onWorkItemAssigned(payload: WorkItemEventPayload) {
    return this.append(
      payload.workspaceId,
      'WorkItem',
      payload.workItemId,
      payload.projectId,
      'AssigneeChanged',
      payload.actorId,
      `Changed assignee of ${payload.workItemKey}`,
      [
        {
          field: 'assigneeId',
          oldValue: payload.previousAssigneeId ?? null,
          newValue: payload.assigneeId ?? null,
        },
      ],
    );
  }

  @OnEvent(WORK_ITEM_EVENTS.archived)
  onWorkItemArchived(payload: WorkItemEventPayload) {
    return this.append(
      payload.workspaceId,
      'WorkItem',
      payload.workItemId,
      payload.projectId,
      'Archived',
      payload.actorId,
      `Archived ${payload.workItemKey}`,
      [],
    );
  }

  @OnEvent(WORK_ITEM_EVENTS.unarchived)
  onWorkItemUnarchived(payload: WorkItemEventPayload) {
    return this.append(
      payload.workspaceId,
      'WorkItem',
      payload.workItemId,
      payload.projectId,
      'Restored',
      payload.actorId,
      `Restored ${payload.workItemKey}`,
      [],
    );
  }

  @OnEvent(WORK_ITEM_EVENTS.deleted)
  onWorkItemDeleted(payload: WorkItemEventPayload) {
    return this.append(
      payload.workspaceId,
      'WorkItem',
      payload.workItemId,
      payload.projectId,
      'Deleted',
      payload.actorId,
      `Deleted ${payload.workItemKey}`,
      [],
    );
  }

  // ---- Project events ----

  @OnEvent(PROJECT_EVENTS.created)
  onProjectCreated(payload: ProjectChangedEvent) {
    return this.append(
      payload.workspaceId,
      'Project',
      payload.projectId,
      payload.projectId,
      'Created',
      payload.actorId,
      `Created project ${payload.projectName}`,
      [],
    );
  }

  @OnEvent(PROJECT_EVENTS.updated)
  onProjectUpdated(payload: ProjectChangedEvent) {
    return this.append(
      payload.workspaceId,
      'Project',
      payload.projectId,
      payload.projectId,
      'Updated',
      payload.actorId,
      `Updated project ${payload.projectName}`,
      payload.changes ?? [],
    );
  }

  @OnEvent(PROJECT_EVENTS.deleted)
  onProjectDeleted(payload: ProjectChangedEvent) {
    return this.append(
      payload.workspaceId,
      'Project',
      payload.projectId,
      payload.projectId,
      'Deleted',
      payload.actorId,
      `Deleted project ${payload.projectName}`,
      [],
    );
  }

  @OnEvent(PROJECT_EVENTS.memberAdded)
  onProjectMemberAdded(payload: ProjectMemberEvent) {
    return this.append(
      payload.workspaceId,
      'Project',
      payload.projectId,
      payload.projectId,
      'MemberAdded',
      payload.actorId,
      `Added member to ${payload.projectName} as ${payload.role}`,
      [{ field: 'member', oldValue: null, newValue: `${payload.userId} (${payload.role})` }],
    );
  }

  @OnEvent(PROJECT_EVENTS.memberRoleChanged)
  onProjectMemberRoleChanged(payload: ProjectMemberEvent) {
    return this.append(
      payload.workspaceId,
      'Project',
      payload.projectId,
      payload.projectId,
      'MemberRoleChanged',
      payload.actorId,
      `Changed member role in ${payload.projectName} to ${payload.role}`,
      [
        {
          field: 'role',
          oldValue: payload.previousRole ?? null,
          newValue: payload.role,
        },
      ],
    );
  }

  @OnEvent(PROJECT_EVENTS.memberRemoved)
  onProjectMemberRemoved(payload: ProjectMemberEvent) {
    return this.append(
      payload.workspaceId,
      'Project',
      payload.projectId,
      payload.projectId,
      'MemberRemoved',
      payload.actorId,
      `Removed member from ${payload.projectName}`,
      [{ field: 'member', oldValue: payload.userId, newValue: null }],
    );
  }

  private async append(
    workspaceId: string,
    entityType: AuditEntity,
    entityId: string,
    projectId: string,
    action: AuditAction,
    actorId: string,
    summary: string,
    changes: readonly AuditChange[],
  ): Promise<void> {
    await runInWorkspace(workspaceId, async () => {
      await this.repo.append({
        id: uuidv7(),
        entityType,
        entityId,
        projectId,
        action,
        actorId,
        summary,
        changes,
        createdAt: new Date(),
      });
    });
  }

  private async enrich(entries: readonly AuditEntry[]) {
    const actorIds = Array.from(new Set(entries.map((e) => e.actorId)));
    const users =
      actorIds.length > 0 ? await this.identity.findUsersByIds(actorIds) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return entries.map((e) => ({
      id: e.id,
      entityType: e.entityType,
      entityId: e.entityId,
      projectId: e.projectId,
      action: e.action,
      actorId: e.actorId,
      actorName: userMap.get(e.actorId)?.displayName ?? 'User',
      summary: e.summary,
      changes: e.changes.map((c) => ({ ...c })),
      createdAt: e.createdAt.toISOString(),
    }));
  }
}
