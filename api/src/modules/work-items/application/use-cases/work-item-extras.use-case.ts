import { Inject, Injectable } from '@nestjs/common';
import type {
  AnyWorkItemType,
  CreateTimeLogInput,
  CreateWorkItemLinkInput,
  ListProjectTimeLogsQuery,
  SaveWorkItemTemplateInput,
  TimeLogDto,
  UpdateTimeLogInput,
  WorkItemLinkDto,
  WorkItemTemplateDto,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import { UnitOfWork } from '../../../../core/database/unit-of-work';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import { IdentityFacade } from '../../../identity';
import { ProjectsFacade } from '../../../projects';
import { DEFAULT_WORK_ITEM_TEMPLATES } from '../../domain/work-item-hierarchy.policy';
import {
  TIME_LOG_REPOSITORY,
  type TimeLogRepository,
  WORK_ITEM_LINK_REPOSITORY,
  WORK_ITEM_REPOSITORY,
  WORK_ITEM_TEMPLATE_REPOSITORY,
  type WorkItemLinkRepository,
  type WorkItemRepository,
  type WorkItemTemplateRepository,
} from '../ports/work-items.repositories';

@Injectable()
export class WorkItemExtrasUseCase {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY) private readonly items: WorkItemRepository,
    @Inject(WORK_ITEM_LINK_REPOSITORY)
    private readonly links: WorkItemLinkRepository,
    @Inject(TIME_LOG_REPOSITORY) private readonly timeLogs: TimeLogRepository,
    @Inject(WORK_ITEM_TEMPLATE_REPOSITORY)
    private readonly templates: WorkItemTemplateRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly projects: ProjectsFacade,
    private readonly identity: IdentityFacade,
    private readonly uow: UnitOfWork,
  ) {}

  // --- Links ---

  async listLinks(
    userId: string,
    workItemId: string,
  ): Promise<WorkItemLinkDto[]> {
    const item = await this.items.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, userId, 'ProjectRead');
    const raw = await this.links.listForWorkItem(workItemId);
    return this.hydrateLinks(raw);
  }

  async listProjectLinks(
    userId: string,
    projectId: string,
  ): Promise<WorkItemLinkDto[]> {
    await this.projects.ensurePermission(projectId, userId, 'ProjectRead');
    const projectItems = await this.items.listAllForProjects([projectId], {
      includeArchived: false,
    });
    const raw = await this.links.listForWorkItemIds(
      projectItems.map((i) => i.id),
    );
    return this.hydrateLinks(raw);
  }

  async addLink(
    userId: string,
    sourceId: string,
    input: CreateWorkItemLinkInput,
  ): Promise<WorkItemLinkDto> {
    if (sourceId === input.targetId) {
      throw new ConflictError('A work item cannot be linked to itself.');
    }
    const source = await this.items.findById(sourceId);
    if (!source) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      source.projectId,
      userId,
      'WorkItemWrite',
    );
    const target = await this.items.findById(input.targetId);
    if (!target) throw new NotFoundError('Target work item not found.');
    await this.projects.ensurePermission(
      target.projectId,
      userId,
      'ProjectRead',
    );

    const created = await this.links.create({
      id: uuidv7(),
      sourceId: source.id,
      targetId: target.id,
      linkType: input.linkType,
      actorId: userId,
    });
    return {
      id: created.id,
      sourceId: source.id,
      sourceKey: source.key,
      sourceTitle: source.title,
      targetId: target.id,
      targetKey: target.key,
      targetTitle: target.title,
      linkType: created.linkType,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async removeLink(
    userId: string,
    workItemId: string,
    linkId: string,
  ): Promise<void> {
    const item = await this.items.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      userId,
      'WorkItemWrite',
    );
    const deleted = await this.links.delete(linkId, workItemId);
    if (!deleted) throw new NotFoundError('Link not found.');
  }

  private async hydrateLinks(
    raw: Awaited<ReturnType<WorkItemLinkRepository['listForWorkItem']>>,
  ): Promise<WorkItemLinkDto[]> {
    if (raw.length === 0) return [];
    const itemIds = Array.from(
      new Set(raw.flatMap((l) => [l.sourceId, l.targetId])),
    );
    const loaded = await this.items.findByIds(itemIds);
    const byId = new Map(loaded.map((i) => [i.id, i]));
    const out: WorkItemLinkDto[] = [];
    for (const l of raw) {
      const s = byId.get(l.sourceId);
      const t = byId.get(l.targetId);
      if (!s || !t) continue;
      out.push({
        id: l.id,
        sourceId: s.id,
        sourceKey: s.key,
        sourceTitle: s.title,
        targetId: t.id,
        targetKey: t.key,
        targetTitle: t.title,
        linkType: l.linkType,
        createdAt: l.createdAt.toISOString(),
      });
    }
    return out;
  }

  // --- Time logs ---

  async listTimeLogs(
    userId: string,
    workItemId: string,
  ): Promise<TimeLogDto[]> {
    const item = await this.items.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, userId, 'ProjectRead');
    const logs = await this.timeLogs.listByWorkItem(workItemId);
    return this.hydrateTimeLogs(logs, new Map([[item.id, item.key]]));
  }

  async listProjectTimeLogs(
    userId: string,
    projectId: string,
    query: ListProjectTimeLogsQuery,
  ): Promise<{ items: TimeLogDto[]; total: number; page: number; pageSize: number }> {
    await this.projects.ensurePermission(projectId, userId, 'ProjectRead');
    const res = await this.timeLogs.listByProject({
      projectId,
      userId: query.userId,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
      page: query.page,
      pageSize: query.pageSize,
    });
    const workItems = await this.items.findByIds(
      Array.from(new Set(res.items.map((l) => l.workItemId))),
    );
    const keyMap = new Map(workItems.map((i) => [i.id, i.key]));
    return {
      items: await this.hydrateTimeLogs(res.items, keyMap),
      total: res.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async logTime(
    userId: string,
    workItemId: string,
    input: CreateTimeLogInput,
  ): Promise<TimeLogDto> {
    const item = await this.items.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      userId,
      'WorkItemWrite',
    );

    const created = await this.uow.withTransaction(async () => {
      const entry = await this.timeLogs.create({
        id: uuidv7(),
        workItemId: item.id,
        projectId: item.projectId,
        userId,
        hours: input.hours,
        description: input.description?.trim() || null,
        loggedAt: input.loggedAt ? new Date(input.loggedAt) : new Date(),
      });
      await this.items.adjustSpentHours(item.id, input.hours);
      return entry;
    });

    const [dto] = await this.hydrateTimeLogs(
      [created],
      new Map([[item.id, item.key]]),
    );
    return dto;
  }

  async updateTimeLog(
    userId: string,
    workItemId: string,
    timeLogId: string,
    input: UpdateTimeLogInput,
  ): Promise<TimeLogDto> {
    const item = await this.items.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      userId,
      'WorkItemWrite',
    );

    const updated = await this.uow.withTransaction(async () => {
      const existing = await this.timeLogs.findById(timeLogId);
      if (!existing || existing.workItemId !== workItemId) {
        throw new NotFoundError('Time log entry not found.');
      }
      if (existing.userId !== userId) {
        throw new ForbiddenError('You can only change your own time entries.');
      }

      const next = await this.timeLogs.update(timeLogId, {
        hours: input.hours,
        description: input.description,
        loggedAt: input.loggedAt ? new Date(input.loggedAt) : undefined,
      });
      if (!next) throw new NotFoundError('Time log entry not found.');

      if (input.hours !== undefined && input.hours !== existing.hours) {
        await this.items.adjustSpentHours(
          workItemId,
          input.hours - existing.hours,
        );
      }
      return next;
    });

    const [dto] = await this.hydrateTimeLogs(
      [updated],
      new Map([[item.id, item.key]]),
    );
    return dto;
  }

  async deleteTimeLog(
    userId: string,
    workItemId: string,
    timeLogId: string,
  ): Promise<void> {
    const item = await this.items.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      userId,
      'WorkItemWrite',
    );

    await this.uow.withTransaction(async () => {
      const existing = await this.timeLogs.findById(timeLogId);
      if (!existing || existing.workItemId !== workItemId) {
        throw new NotFoundError('Time log entry not found.');
      }
      if (existing.userId !== userId) {
        throw new ForbiddenError('You can only change your own time entries.');
      }

      const deleted = await this.timeLogs.delete(timeLogId);
      if (deleted) {
        await this.items.adjustSpentHours(workItemId, -existing.hours);
      }
    });
  }

  private async hydrateTimeLogs(
    logs: Awaited<ReturnType<TimeLogRepository['listByWorkItem']>>,
    keyMap: Map<string, string>,
  ): Promise<TimeLogDto[]> {
    if (logs.length === 0) return [];
    const users = await this.identity.findUsersByIds(
      Array.from(new Set(logs.map((l) => l.userId))),
    );
    const byId = new Map(users.map((u) => [u.id, u]));
    return logs.map((log) => {
      const user = byId.get(log.userId);
      return {
        id: log.id,
        workItemId: log.workItemId,
        workItemKey: keyMap.get(log.workItemId),
        userId: log.userId,
        userDisplayName: user?.displayName ?? 'Unknown',
        userAvatarUrl: user ? this.storage.resolveUrl(user.avatarUrl) : null,
        hours: log.hours,
        description: log.description,
        loggedAt: log.loggedAt.toISOString(),
      };
    });
  }

  // --- Templates ---

  getDefaults(): Record<string, string> {
    return { ...DEFAULT_WORK_ITEM_TEMPLATES };
  }

  async listTemplates(
    userId: string,
    projectId: string,
  ): Promise<WorkItemTemplateDto[]> {
    await this.projects.ensurePermission(projectId, userId, 'ProjectRead');
    const rows = await this.templates.listByProject(projectId);
    return rows.map((t) => ({
      id: t.id,
      projectId: t.projectId,
      type: t.type,
      body: t.body,
      updatedAt: t.updatedAt.toISOString(),
    }));
  }

  async saveTemplate(
    userId: string,
    input: SaveWorkItemTemplateInput,
  ): Promise<WorkItemTemplateDto> {
    await this.projects.ensurePermission(
      input.projectId,
      userId,
      'ProjectSettings',
    );
    const saved = await this.templates.upsert({
      id: uuidv7(),
      projectId: input.projectId,
      type: input.type,
      body: input.body,
      actorId: userId,
      updatedAt: new Date(),
    });
    return {
      id: saved.id,
      projectId: saved.projectId,
      type: saved.type,
      body: saved.body,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async deleteTemplate(
    userId: string,
    projectId: string,
    type: AnyWorkItemType,
  ): Promise<void> {
    await this.projects.ensurePermission(projectId, userId, 'ProjectSettings');
    await this.templates.delete(projectId, type);
  }
}
