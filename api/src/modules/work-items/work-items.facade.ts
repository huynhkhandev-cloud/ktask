import { Inject, Injectable } from '@nestjs/common';
import type {
  BatchCreateChildWorkItemsInput,
  CreateTimeLogInput,
  CreateWorkItemInput,
  CreateWorkItemLinkInput,
  ListWorkItemsQuery,
  MoveWorkItemInput,
  PagedWorkItemsResponse,
  SearchWorkItemsQuery,
  SetWorkItemLabelsInput,
  TimeLogDto,
  UpdateTimeLogInput,
  UpdateWorkItemInput,
  WorkItemDetailDto,
  WorkItemLinkDto,
  WorkItemSummaryDto,
  WorkItemTemplateDto,
} from '@ktask/contracts';
import {
  REOPEN_REPOSITORY,
  type ReopenRepository,
  STATUS_TRANSITION_REPOSITORY,
  type StatusTransitionRepository,
  TIME_LOG_REPOSITORY,
  type TimeLogRepository,
  WORK_ITEM_LINK_REPOSITORY,
  WORK_ITEM_REPOSITORY,
  type WorkItemLinkRepository,
  type WorkItemRepository,
} from './application/ports/work-items.repositories';
import { ReporterResolverService } from './application/use-cases/reporter-resolver.service';
import { WorkItemExtrasUseCase } from './application/use-cases/work-item-extras.use-case';
import { WorkItemsUseCase } from './application/use-cases/work-items.use-case';
import type {
  TimeLog,
  WorkItem,
  WorkItemLink,
  WorkItemReopen,
  WorkItemStatusTransition,
} from './domain/work-item.entity';

/** Public surface of WorkItems for Planning, Collaboration, Queries, Testing, Analytics, Metrics, Integrations, AI, MCP. */
@Injectable()
export class WorkItemsFacade {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY) private readonly items: WorkItemRepository,
    @Inject(WORK_ITEM_LINK_REPOSITORY)
    private readonly links: WorkItemLinkRepository,
    @Inject(TIME_LOG_REPOSITORY) private readonly timeLogs: TimeLogRepository,
    @Inject(STATUS_TRANSITION_REPOSITORY)
    private readonly transitions: StatusTransitionRepository,
    @Inject(REOPEN_REPOSITORY) private readonly reopens: ReopenRepository,
    private readonly reporterResolver: ReporterResolverService,
    private readonly useCase: WorkItemsUseCase,
    private readonly extras: WorkItemExtrasUseCase,
  ) {}

  findById(id: string): Promise<WorkItem | null> {
    return this.items.findById(id);
  }

  findByIds(ids: readonly string[]): Promise<WorkItem[]> {
    return this.items.findByIds(ids);
  }

  findByKey(key: string): Promise<WorkItem | null> {
    return this.items.findByKey(key);
  }

  listAllForProjects(
    projectIds: readonly string[],
    options?: { includeArchived?: boolean },
  ): Promise<WorkItem[]> {
    return this.items.listAllForProjects(projectIds, options);
  }

  listLinksForWorkItems(ids: readonly string[]): Promise<WorkItemLink[]> {
    return this.links.listForWorkItemIds(ids);
  }

  listTimeLogsForWorkItems(
    ids: readonly string[],
    options?: { from?: Date; to?: Date },
  ): Promise<TimeLog[]> {
    return this.timeLogs.listByWorkItemIds(ids, options);
  }

  listTransitionsForWorkItems(
    ids: readonly string[],
  ): Promise<WorkItemStatusTransition[]> {
    return this.transitions.listForWorkItemIds(ids);
  }

  listReopensByProject(
    projectId: string,
    from?: Date,
    to?: Date,
  ): Promise<WorkItemReopen[]> {
    return this.reopens.listByProject(projectId, from, to);
  }

  setSprintForItem(
    workItemId: string,
    sprintId: string | null,
    actorId: string,
  ): Promise<void> {
    return this.items.setSprintForItem(workItemId, sprintId, actorId);
  }

  setStatusSystem(workItemId: string, statusId: string): Promise<void> {
    return this.useCase.setStatusSystem(workItemId, statusId);
  }

  async archiveItemSystem(workItemId: string): Promise<void> {
    await this.items.update(workItemId, {
      isArchived: true,
      archivedAt: new Date(),
      actorId: 'system',
    });
  }

  async resolveNotificationRecipients(
    workItemId: string,
    actorId: string,
  ): Promise<string[]> {
    const item = await this.items.findById(workItemId);
    if (!item) return [];
    const resolved = await this.reporterResolver.resolve(item);
    const set = new Set<string>();
    if (item.assigneeId && item.assigneeId !== actorId) {
      set.add(item.assigneeId);
    }
    if (
      resolved.effectiveReporterId &&
      resolved.effectiveReporterId !== actorId
    ) {
      set.add(resolved.effectiveReporterId);
    }
    return Array.from(set);
  }

  // ---- User-scoped UseCase delegation for MCP & AI ----

  getItemById(actorId: string, id: string): Promise<WorkItemDetailDto> {
    return this.useCase.getById(actorId, id);
  }

  getItemByKey(actorId: string, key: string): Promise<WorkItemDetailDto> {
    return this.useCase.getByKey(actorId, key);
  }

  listProjectItems(
    actorId: string,
    projectId: string,
    query: ListWorkItemsQuery,
  ): Promise<PagedWorkItemsResponse> {
    return this.useCase.listByProject(actorId, projectId, query);
  }

  getMyItems(actorId: string): Promise<WorkItemSummaryDto[]> {
    return this.useCase.getMine(actorId);
  }

  searchItems(
    actorId: string,
    query: SearchWorkItemsQuery,
  ): Promise<WorkItemSummaryDto[]> {
    return this.useCase.search(actorId, query);
  }

  createItem(
    actorId: string,
    input: CreateWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.useCase.create(actorId, input);
  }

  batchCreateChildren(
    actorId: string,
    parentId: string,
    input: BatchCreateChildWorkItemsInput,
  ): Promise<WorkItemDetailDto[]> {
    return this.useCase.batchCreateChildren(actorId, parentId, input);
  }

  updateItem(
    actorId: string,
    id: string,
    input: UpdateWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.useCase.update(actorId, id, input);
  }

  moveItem(
    actorId: string,
    id: string,
    input: MoveWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.useCase.move(actorId, id, input);
  }

  archiveItem(actorId: string, id: string): Promise<WorkItemDetailDto> {
    return this.useCase.archive(actorId, id);
  }

  unarchiveItem(actorId: string, id: string): Promise<WorkItemDetailDto> {
    return this.useCase.unarchive(actorId, id);
  }

  deleteItem(actorId: string, id: string): Promise<void> {
    return this.useCase.remove(actorId, id);
  }

  setItemLabels(
    actorId: string,
    id: string,
    input: SetWorkItemLabelsInput,
  ): Promise<WorkItemDetailDto> {
    return this.useCase.setLabels(actorId, id, input);
  }

  addItemLink(
    actorId: string,
    workItemId: string,
    input: CreateWorkItemLinkInput,
  ): Promise<WorkItemLinkDto> {
    return this.extras.addLink(actorId, workItemId, input);
  }

  removeItemLink(
    actorId: string,
    workItemId: string,
    linkId: string,
  ): Promise<void> {
    return this.extras.removeLink(actorId, workItemId, linkId);
  }

  listItemLinks(
    actorId: string,
    workItemId: string,
  ): Promise<WorkItemLinkDto[]> {
    return this.extras.listLinks(actorId, workItemId);
  }

  listTemplates(
    actorId: string,
    projectId: string,
  ): Promise<WorkItemTemplateDto[]> {
    return this.extras.listTemplates(actorId, projectId);
  }

  listItemTimeLogs(
    actorId: string,
    workItemId: string,
  ): Promise<TimeLogDto[]> {
    return this.extras.listTimeLogs(actorId, workItemId);
  }

  logItemTime(
    actorId: string,
    workItemId: string,
    input: CreateTimeLogInput,
  ): Promise<TimeLogDto> {
    return this.extras.logTime(actorId, workItemId, input);
  }

  updateItemTimeLog(
    actorId: string,
    workItemId: string,
    timeLogId: string,
    input: UpdateTimeLogInput,
  ): Promise<TimeLogDto> {
    return this.extras.updateTimeLog(actorId, workItemId, timeLogId, input);
  }

  deleteItemTimeLog(
    actorId: string,
    workItemId: string,
    timeLogId: string,
  ): Promise<void> {
    return this.extras.deleteTimeLog(actorId, workItemId, timeLogId);
  }
}
