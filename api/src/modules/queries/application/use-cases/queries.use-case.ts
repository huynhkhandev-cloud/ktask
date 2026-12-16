import { Inject, Injectable } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';
import type {
  AdHocQueryInput,
  CreateDashboardWidgetInput,
  CreateReportInput,
  CreateSavedQueryInput,
  DashboardWidgetDto,
  QueryDefinition,
  QueryGroupBucketDto,
  QueryPresetDto,
  QueryRunResultDto,
  ReportDto,
  SavedQueryDto,
  UpdateReportInput,
  UpdateSavedQueryInput,
} from '@ktask/contracts';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import { IdentityFacade } from '../../../identity';
import { ProjectsFacade } from '../../../projects';
import {
  type TimeLog,
  type WorkItem,
  WorkItemsFacade,
} from '../../../work-items';
import type {
  DashboardWidget,
  Report,
  SavedQuery,
} from '../../domain/queries.entity';
import {
  buildQueryPresets,
  evaluateCondition,
  isoMonthKey,
  isoWeekKey,
  validateAndNormalizeQuery,
} from '../../domain/query-translator.policy';
import {
  DASHBOARD_WIDGET_REPOSITORY,
  type DashboardWidgetRepository,
  REPORT_REPOSITORY,
  type ReportRepository,
  SAVED_QUERY_REPOSITORY,
  type SavedQueryRepository,
} from '../ports/queries.repositories';

@Injectable()
export class QueriesUseCase {
  constructor(
    @Inject(SAVED_QUERY_REPOSITORY)
    private readonly savedQueries: SavedQueryRepository,
    @Inject(DASHBOARD_WIDGET_REPOSITORY)
    private readonly widgets: DashboardWidgetRepository,
    @Inject(REPORT_REPOSITORY) private readonly reports: ReportRepository,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly identity: IdentityFacade,
  ) {}

  listPresets(): QueryPresetDto[] {
    return buildQueryPresets();
  }

  async runAdHocQuery(
    actorId: string,
    input: AdHocQueryInput,
  ): Promise<QueryRunResultDto> {
    const projectIds = await this.resolveScopedProjectIds(
      actorId,
      input.projectId ?? null,
    );
    return this.executeDefinition(
      actorId,
      projectIds,
      input.definition,
      input.page,
      input.pageSize,
    );
  }

  async listSavedQueries(
    actorId: string,
    projectId?: string,
  ): Promise<SavedQueryDto[]> {
    if (projectId) {
      await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    }
    const list = await this.savedQueries.listAccessible(
      actorId,
      projectId ?? null,
    );
    return list.map((q) => this.toSavedQueryDto(q));
  }

  async createSavedQuery(
    actorId: string,
    input: CreateSavedQueryInput,
  ): Promise<SavedQueryDto> {
    this.validateDefinitionOrThrow(input.definition, actorId);
    if (input.projectId) {
      await this.projects.ensurePermission(
        input.projectId,
        actorId,
        input.scope === 'Project' ? 'WorkItemWrite' : 'ProjectRead',
      );
    }
    const created = await this.savedQueries.create({
      id: uuidv7(),
      projectId: input.projectId ?? null,
      name: input.name,
      description: input.description ?? null,
      scope: input.scope,
      ownerId: actorId,
      definition: input.definition,
    });
    return this.toSavedQueryDto(created);
  }

  async updateSavedQuery(
    actorId: string,
    id: string,
    input: UpdateSavedQueryInput,
  ): Promise<SavedQueryDto> {
    const existing = await this.savedQueries.findById(id);
    if (!existing) throw new NotFoundError('Saved query not found.');
    if (existing.scope === 'Personal' && existing.ownerId !== actorId) {
      throw new ForbiddenError('Only the owner can edit this saved query.');
    }
    if (existing.scope === 'Project' && existing.projectId) {
      await this.projects.ensurePermission(
        existing.projectId,
        actorId,
        'WorkItemWrite',
      );
    }
    if (input.definition) {
      this.validateDefinitionOrThrow(input.definition, actorId);
    }
    const updated = await this.savedQueries.update(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.scope !== undefined ? { scope: input.scope } : {}),
      ...(input.definition !== undefined
        ? { definition: input.definition }
        : {}),
    });
    if (!updated) throw new NotFoundError('Saved query not found.');
    return this.toSavedQueryDto(updated);
  }

  async deleteSavedQuery(actorId: string, id: string): Promise<void> {
    const existing = await this.savedQueries.findById(id);
    if (!existing) throw new NotFoundError('Saved query not found.');
    if (existing.scope === 'Personal' && existing.ownerId !== actorId) {
      throw new ForbiddenError('Only the owner can edit this saved query.');
    }
    if (existing.scope === 'Project' && existing.projectId) {
      await this.projects.ensurePermission(
        existing.projectId,
        actorId,
        'WorkItemWrite',
      );
    }
    await this.savedQueries.softDelete(id);
  }

  async runSavedQuery(
    actorId: string,
    id: string,
    page = 1,
    pageSize = 50,
  ): Promise<QueryRunResultDto> {
    const existing = await this.savedQueries.findById(id);
    if (!existing) throw new NotFoundError('Saved query not found.');
    if (existing.scope === 'Personal' && existing.ownerId !== actorId) {
      throw new ForbiddenError('Only the owner can access this saved query.');
    }
    const projectIds = await this.resolveScopedProjectIds(
      actorId,
      existing.projectId,
    );
    return this.executeDefinition(
      actorId,
      projectIds,
      existing.definition,
      page,
      pageSize,
    );
  }

  // ---- Dashboard widgets ----

  async listDashboardWidgets(
    actorId: string,
    projectId?: string,
  ): Promise<DashboardWidgetDto[]> {
    const list = await this.widgets.listForUser(actorId, projectId ?? null);
    const out: DashboardWidgetDto[] = [];
    for (const w of list) {
      const sq = await this.savedQueries.findById(w.savedQueryId);
      out.push(this.toWidgetDto(w, sq?.name ?? w.title));
    }
    return out;
  }

  async createDashboardWidget(
    actorId: string,
    input: CreateDashboardWidgetInput,
  ): Promise<DashboardWidgetDto> {
    const sq = await this.savedQueries.findById(input.savedQueryId);
    if (!sq) throw new NotFoundError('Saved query not found.');
    if (sq.scope === 'Personal' && sq.ownerId !== actorId) {
      throw new ForbiddenError('Cannot pin another user’s personal query.');
    }
    const projectId = input.projectId ?? sq.projectId ?? null;
    if (input.scope === 'Project' && projectId) {
      await this.projects.ensurePermission(
        projectId,
        actorId,
        'DashboardPinManage',
      );
    }
    const created = await this.widgets.create({
      id: uuidv7(),
      savedQueryId: sq.id,
      projectId,
      title: input.title?.trim() || sq.name,
      scope: input.scope,
      ownerId: actorId,
      chartType: input.chartType,
      order: input.order,
    });
    return this.toWidgetDto(created, sq.name);
  }

  async deleteDashboardWidget(actorId: string, id: string): Promise<void> {
    const existing = await this.widgets.findById(id);
    if (!existing) throw new NotFoundError('Dashboard widget not found.');
    if (existing.ownerId !== actorId) {
      throw new ForbiddenError(
        'You can only remove your own dashboard widgets.',
      );
    }
    await this.widgets.delete(id);
  }

  // ---- Reports ----

  async listReports(
    actorId: string,
    projectId?: string,
  ): Promise<ReportDto[]> {
    if (projectId) {
      await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    }
    const list = await this.reports.list(projectId ?? null);
    return list.map((r) => this.toReportDto(r));
  }

  async getReport(actorId: string, id: string): Promise<ReportDto> {
    const report = await this.reports.findById(id);
    if (!report) throw new NotFoundError('Report not found.');
    if (report.projectId) {
      await this.projects.ensurePermission(
        report.projectId,
        actorId,
        'ProjectRead',
      );
    }
    return this.toReportDto(report);
  }

  async createReport(
    actorId: string,
    input: CreateReportInput,
  ): Promise<ReportDto> {
    if (input.projectId) {
      await this.projects.ensurePermission(
        input.projectId,
        actorId,
        'ReportManage',
      );
    }
    const created = await this.reports.create({
      id: uuidv7(),
      projectId: input.projectId ?? null,
      name: input.name,
      description: input.description ?? null,
      ownerId: actorId,
      panels: input.panels.map((p) => ({
        id: p.id || uuidv7(),
        savedQueryId: p.savedQueryId,
        title: p.title,
        chartType: p.chartType,
        width: p.width,
      })),
    });
    return this.toReportDto(created);
  }

  async updateReport(
    actorId: string,
    id: string,
    input: UpdateReportInput,
  ): Promise<ReportDto> {
    const existing = await this.reports.findById(id);
    if (!existing) throw new NotFoundError('Report not found.');
    if (existing.projectId) {
      await this.projects.ensurePermission(
        existing.projectId,
        actorId,
        'ReportManage',
      );
    }
    const updated = await this.reports.update(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.panels !== undefined
        ? {
            panels: input.panels.map((p) => ({
              id: p.id || uuidv7(),
              savedQueryId: p.savedQueryId,
              title: p.title,
              chartType: p.chartType,
              width: p.width,
            })),
          }
        : {}),
    });
    if (!updated) throw new NotFoundError('Report not found.');
    return this.toReportDto(updated);
  }

  async deleteReport(actorId: string, id: string): Promise<void> {
    const existing = await this.reports.findById(id);
    if (!existing) throw new NotFoundError('Report not found.');
    if (existing.projectId) {
      await this.projects.ensurePermission(
        existing.projectId,
        actorId,
        'ReportManage',
      );
    }
    await this.reports.softDelete(id);
  }

  // ---- Query Engine ----

  private validateDefinitionOrThrow(
    definition: QueryDefinition,
    actorId: string,
  ) {
    try {
      return validateAndNormalizeQuery(definition, actorId);
    } catch (err) {
      throw new BadRequestError(
        err instanceof Error ? err.message : 'Invalid query definition.',
      );
    }
  }

  private async resolveScopedProjectIds(
    actorId: string,
    projectId: string | null,
  ): Promise<string[]> {
    if (projectId) {
      await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
      return [projectId];
    }
    return this.projects.getUserProjectIds(actorId);
  }

  private async executeDefinition(
    actorId: string,
    projectIds: readonly string[],
    definition: QueryDefinition,
    page: number,
    pageSize: number,
  ): Promise<QueryRunResultDto> {
    const plan = this.validateDefinitionOrThrow(definition, actorId);
    if (projectIds.length === 0) {
      return {
        items: [],
        total: 0,
        page,
        pageSize,
        groups: [],
        groupByAxis: plan.groupAxis,
      };
    }

    const now = new Date();
    const rawItems = await this.workItems.listAllForProjects(projectIds, {
      includeArchived: plan.includeArchived,
    });

    const needsTimeLogs =
      plan.timeLogConditions.length > 0 || plan.groupAxis === 'timeLog';
    const timeLogs = needsTimeLogs
      ? await this.workItems.listTimeLogsForWorkItems(rawItems.map((i) => i.id))
      : [];
    const logsByItem = new Map<string, TimeLog[]>();
    for (const log of timeLogs) {
      const list = logsByItem.get(log.workItemId) ?? [];
      list.push(log);
      logsByItem.set(log.workItemId, list);
    }

    const matchedItems = rawItems.filter((item) => {
      const wiResults = plan.workItemConditions.map((cond) =>
        evaluateCondition(
          this.readWorkItemField(item, cond.canonicalField),
          cond,
          now,
        ),
      );
      const itemLogs = logsByItem.get(item.id) ?? [];
      const tlResults = plan.timeLogConditions.map((cond) =>
        itemLogs.some((log) =>
          evaluateCondition(
            this.readTimeLogField(log, cond.canonicalField),
            cond,
            now,
          ),
        ),
      );
      const all = [...wiResults, ...tlResults];
      if (all.length === 0) return true;
      return plan.match === 'all' ? all.every(Boolean) : all.some(Boolean);
    });

    // Sort
    if (plan.sort.length > 0) {
      matchedItems.sort((a, b) => {
        for (const s of plan.sort) {
          const av = this.readWorkItemField(a, s.field);
          const bv = this.readWorkItemField(b, s.field);
          const cmp = this.compareValues(av, bv);
          if (cmp !== 0) return s.direction === 'asc' ? cmp : -cmp;
        }
        return 0;
      });
    }

    // Resolve status & user labels
    const statusMap = new Map<string, string>();
    for (const pid of projectIds) {
      const statuses = await this.projects.getStatuses(pid);
      for (const st of statuses) statusMap.set(st.id, st.name);
    }
    const userIds = new Set<string>();
    for (const item of matchedItems) {
      if (item.assigneeId) userIds.add(item.assigneeId);
      if (item.reporterId) userIds.add(item.reporterId);
    }
    for (const log of timeLogs) userIds.add(log.userId);
    const users =
      userIds.size > 0
        ? await this.identity.findUsersByIds(Array.from(userIds))
        : [];
    const userMap = new Map(users.map((u) => [u.id, u.displayName]));

    // Group aggregation (1D or 2D)
    const groups = this.buildGroups(
      plan.groupAxis,
      plan.primaryGroupField,
      plan.secondaryGroupField,
      matchedItems,
      timeLogs.filter((l) => {
        if (!matchedItems.some((wi) => wi.id === l.workItemId)) return false;
        if (plan.timeLogConditions.length === 0) return true;
        return plan.timeLogConditions.every((cond) =>
          evaluateCondition(
            this.readTimeLogField(l, cond.canonicalField),
            cond,
            now,
          ),
        );
      }),
      statusMap,
      userMap,
    );

    const start = (page - 1) * pageSize;
    const paged = matchedItems.slice(start, start + pageSize);

    return {
      items: paged.map((i) => ({
        id: i.id,
        projectId: i.projectId,
        key: i.key,
        type: i.type,
        title: i.title,
        statusId: i.statusId,
        statusName: statusMap.get(i.statusId) ?? i.statusId,
        priority: i.priority,
        storyPoints: i.storyPoints,
        estimateHours: i.estimateHours,
        spentHours: i.spentHours,
        assigneeId: i.assigneeId,
        assigneeName: i.assigneeId ? (userMap.get(i.assigneeId) ?? null) : null,
        dueDate: i.dueDate?.toISOString() ?? null,
        createdAt: i.createdAt.toISOString(),
      })),
      total: matchedItems.length,
      page,
      pageSize,
      groups,
      groupByAxis: plan.groupAxis,
    };
  }

  private buildGroups(
    axis: 'workItem' | 'timeLog' | null,
    primaryField: string | null,
    secondaryField: string | null,
    items: readonly WorkItem[],
    logs: readonly TimeLog[],
    statusMap: Map<string, string>,
    userMap: Map<string, string>,
  ): QueryGroupBucketDto[] {
    if (!axis || !primaryField) return [];

    const labelFor = (field: string, key: string): string => {
      if (key === '__none__') return 'Unassigned / None';
      if (field === 'statusId') return statusMap.get(key) ?? key;
      if (field === 'assigneeId' || field === 'reporterId' || field === 'userId') {
        return userMap.get(key) ?? key;
      }
      return key;
    };

    const buckets = new Map<
      string,
      {
        count: number;
        value: number;
        sec: Map<string, { count: number; value: number }>;
      }
    >();

    const add = (pKey: string, sKey: string | null, weight: number) => {
      let b = buckets.get(pKey);
      if (!b) {
        b = { count: 0, value: 0, sec: new Map() };
        buckets.set(pKey, b);
      }
      b.count += 1;
      b.value = Number((b.value + weight).toFixed(2));
      if (sKey !== null) {
        const cur = b.sec.get(sKey) ?? { count: 0, value: 0 };
        cur.count += 1;
        cur.value = Number((cur.value + weight).toFixed(2));
        b.sec.set(sKey, cur);
      }
    };

    const keyOf = (raw: unknown): string => {
      if (typeof raw === 'string') return raw || '__none__';
      if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
      if (raw instanceof Date) return raw.toISOString();
      return '__none__';
    };

    if (axis === 'workItem') {
      for (const item of items) {
        const pKey = keyOf(this.readWorkItemField(item, primaryField));
        const sKey = secondaryField
          ? keyOf(this.readWorkItemField(item, secondaryField))
          : null;
        add(pKey, sKey, 1);
      }
    } else {
      for (const log of logs) {
        const pKey = keyOf(this.readTimeLogField(log, primaryField));
        const sKey = secondaryField
          ? keyOf(this.readTimeLogField(log, secondaryField))
          : null;
        add(pKey, sKey, log.hours);
      }
    }

    return Array.from(buckets.entries()).map(([key, b]) => ({
      key,
      label: labelFor(primaryField, key),
      count: b.count,
      value: b.value,
      ...(secondaryField
        ? {
            secondary: Array.from(b.sec.entries()).map(([sk, sv]) => ({
              key: sk,
              label: labelFor(secondaryField, sk),
              count: sv.count,
              value: sv.value,
            })),
          }
        : {}),
    }));
  }

  private readWorkItemField(item: WorkItem, field: string): unknown {
    return (item as unknown as Record<string, unknown>)[field];
  }

  private readTimeLogField(log: TimeLog, field: string): unknown {
    if (field === 'loggedWeek') return isoWeekKey(log.loggedAt);
    if (field === 'loggedMonth') return isoMonthKey(log.loggedAt);
    return (log as unknown as Record<string, unknown>)[field];
  }

  private compareValues(a: unknown, b: unknown): number {
    if (a === b) return 0;
    if (a === null || a === undefined) return -1;
    if (b === null || b === undefined) return 1;
    if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    const as = typeof a === 'string' || typeof a === 'boolean' ? String(a) : '';
    const bs = typeof b === 'string' || typeof b === 'boolean' ? String(b) : '';
    return as.localeCompare(bs);
  }

  private toSavedQueryDto(q: SavedQuery): SavedQueryDto {
    return {
      id: q.id,
      projectId: q.projectId,
      name: q.name,
      description: q.description,
      scope: q.scope,
      ownerId: q.ownerId,
      definition: q.definition,
      createdAt: q.createdAt.toISOString(),
      updatedAt: q.updatedAt.toISOString(),
    };
  }

  private toWidgetDto(
    w: DashboardWidget,
    savedQueryName: string,
  ): DashboardWidgetDto {
    return {
      id: w.id,
      savedQueryId: w.savedQueryId,
      savedQueryName,
      projectId: w.projectId,
      title: w.title,
      scope: w.scope,
      ownerId: w.ownerId,
      chartType: w.chartType,
      order: w.order,
      createdAt: w.createdAt.toISOString(),
    };
  }

  private toReportDto(r: Report): ReportDto {
    return {
      id: r.id,
      projectId: r.projectId,
      name: r.name,
      description: r.description,
      ownerId: r.ownerId,
      panels: r.panels.map((p) => ({ ...p })),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
