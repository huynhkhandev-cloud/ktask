import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  AnyWorkItemType,
  AssignWorkItemInput,
  BatchCreateChildWorkItemsInput,
  CreateWorkItemInput,
  ListWorkItemsQuery,
  MoveWorkItemInput,
  PagedWorkItemsResponse,
  ReparentWorkItemInput,
  SearchWorkItemsQuery,
  SetWorkItemLabelsInput,
  UpdateWorkItemInput,
  WorkItemDetailDto,
  WorkItemSummaryDto,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import { getWorkspaceId } from '../../../../core/context/request-context';
import { CounterService } from '../../../../core/database/counter.service';
import {
  ConflictError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import { IdentityFacade } from '../../../identity';
import { ProjectsFacade } from '../../../projects';
import type { WorkItem } from '../../domain/work-item.entity';
import {
  type FieldChange,
  WORK_ITEM_EVENTS,
  type WorkItemEventPayload,
} from '../../domain/work-item.events';
import {
  defaultChildTypeFor,
  isReopenTransition,
  isValidParentType,
  MAX_HIERARCHY_HOPS,
} from '../../domain/work-item-hierarchy.policy';
import {
  REOPEN_REPOSITORY,
  type ReopenRepository,
  STATUS_TRANSITION_REPOSITORY,
  type StatusTransitionRepository,
  WORK_ITEM_REPOSITORY,
  type WorkItemRepository,
} from '../ports/work-items.repositories';
import { ReporterResolverService } from './reporter-resolver.service';

@Injectable()
export class WorkItemsUseCase {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY) private readonly items: WorkItemRepository,
    @Inject(STATUS_TRANSITION_REPOSITORY)
    private readonly transitions: StatusTransitionRepository,
    @Inject(REOPEN_REPOSITORY) private readonly reopens: ReopenRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly counters: CounterService,
    private readonly projects: ProjectsFacade,
    private readonly identity: IdentityFacade,
    private readonly reporterResolver: ReporterResolverService,
    private readonly events: EventEmitter2,
  ) {}

  private async toSummaries(items: readonly WorkItem[]): Promise<WorkItemSummaryDto[]> {
    if (items.length === 0) return [];
    const assigneeIds = Array.from(
      new Set(
        items.map((i) => i.assigneeId).filter((v): v is string => Boolean(v)),
      ),
    );
    const [users, reopenCounts] = await Promise.all([
      this.identity.findUsersByIds(assigneeIds),
      this.reopens.countByWorkItemIds(items.map((i) => i.id)),
    ]);
    const userById = new Map(users.map((u) => [u.id, u]));

    return items.map((item) => {
      const assignee = item.assigneeId ? userById.get(item.assigneeId) : null;
      return {
        id: item.id,
        projectId: item.projectId,
        number: item.number,
        key: item.key,
        type: item.type,
        title: item.title,
        statusId: item.statusId,
        priority: item.priority,
        storyPoints: item.storyPoints,
        assigneeId: item.assigneeId,
        assigneeName: assignee?.displayName ?? null,
        assigneeAvatar: assignee
          ? this.storage.resolveUrl(assignee.avatarUrl)
          : null,
        reporterId: item.reporterId,
        sprintId: item.sprintId,
        parentId: item.parentId,
        dueDate: item.dueDate ? item.dueDate.toISOString() : null,
        estimateHours: item.estimateHours,
        spentHours: item.spentHours,
        order: item.order,
        isArchived: item.isArchived,
        archivedAt: item.archivedAt ? item.archivedAt.toISOString() : null,
        labelIds: [...item.labelIds],
        reopenCount: reopenCounts.get(item.id) ?? 0,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      };
    });
  }

  private async toDetail(item: WorkItem): Promise<WorkItemDetailDto> {
    const [summary] = await this.toSummaries([item]);
    const [resolvedReporter, reopenList, childrenCount] = await Promise.all([
      this.reporterResolver.resolve(item),
      this.reopens.listByWorkItem(item.id),
      this.items.countChildren(item.id),
    ]);
    const actorIds = Array.from(
      new Set(reopenList.map((r) => r.reopenedByUserId)),
    );
    const actors = await this.identity.findUsersByIds(actorIds);
    const actorById = new Map(actors.map((u) => [u.id, u]));

    return {
      ...summary,
      description: item.description,
      reporterInherits: item.reporterInherits,
      effectiveReporterId: resolvedReporter.effectiveReporterId,
      effectiveReporterName: resolvedReporter.effectiveReporterName,
      effectiveReporterAvatar: resolvedReporter.effectiveReporterAvatar,
      reporterInherited: resolvedReporter.reporterInherited,
      reporterInheritedFromKey: resolvedReporter.reporterInheritedFromKey,
      reopenCount: reopenList.length,
      reopenHistory: reopenList.map((r) => ({
        id: r.id,
        fromStatusName: r.fromStatusName,
        toStatusName: r.toStatusName,
        reopenedAt: r.reopenedAt.toISOString(),
        reopenedByUserId: r.reopenedByUserId,
        reopenedByDisplayName:
          actorById.get(r.reopenedByUserId)?.displayName ?? '',
      })),
      childrenCount,
    };
  }

  private async validateParent(
    projectId: string,
    childId: string | null,
    childType: AnyWorkItemType,
    parentId: string | null,
  ): Promise<void> {
    if (!parentId) return;
    if (childId && parentId === childId) {
      throw new ConflictError('A work item cannot be its own parent.');
    }
    const parent = await this.items.findById(parentId);
    if (!parent || parent.projectId !== projectId) {
      throw new ConflictError(
        'The selected parent work item does not belong to this project.',
      );
    }
    if (!isValidParentType(childType, parent.type)) {
      throw new ConflictError(
        `A ${childType} cannot have a ${parent.type} as its parent.`,
      );
    }
    // Cycle detection (max 32 hops)
    const visited = new Set<string>(childId ? [childId, parent.id] : [parent.id]);
    let cursor: string | null = parent.parentId;
    for (let hop = 0; hop < MAX_HIERARCHY_HOPS && cursor; hop += 1) {
      if (visited.has(cursor)) {
        throw new ConflictError('This parent relationship would create a cycle.');
      }
      visited.add(cursor);
      const ancestor = await this.items.findById(cursor);
      cursor = ancestor?.parentId ?? null;
    }
  }

  private async ensureReporterIsProjectMember(
    projectId: string,
    reporterId: string,
  ): Promise<void> {
    const memberIds = await this.projects.getProjectMemberIds(projectId);
    if (!memberIds.includes(reporterId)) {
      throw new ConflictError(
        'The selected reporter is not a member of this project.',
      );
    }
  }

  async getById(userId: string, id: string): Promise<WorkItemDetailDto> {
    const item = await this.items.findById(id);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, userId, 'ProjectRead');
    return this.toDetail(item);
  }

  async getByKey(userId: string, key: string): Promise<WorkItemDetailDto> {
    const item = await this.items.findByKey(key);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, userId, 'ProjectRead');
    return this.toDetail(item);
  }

  async listByProject(
    userId: string,
    projectId: string,
    query: ListWorkItemsQuery,
  ): Promise<PagedWorkItemsResponse> {
    await this.projects.ensurePermission(projectId, userId, 'ProjectRead');
    const result = await this.items.listByProject({
      projectId,
      sprintId: query.sprintId,
      assigneeId: query.assigneeId,
      type: query.type,
      parentId: query.parentId,
      archived: query.archived,
      page: query.page,
      pageSize: query.pageSize,
    });
    return {
      items: await this.toSummaries(result.items),
      total: result.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async listBacklog(
    userId: string,
    projectId: string,
  ): Promise<WorkItemSummaryDto[]> {
    await this.projects.ensurePermission(projectId, userId, 'ProjectRead');
    const list = await this.items.listBacklog(projectId);
    return this.toSummaries(list);
  }

  async getMine(userId: string): Promise<WorkItemSummaryDto[]> {
    const accessible = await this.projects.getUserProjectIds(userId);
    const list = await this.items.listMine(userId, accessible);
    return this.toSummaries(list);
  }

  async search(
    userId: string,
    query: SearchWorkItemsQuery,
  ): Promise<WorkItemSummaryDto[]> {
    const accessible = await this.projects.getUserProjectIds(userId);
    const list = await this.items.search(query.q, accessible, query.limit);
    return this.toSummaries(list);
  }

  async create(
    userId: string,
    input: CreateWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    const workspaceId = getWorkspaceId()!;
    await this.projects.ensurePermission(
      input.projectId,
      userId,
      'WorkItemWrite',
    );
    const project = await this.projects.getProjectSummary(input.projectId);
    if (!project) throw new NotFoundError('Project not found.');

    const statuses = await this.projects.getStatuses(input.projectId);
    const defaultStatus =
      statuses.find((s) => s.category === 'ToDo') ?? statuses[0];
    const targetStatus = input.statusId
      ? statuses.find((s) => s.id === input.statusId)
      : defaultStatus;
    if (!targetStatus) {
      throw new ConflictError('Invalid workflow status for this project.');
    }

    await this.validateParent(
      input.projectId,
      null,
      input.type,
      input.parentId ?? null,
    );

    let reporterId: string | null;
    let reporterInherits: boolean;
    if (input.reporterId) {
      await this.ensureReporterIsProjectMember(input.projectId, input.reporterId);
      reporterId = input.reporterId;
      reporterInherits = false;
    } else if (input.inheritReporter === false) {
      reporterId = null;
      reporterInherits = false;
    } else if (input.inheritReporter === true || input.parentId) {
      reporterId = null;
      reporterInherits = true;
    } else {
      reporterId = userId;
      reporterInherits = false;
    }

    const number = await this.counters.next('work_item', input.projectId);
    const key = `${project.key}-${number}`;
    const order =
      (await this.items.maxOrderInStatus(input.projectId, targetStatus.id)) + 1;

    const created = await this.items.create({
      id: uuidv7(),
      projectId: input.projectId,
      number,
      key,
      type: input.type,
      title: input.title.trim(),
      description: input.description ?? null,
      statusId: targetStatus.id,
      priority: input.priority,
      storyPoints: input.storyPoints ?? null,
      assigneeId: input.assigneeId ?? null,
      reporterId,
      reporterInherits,
      sprintId: input.sprintId ?? null,
      parentId: input.parentId ?? null,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      estimateHours: input.estimateHours ?? null,
      order,
      labelIds: input.labelIds ?? [],
      actorId: userId,
    });

    await this.transitions.record({
      id: uuidv7(),
      workItemId: created.id,
      projectId: created.projectId,
      fromStatusId: null,
      toStatusId: created.statusId,
      changedById: userId,
      changedAt: created.createdAt,
    });

    const basePayload: WorkItemEventPayload = {
      workspaceId,
      projectId: created.projectId,
      workItemId: created.id,
      workItemKey: created.key,
      workItemTitle: created.title,
      actorId: userId,
      assigneeId: created.assigneeId,
      toStatusId: created.statusId,
      toStatusName: targetStatus.name,
    };
    await this.events.emitAsync(WORK_ITEM_EVENTS.created, basePayload);
    if (created.assigneeId) {
      await this.events.emitAsync(WORK_ITEM_EVENTS.assigned, basePayload);
    }

    return this.toDetail(created);
  }

  async batchCreateChildren(
    userId: string,
    parentId: string,
    input: BatchCreateChildWorkItemsInput,
  ): Promise<WorkItemDetailDto[]> {
    const parent = await this.items.findById(parentId);
    if (!parent) throw new NotFoundError('Parent work item not found.');
    await this.projects.ensurePermission(
      parent.projectId,
      userId,
      'WorkItemWrite',
    );
    const defaultType = defaultChildTypeFor(parent.type);
    if (!defaultType) {
      throw new ConflictError(`${parent.type} items cannot have child items.`);
    }

    const created: WorkItemDetailDto[] = [];
    for (const child of input.items) {
      const childType = child.type ?? defaultType;
      const item = await this.create(userId, {
        projectId: parent.projectId,
        type: childType,
        title: child.title,
        description: child.description ?? null,
        priority: child.priority,
        storyPoints: child.storyPoints ?? null,
        assigneeId: child.assigneeId ?? null,
        parentId: parent.id,
        inheritReporter: true,
      });
      created.push(item);
    }
    return created;
  }

  async update(
    userId: string,
    id: string,
    input: UpdateWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    const workspaceId = getWorkspaceId()!;
    const existing = await this.items.findById(id);
    if (!existing) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      userId,
      'WorkItemWrite',
    );

    const nextType = input.type ?? existing.type;
    const nextParentId =
      input.parentId !== undefined ? input.parentId : existing.parentId;

    if (nextType !== existing.type || nextParentId !== existing.parentId) {
      if (nextType !== existing.type) {
        const children = await this.items.listChildren(existing.id);
        if (children.length > 0 || existing.parentId) {
          const parentStillValid =
            !nextParentId ||
            (await this.items
              .findById(nextParentId)
              .then((p) => (p ? isValidParentType(nextType, p.type) : false)));
          const childrenStillValid = children.every((c) =>
            isValidParentType(c.type, nextType),
          );
          if (!parentStillValid || !childrenStillValid) {
            throw new ConflictError(
              'Cannot change work item type while related items would violate hierarchy.',
            );
          }
        }
      }
      await this.validateParent(
        existing.projectId,
        existing.id,
        nextType,
        nextParentId,
      );
    }

    const statuses = await this.projects.getStatuses(existing.projectId);
    const statusById = new Map(statuses.map((s) => [s.id, s]));
    if (input.statusId && !statusById.has(input.statusId)) {
      throw new ConflictError('Invalid workflow status for this project.');
    }

    // Reporter rule: update touches reporter ONLY when reporterId or inheritReporter is sent.
    let nextReporterId = existing.reporterId;
    let nextReporterInherits = existing.reporterInherits;
    let reporterChanged = false;
    let oldReporterAudit: string | null = null;
    let newReporterAudit: string | null = null;

    if (input.reporterId !== undefined || input.inheritReporter !== undefined) {
      oldReporterAudit = existing.reporterId
        ? existing.reporterId
        : existing.reporterInherits
          ? 'inherit'
          : null;
      if (input.reporterId) {
        await this.ensureReporterIsProjectMember(
          existing.projectId,
          input.reporterId,
        );
        nextReporterId = input.reporterId;
        nextReporterInherits = false;
      } else if (input.inheritReporter === true) {
        nextReporterId = null;
        nextReporterInherits = true;
      } else {
        nextReporterId = null;
        nextReporterInherits = false;
      }
      newReporterAudit = nextReporterId
        ? nextReporterId
        : nextReporterInherits
          ? 'inherit'
          : null;
      reporterChanged = oldReporterAudit !== newReporterAudit;
    }

    const nextDueDate =
      input.dueDate === undefined
        ? existing.dueDate
        : input.dueDate
          ? new Date(input.dueDate)
          : null;

    const updated = await this.items.update(existing.id, {
      type: input.type,
      title: input.title?.trim(),
      description: input.description,
      statusId: input.statusId,
      priority: input.priority,
      storyPoints: input.storyPoints,
      assigneeId: input.assigneeId,
      reporterId: nextReporterId,
      reporterInherits: nextReporterInherits,
      sprintId: input.sprintId,
      parentId: input.parentId,
      dueDate: nextDueDate,
      estimateHours: input.estimateHours,
      actorId: userId,
    });
    if (!updated) throw new NotFoundError('Work item not found.');

    const changes = this.collectChanges(
      existing,
      updated,
      reporterChanged ? { oldValue: oldReporterAudit, newValue: newReporterAudit } : null,
    );

    const statusChanged = existing.statusId !== updated.statusId;
    const assigneeChanged = existing.assigneeId !== updated.assigneeId;

    if (statusChanged) {
      await this.recordStatusMove(
        updated,
        existing.statusId,
        updated.statusId,
        userId,
        statusById,
      );
    }

    const fromStatus = statusById.get(existing.statusId);
    const toStatus = statusById.get(updated.statusId);
    const payload: WorkItemEventPayload = {
      workspaceId,
      projectId: updated.projectId,
      workItemId: updated.id,
      workItemKey: updated.key,
      workItemTitle: updated.title,
      actorId: userId,
      assigneeId: updated.assigneeId,
      previousAssigneeId: existing.assigneeId,
      fromStatusId: existing.statusId,
      toStatusId: updated.statusId,
      fromStatusName: fromStatus?.name ?? null,
      toStatusName: toStatus?.name ?? null,
      changes,
    };

    if (changes.length > 0) {
      await this.events.emitAsync(WORK_ITEM_EVENTS.updated, payload);
    }
    if (statusChanged) {
      await this.events.emitAsync(WORK_ITEM_EVENTS.statusChanged, payload);
    }
    if (assigneeChanged && updated.assigneeId) {
      await this.events.emitAsync(WORK_ITEM_EVENTS.assigned, payload);
    }

    return this.toDetail(updated);
  }

  async move(
    userId: string,
    id: string,
    input: MoveWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    const workspaceId = getWorkspaceId()!;
    const existing = await this.items.findById(id);
    if (!existing) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      userId,
      'WorkItemWrite',
    );

    const statuses = await this.projects.getStatuses(existing.projectId);
    const statusById = new Map(statuses.map((s) => [s.id, s]));
    const target = statusById.get(input.statusId);
    if (!target) {
      throw new ConflictError('Invalid workflow status for this project.');
    }

    if (target.wipLimit !== null && input.statusId !== existing.statusId) {
      const currentCount = await this.items.countNonArchivedInStatus(
        existing.projectId,
        target.id,
        existing.sprintId,
        existing.id,
      );
      if (currentCount >= target.wipLimit) {
        throw new ConflictError(
          `WIP limit of ${target.wipLimit} reached for column '${target.name}'`,
        );
      }
    }

    const updated = await this.items.update(existing.id, {
      statusId: input.statusId,
      order: input.order,
      actorId: userId,
    });
    if (!updated) throw new NotFoundError('Work item not found.');

    if (existing.statusId !== updated.statusId) {
      await this.recordStatusMove(
        updated,
        existing.statusId,
        updated.statusId,
        userId,
        statusById,
      );
      const fromStatus = statusById.get(existing.statusId);
      await this.events.emitAsync(WORK_ITEM_EVENTS.statusChanged, {
        workspaceId,
        projectId: updated.projectId,
        workItemId: updated.id,
        workItemKey: updated.key,
        workItemTitle: updated.title,
        actorId: userId,
        assigneeId: updated.assigneeId,
        fromStatusId: existing.statusId,
        toStatusId: updated.statusId,
        fromStatusName: fromStatus?.name ?? null,
        toStatusName: target.name,
        changes: [
          {
            field: 'Status',
            oldValue: existing.statusId,
            newValue: updated.statusId,
          },
        ],
      } satisfies WorkItemEventPayload);
    }

    return this.toDetail(updated);
  }

  /** System-initiated status update (e.g. GitLab/Jenkins `#close`, `#wip` directive). */
  async setStatusSystem(id: string, statusId: string): Promise<void> {
    const workspaceId = getWorkspaceId()!;
    const existing = await this.items.findById(id);
    if (!existing || existing.statusId === statusId) return;
    const statuses = await this.projects.getStatuses(existing.projectId);
    const statusById = new Map(statuses.map((s) => [s.id, s]));
    const target = statusById.get(statusId);
    if (!target) return;

    const updated = await this.items.update(existing.id, {
      statusId,
      actorId: 'system',
    });
    if (!updated) return;

    await this.recordStatusMove(
      updated,
      existing.statusId,
      updated.statusId,
      'system',
      statusById,
    );
    const fromStatus = statusById.get(existing.statusId);
    await this.events.emitAsync(WORK_ITEM_EVENTS.statusChanged, {
      workspaceId,
      projectId: updated.projectId,
      workItemId: updated.id,
      workItemKey: updated.key,
      workItemTitle: updated.title,
      actorId: 'system',
      assigneeId: updated.assigneeId,
      fromStatusId: existing.statusId,
      toStatusId: updated.statusId,
      fromStatusName: fromStatus?.name ?? null,
      toStatusName: target.name,
      changes: [
        {
          field: 'Status',
          oldValue: existing.statusId,
          newValue: updated.statusId,
        },
      ],
    } satisfies WorkItemEventPayload);
  }

  async reparent(
    userId: string,
    id: string,
    input: ReparentWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.update(userId, id, { parentId: input.parentId });
  }

  async assign(
    userId: string,
    id: string,
    input: AssignWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.update(userId, id, { assigneeId: input.assigneeId });
  }

  async autoAssign(userId: string, id: string): Promise<WorkItemDetailDto> {
    const existing = await this.items.findById(id);
    if (!existing) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      userId,
      'WorkItemWrite',
    );

    const memberIds = await this.projects.getProjectMemberIds(
      existing.projectId,
    );
    if (memberIds.length === 0) {
      throw new ConflictError('No project members available for auto-assignment.');
    }
    const inProgressIds = await this.projects.getStatusIdsByCategory(
      existing.projectId,
      'InProgress',
    );
    const counts = await this.items.countInProgressByAssignee(
      existing.projectId,
      inProgressIds,
    );

    const chosen = [...memberIds].sort((a, b) => {
      const diff = (counts.get(a) ?? 0) - (counts.get(b) ?? 0);
      return diff !== 0 ? diff : a.localeCompare(b);
    })[0];

    return this.update(userId, id, { assigneeId: chosen });
  }

  async setLabels(
    userId: string,
    id: string,
    input: SetWorkItemLabelsInput,
  ): Promise<WorkItemDetailDto> {
    const existing = await this.items.findById(id);
    if (!existing) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      userId,
      'WorkItemWrite',
    );

    const projectLabels = await this.projects.getLabels(existing.projectId);
    const validIds = new Set(projectLabels.map((l) => l.id));
    const cleaned = Array.from(
      new Set(input.labelIds.filter((lid) => validIds.has(lid))),
    );

    const updated = await this.items.update(existing.id, {
      labelIds: cleaned,
      actorId: userId,
    });
    if (!updated) throw new NotFoundError('Work item not found.');
    return this.toDetail(updated);
  }

  async archive(userId: string, id: string): Promise<WorkItemDetailDto> {
    const workspaceId = getWorkspaceId()!;
    const existing = await this.items.findById(id);
    if (!existing) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      userId,
      'WorkItemWrite',
    );

    const children = await this.items.listChildren(existing.id);
    if (children.length > 0) {
      const doneIds = new Set(
        await this.projects.getStatusIdsByCategory(existing.projectId, 'Done'),
      );
      const hasUnfinished = children.some(
        (c) => !c.isArchived && !doneIds.has(c.statusId),
      );
      if (hasUnfinished) {
        throw new ConflictError(
          'Cannot archive a work item while it has unfinished children.',
        );
      }
    }

    const updated = await this.items.update(existing.id, {
      isArchived: true,
      archivedAt: new Date(),
      actorId: userId,
    });
    if (!updated) throw new NotFoundError('Work item not found.');

    await this.events.emitAsync(WORK_ITEM_EVENTS.archived, {
      workspaceId,
      projectId: updated.projectId,
      workItemId: updated.id,
      workItemKey: updated.key,
      workItemTitle: updated.title,
      actorId: userId,
    } satisfies WorkItemEventPayload);

    return this.toDetail(updated);
  }

  async unarchive(userId: string, id: string): Promise<WorkItemDetailDto> {
    const workspaceId = getWorkspaceId()!;
    const existing = await this.items.findById(id);
    if (!existing) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      userId,
      'WorkItemWrite',
    );

    const updated = await this.items.update(existing.id, {
      isArchived: false,
      archivedAt: null,
      actorId: userId,
    });
    if (!updated) throw new NotFoundError('Work item not found.');

    await this.events.emitAsync(WORK_ITEM_EVENTS.unarchived, {
      workspaceId,
      projectId: updated.projectId,
      workItemId: updated.id,
      workItemKey: updated.key,
      workItemTitle: updated.title,
      actorId: userId,
    } satisfies WorkItemEventPayload);

    return this.toDetail(updated);
  }

  async remove(userId: string, id: string): Promise<void> {
    const workspaceId = getWorkspaceId()!;
    const existing = await this.items.findById(id);
    if (!existing) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      existing.projectId,
      userId,
      'WorkItemDelete',
    );

    if ((await this.items.countChildren(existing.id)) > 0) {
      throw new ConflictError(
        'Cannot delete a work item that has children. Delete or reparent them first.',
      );
    }

    await this.items.softDelete(existing.id, userId, new Date());
    await this.events.emitAsync(WORK_ITEM_EVENTS.deleted, {
      workspaceId,
      projectId: existing.projectId,
      workItemId: existing.id,
      workItemKey: existing.key,
      workItemTitle: existing.title,
      actorId: userId,
    } satisfies WorkItemEventPayload);
  }

  private async recordStatusMove(
    item: WorkItem,
    fromStatusId: string,
    toStatusId: string,
    actorId: string,
    statusById: Map<
      string,
      { id: string; name: string; category: 'ToDo' | 'InProgress' | 'Done' }
    >,
  ): Promise<void> {
    const now = new Date();
    await this.transitions.record({
      id: uuidv7(),
      workItemId: item.id,
      projectId: item.projectId,
      fromStatusId,
      toStatusId,
      changedById: actorId,
      changedAt: now,
    });
    const from = statusById.get(fromStatusId);
    const to = statusById.get(toStatusId);
    if (from && to && isReopenTransition(from, to)) {
      await this.reopens.record({
        id: uuidv7(),
        workItemId: item.id,
        projectId: item.projectId,
        fromStatusId: from.id,
        toStatusId: to.id,
        fromStatusName: from.name,
        toStatusName: to.name,
        reopenedByUserId: actorId,
        reopenedAt: now,
      });
    }
  }

  private collectChanges(
    before: WorkItem,
    after: WorkItem,
    reporterDiff: { oldValue: string | null; newValue: string | null } | null,
  ): FieldChange[] {
    const changes: FieldChange[] = [];
    const check = (
      field: string,
      oldVal: string | number | Date | null,
      newVal: string | number | Date | null,
    ) => {
      const a =
        oldVal instanceof Date
          ? oldVal.toISOString()
          : oldVal === null
            ? null
            : String(oldVal);
      const b =
        newVal instanceof Date
          ? newVal.toISOString()
          : newVal === null
            ? null
            : String(newVal);
      if (a !== b) changes.push({ field, oldValue: a, newValue: b });
    };
    check('Title', before.title, after.title);
    check('Description', before.description, after.description);
    check('Type', before.type, after.type);
    check('Status', before.statusId, after.statusId);
    check('Priority', before.priority, after.priority);
    check('StoryPoints', before.storyPoints, after.storyPoints);
    check('Assignee', before.assigneeId, after.assigneeId);
    check('Sprint', before.sprintId, after.sprintId);
    check('Parent', before.parentId, after.parentId);
    check('DueDate', before.dueDate, after.dueDate);
    check('EstimateHours', before.estimateHours, after.estimateHours);
    if (reporterDiff) {
      changes.push({
        field: 'Reporter',
        oldValue: reporterDiff.oldValue,
        newValue: reporterDiff.newValue,
      });
    }
    return changes;
  }
}
