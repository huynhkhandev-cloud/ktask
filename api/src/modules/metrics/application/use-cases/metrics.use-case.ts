import { Inject, Injectable } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';
import type {
  CreateKeyResultInput,
  CreateKpiInput,
  CreateMetricDefinitionInput,
  CreateObjectiveInput,
  KeyResultDto,
  KpiDto,
  MetricDefinitionDto,
  MetricFieldDescriptorDto,
  MetricScope,
  MetricSource,
  MetricSpec,
  MetricTrendPointDto,
  MetricValueDto,
  ObjectiveDto,
  PreviewMetricInput,
  UpdateKeyResultInput,
  UpdateKpiInput,
  UpdateMetricDefinitionInput,
  UpdateObjectiveInput,
  WorkflowStatusCategory,
} from '@ktask/contracts';
import {
  getWorkspaceId,
  getWorkspaceRole,
} from '../../../../core/context/request-context';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { IdentityFacade } from '../../../identity';
import { ProjectsFacade } from '../../../projects';
import { TestingFacade } from '../../../testing';
import {
  type WorkItemStatusTransition,
  WorkItemsFacade,
} from '../../../work-items';
import { BUILT_IN_METRICS } from '../../domain/built-in-metrics.catalog';
import {
  computeKeyResultProgress,
  evaluateKpiStatus,
  evaluateMetricSpec,
  getMetricFieldsForSource,
  type MetricRow,
  usesSensitivePersonFields,
  validateMetricSpec,
} from '../../domain/metric-engine.policy';
import type {
  KpiRecord,
  MetricDefinition,
  ObjectiveRecord,
} from '../../domain/metrics.entity';
import {
  KPI_REPOSITORY,
  type KpiRepository,
  METRIC_DEF_REPOSITORY,
  type MetricDefRepository,
  OBJECTIVE_REPOSITORY,
  type ObjectiveRepository,
} from '../ports/metrics.repositories';

@Injectable()
export class MetricsUseCase {
  constructor(
    @Inject(METRIC_DEF_REPOSITORY) private readonly defs: MetricDefRepository,
    @Inject(KPI_REPOSITORY) private readonly kpis: KpiRepository,
    @Inject(OBJECTIVE_REPOSITORY)
    private readonly objectives: ObjectiveRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly testing: TestingFacade,
    private readonly identity: IdentityFacade,
  ) {}

  getFields(source: MetricSource = 'WorkItems'): MetricFieldDescriptorDto[] {
    return getMetricFieldsForSource(source);
  }

  // ---- Metric Definitions ----

  async listDefinitions(
    scope?: MetricScope,
    scopeId?: string,
  ): Promise<MetricDefinitionDto[]> {
    const workspaceId = getWorkspaceId() ?? '';
    const builtIns = BUILT_IN_METRICS.map((b) => this.builtInToDto(b, workspaceId));
    const custom = (await this.defs.listCustom()).map((d) => this.toDefDto(d));
    const all = [...builtIns, ...custom];
    if (!scope) return all;
    return all.filter(
      (d) =>
        d.isBuiltIn ||
        d.scope === null ||
        (d.scope === scope && (!scopeId || d.scopeId === scopeId)),
    );
  }

  async getDefinition(id: string): Promise<MetricDefinitionDto> {
    const def = await this.resolveDefinition(id);
    if (!def) throw new NotFoundError('Metric definition not found.');
    return def;
  }

  async createDefinition(
    actorId: string,
    input: CreateMetricDefinitionInput,
  ): Promise<MetricDefinitionDto> {
    const err = validateMetricSpec(input.spec);
    if (err) throw new BadRequestError(err);

    const scope = input.scope ?? null;
    if (!scope || scope === 'Workspace' || scope === 'ProjectGroup') {
      this.assertWorkspaceAdmin();
    } else if (scope === 'Project' && input.scopeId) {
      await this.projects.ensurePermission(
        input.scopeId,
        actorId,
        'ProjectSettings',
      );
    }

    const key =
      input.key ??
      input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 60) +
        '_' +
        uuidv7().slice(-4);

    const created = await this.defs.create({
      id: uuidv7(),
      key,
      name: input.name,
      description: input.description ?? null,
      direction: input.direction,
      scope,
      scopeId: input.scopeId ?? null,
      isPublicApiEnabled: input.isPublicApiEnabled,
      spec: input.spec,
    });
    return this.toDefDto(created);
  }

  async updateDefinition(
    actorId: string,
    id: string,
    input: UpdateMetricDefinitionInput,
  ): Promise<MetricDefinitionDto> {
    if (BUILT_IN_METRICS.some((b) => b.id === id)) {
      throw new ForbiddenError('Built-in metrics cannot be edited.');
    }
    const existing = await this.defs.findCustomById(id);
    if (!existing) throw new NotFoundError('Metric definition not found.');
    if (
      !existing.scope ||
      existing.scope === 'Workspace' ||
      existing.scope === 'ProjectGroup'
    ) {
      this.assertWorkspaceAdmin();
    } else if (existing.scope === 'Project' && existing.scopeId) {
      await this.projects.ensurePermission(
        existing.scopeId,
        actorId,
        'ProjectSettings',
      );
    }
    if (input.spec) {
      const err = validateMetricSpec(input.spec);
      if (err) throw new BadRequestError(err);
    }
    const updated = await this.defs.update(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.direction !== undefined ? { direction: input.direction } : {}),
      ...(input.isPublicApiEnabled !== undefined
        ? { isPublicApiEnabled: input.isPublicApiEnabled }
        : {}),
      ...(input.spec !== undefined ? { spec: input.spec } : {}),
    });
    if (!updated) throw new NotFoundError('Metric definition not found.');
    return this.toDefDto(updated);
  }

  async deleteDefinition(actorId: string, id: string): Promise<void> {
    if (BUILT_IN_METRICS.some((b) => b.id === id)) {
      throw new ForbiddenError('Built-in metrics cannot be deleted.');
    }
    const existing = await this.defs.findCustomById(id);
    if (!existing) throw new NotFoundError('Metric definition not found.');
    if (
      !existing.scope ||
      existing.scope === 'Workspace' ||
      existing.scope === 'ProjectGroup'
    ) {
      this.assertWorkspaceAdmin();
    } else if (existing.scope === 'Project' && existing.scopeId) {
      await this.projects.ensurePermission(
        existing.scopeId,
        actorId,
        'ProjectSettings',
      );
    }
    const [usedByKpi, usedByObj] = await Promise.all([
      this.kpis.existsUsingMetric(id),
      this.objectives.existsUsingMetric(id),
    ]);
    if (usedByKpi || usedByObj) {
      throw new ConflictError(
        'This metric is used by an active KPI or Key Result and cannot be deleted.',
      );
    }
    await this.defs.softDelete(id);
  }

  // ---- Metric Evaluation & Trends (single authorized gateway) ----

  async previewMetric(
    actorId: string,
    input: PreviewMetricInput,
  ): Promise<MetricValueDto> {
    const err = validateMetricSpec(input.spec);
    if (err) throw new BadRequestError(err);
    const windowFrom = input.from ? new Date(input.from) : undefined;
    const windowTo = input.to ? new Date(input.to) : undefined;
    return this.evaluateAuthorized(
      actorId,
      input.spec,
      input.scope,
      input.scopeId ?? null,
      { windowFrom, windowTo },
    );
  }

  async evaluateDefinition(
    actorId: string,
    definitionId: string,
    scope: MetricScope = 'Workspace',
    scopeId: string | null = null,
    options?: { windowFrom?: Date; windowTo?: Date },
  ): Promise<MetricValueDto> {
    const def = await this.resolveDefinition(definitionId);
    if (!def) throw new NotFoundError('Metric definition not found.');
    return this.evaluateAuthorized(actorId, def.spec, scope, scopeId, options);
  }

  async evaluateDefinitionTrend(
    actorId: string,
    definitionId: string,
    scope: MetricScope = 'Workspace',
    scopeId: string | null = null,
    periods = 6,
  ): Promise<MetricTrendPointDto[]> {
    const def = await this.resolveDefinition(definitionId);
    if (!def) throw new NotFoundError('Metric definition not found.');
    return this.evaluateTrendAuthorized(
      actorId,
      def.spec,
      scope,
      scopeId,
      Math.min(12, Math.max(2, periods)),
    );
  }

  async evaluateKeyResultTrend(
    actorId: string,
    keyResultId: string,
  ): Promise<MetricTrendPointDto[]> {
    const obj = await this.objectives.findByKeyResultId(keyResultId);
    if (!obj) throw new NotFoundError('Key result not found.');
    const kr = obj.keyResults.find((k) => k.id === keyResultId);
    if (!kr) throw new NotFoundError('Key result not found.');
    const def = await this.resolveDefinition(kr.metricDefinitionId);
    if (!def) throw new NotFoundError('Metric definition not found.');
    return this.evaluateTrendAuthorized(
      actorId,
      def.spec,
      obj.scope,
      obj.scopeId,
      6,
    );
  }

  // ---- KPIs ----

  async listKpis(
    actorId: string,
    scope?: MetricScope,
    scopeId?: string,
  ): Promise<KpiDto[]> {
    const list = await this.kpis.list(scope, scopeId ?? null);
    const out: KpiDto[] = [];
    for (const kpi of list) {
      try {
        out.push(await this.hydrateKpi(actorId, kpi));
      } catch (err) {
        if (err instanceof ForbiddenError) continue;
        throw err;
      }
    }
    return out;
  }

  async createKpi(actorId: string, input: CreateKpiInput): Promise<KpiDto> {
    await this.entitlements.ensureFeature('PerformanceKpis');
    await this.ensureCanManageScope(actorId, input.scope, input.scopeId ?? null);
    const def = await this.resolveDefinition(input.metricDefinitionId);
    if (!def) throw new BadRequestError('Metric definition not found.');
    this.assertMetricCompatibleWithScope(def, input.scope, input.scopeId ?? null);

    const created = await this.kpis.create({
      id: uuidv7(),
      name: input.name,
      description: input.description ?? null,
      metricDefinitionId: def.id,
      scope: input.scope,
      scopeId: input.scopeId ?? null,
      targetValue: input.targetValue,
      warningValue: input.warningValue,
      direction: input.direction,
      reviewPeriod: input.reviewPeriod,
      actorId,
    });
    return this.hydrateKpi(actorId, created);
  }

  async updateKpi(
    actorId: string,
    id: string,
    input: UpdateKpiInput,
  ): Promise<KpiDto> {
    const existing = await this.kpis.findById(id);
    if (!existing) throw new NotFoundError('KPI not found.');
    await this.ensureCanManageScope(actorId, existing.scope, existing.scopeId);
    const updated = await this.kpis.update(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.targetValue !== undefined
        ? { targetValue: input.targetValue }
        : {}),
      ...(input.warningValue !== undefined
        ? { warningValue: input.warningValue }
        : {}),
      ...(input.direction !== undefined ? { direction: input.direction } : {}),
      ...(input.reviewPeriod !== undefined
        ? { reviewPeriod: input.reviewPeriod }
        : {}),
    });
    if (!updated) throw new NotFoundError('KPI not found.');
    return this.hydrateKpi(actorId, updated);
  }

  async deleteKpi(actorId: string, id: string): Promise<void> {
    const existing = await this.kpis.findById(id);
    if (!existing) throw new NotFoundError('KPI not found.');
    await this.ensureCanManageScope(actorId, existing.scope, existing.scopeId);
    await this.kpis.softDelete(id);
  }

  // ---- Objectives & Key Results ----

  async listObjectives(
    actorId: string,
    scope?: MetricScope,
    scopeId?: string,
  ): Promise<ObjectiveDto[]> {
    const list = await this.objectives.list(scope, scopeId ?? null);
    const out: ObjectiveDto[] = [];
    for (const obj of list) {
      try {
        out.push(await this.hydrateObjective(actorId, obj));
      } catch (err) {
        if (err instanceof ForbiddenError) continue;
        throw err;
      }
    }
    return out;
  }

  async createObjective(
    actorId: string,
    input: CreateObjectiveInput,
  ): Promise<ObjectiveDto> {
    await this.entitlements.ensureFeature('PerformanceKpis');
    await this.ensureCanManageScope(actorId, input.scope, input.scopeId ?? null);
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    if (endDate.getTime() <= startDate.getTime()) {
      throw new BadRequestError('Period end date must be after start date.');
    }
    const created = await this.objectives.create({
      id: uuidv7(),
      title: input.title,
      description: input.description ?? null,
      scope: input.scope,
      scopeId: input.scopeId ?? null,
      startDate,
      endDate,
      actorId,
    });
    return this.hydrateObjective(actorId, created);
  }

  async updateObjective(
    actorId: string,
    id: string,
    input: UpdateObjectiveInput,
  ): Promise<ObjectiveDto> {
    const existing = await this.objectives.findById(id);
    if (!existing) throw new NotFoundError('Objective not found.');
    await this.ensureCanManageScope(actorId, existing.scope, existing.scopeId);
    const startDate = input.startDate
      ? new Date(input.startDate)
      : existing.startDate;
    const endDate = input.endDate ? new Date(input.endDate) : existing.endDate;
    if (endDate.getTime() <= startDate.getTime()) {
      throw new BadRequestError('Period end date must be after start date.');
    }
    const updated = await this.objectives.update(id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.startDate !== undefined ? { startDate } : {}),
      ...(input.endDate !== undefined ? { endDate } : {}),
    });
    if (!updated) throw new NotFoundError('Objective not found.');
    return this.hydrateObjective(actorId, updated);
  }

  async deleteObjective(actorId: string, id: string): Promise<void> {
    const existing = await this.objectives.findById(id);
    if (!existing) throw new NotFoundError('Objective not found.');
    await this.ensureCanManageScope(actorId, existing.scope, existing.scopeId);
    await this.objectives.softDelete(id);
  }

  async addKeyResult(
    actorId: string,
    objectiveId: string,
    input: CreateKeyResultInput,
  ): Promise<ObjectiveDto> {
    const obj = await this.objectives.findById(objectiveId);
    if (!obj) throw new NotFoundError('Objective not found.');
    await this.ensureCanManageScope(actorId, obj.scope, obj.scopeId);
    const def = await this.resolveDefinition(input.metricDefinitionId);
    if (!def) throw new BadRequestError('Metric definition not found.');
    this.assertMetricCompatibleWithScope(def, obj.scope, obj.scopeId);

    const updated = await this.objectives.addKeyResult(objectiveId, {
      id: uuidv7(),
      title: input.title,
      metricDefinitionId: def.id,
      startValue: input.startValue,
      targetValue: input.targetValue,
      weight: input.weight,
    });
    if (!updated) throw new NotFoundError('Objective not found.');
    return this.hydrateObjective(actorId, updated);
  }

  async updateKeyResult(
    actorId: string,
    keyResultId: string,
    input: UpdateKeyResultInput,
  ): Promise<ObjectiveDto> {
    const obj = await this.objectives.findByKeyResultId(keyResultId);
    if (!obj) throw new NotFoundError('Key result not found.');
    await this.ensureCanManageScope(actorId, obj.scope, obj.scopeId);
    if (input.metricDefinitionId) {
      const def = await this.resolveDefinition(input.metricDefinitionId);
      if (!def) throw new BadRequestError('Metric definition not found.');
      this.assertMetricCompatibleWithScope(def, obj.scope, obj.scopeId);
    }
    const updated = await this.objectives.updateKeyResult(keyResultId, input);
    if (!updated) throw new NotFoundError('Key result not found.');
    return this.hydrateObjective(actorId, updated);
  }

  async deleteKeyResult(actorId: string, keyResultId: string): Promise<void> {
    const obj = await this.objectives.findByKeyResultId(keyResultId);
    if (!obj) throw new NotFoundError('Key result not found.');
    await this.ensureCanManageScope(actorId, obj.scope, obj.scopeId);
    await this.objectives.removeKeyResult(keyResultId);
  }

  // ---- System evaluation for Public API (F15) ----

  async listPublicMetricsAndEvaluate(options?: {
    projectIds?: readonly string[];
    memberId?: string;
    windowFrom?: Date;
    windowTo?: Date;
  }): Promise<
    Array<{
      key: string;
      name: string;
      direction: string;
      unit: string;
      value: number | null;
      sampleSize: number;
    }>
  > {
    const allDefs = await this.listDefinitions();
    const publicDefs = allDefs.filter((d) => d.isPublicApiEnabled);
    const projectIds = options?.projectIds
      ? [...options.projectIds]
      : await this.projects.listAllProjectIds();
    const out = [];
    for (const def of publicDefs) {
      let rows = await this.loadSourceRows(
        def.spec.source,
        projectIds,
        def.spec.includeArchived,
      );
      if (options?.memberId) {
        rows = rows.filter((r) =>
          def.spec.source === 'TestResults'
            ? r.executedBy === options.memberId
            : r.assigneeId === options.memberId,
        );
      }
      const val = evaluateMetricSpec(rows, def.spec, {
        windowFrom: options?.windowFrom,
        windowTo: options?.windowTo,
      });
      out.push({
        key: def.key,
        name: def.name,
        direction: def.direction,
        unit: val.unit,
        value: val.value,
        sampleSize: val.sampleSize,
      });
    }
    return out;
  }

  // ---- Internal engine & authorization ----

  private async evaluateAuthorized(
    actorId: string,
    spec: MetricSpec,
    scope: MetricScope,
    scopeId: string | null,
    options?: { windowFrom?: Date; windowTo?: Date; requireFullScope?: boolean },
  ): Promise<MetricValueDto> {
    const isSensitive =
      scope === 'Member' || usesSensitivePersonFields(spec);
    const projectIds = await this.resolveScopeProjectIds(
      actorId,
      scope,
      scopeId,
      {
        sensitive: isSensitive,
        requireEntireScope: options?.requireFullScope ?? false,
      },
    );

    let rows = await this.loadSourceRows(
      spec.source,
      projectIds,
      spec.includeArchived,
    );
    if (scope === 'Member' && scopeId) {
      rows = rows.filter((r) =>
        spec.source === 'TestResults'
          ? r.executedBy === scopeId
          : r.assigneeId === scopeId,
      );
    }

    const labelMap = await this.buildLabelResolverMap(rows, spec.groupBy ?? null);
    return evaluateMetricSpec(rows, spec, {
      windowFrom: options?.windowFrom,
      windowTo: options?.windowTo,
      labelResolver: labelMap ? (k) => labelMap.get(k) ?? k : undefined,
    });
  }

  private async evaluateTrendAuthorized(
    actorId: string,
    spec: MetricSpec,
    scope: MetricScope,
    scopeId: string | null,
    periods: number,
  ): Promise<MetricTrendPointDto[]> {
    const isSensitive =
      scope === 'Member' || usesSensitivePersonFields(spec);
    const projectIds = await this.resolveScopeProjectIds(
      actorId,
      scope,
      scopeId,
      { sensitive: isSensitive, requireEntireScope: true },
    );

    let rows = await this.loadSourceRows(
      spec.source,
      projectIds,
      spec.includeArchived,
    );
    if (scope === 'Member' && scopeId) {
      rows = rows.filter((r) =>
        spec.source === 'TestResults'
          ? r.executedBy === scopeId
          : r.assigneeId === scopeId,
      );
    }

    const now = new Date();
    const specWithWindow: MetricSpec = spec.window
      ? spec
      : {
          ...spec,
          window: {
            field: spec.source === 'TestResults' ? 'finishedAt' : 'completedAt',
          },
        };

    const points: MetricTrendPointDto[] = [];
    for (let i = periods - 1; i >= 0; i -= 1) {
      const start = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1),
      );
      const end = new Date(
        Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1),
      );
      const evaluated = evaluateMetricSpec(rows, specWithWindow, {
        windowFrom: start,
        windowTo: end,
        now,
      });
      points.push({
        periodStart: start.toISOString(),
        periodEnd: end.toISOString(),
        label: `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, '0')}`,
        value: evaluated.value,
        sampleSize: evaluated.sampleSize,
      });
    }
    return points;
  }

  private async resolveScopeProjectIds(
    actorId: string,
    scope: MetricScope,
    scopeId: string | null,
    opts: { sensitive: boolean; requireEntireScope: boolean },
  ): Promise<string[]> {
    const neededPerm = opts.sensitive ? 'AnalyticsSensitiveView' : 'ProjectRead';
    let scopeProjects: string[];

    if (scope === 'Project') {
      if (!scopeId) throw new BadRequestError('Project scope requires scopeId.');
      await this.projects.ensurePermission(scopeId, actorId, neededPerm);
      return [scopeId];
    }

    if (scope === 'ProjectGroup') {
      if (!scopeId) {
        throw new BadRequestError('ProjectGroup scope requires scopeId.');
      }
      const inGroup = await this.projects.listProjectsByGroupId(scopeId);
      scopeProjects = inGroup.map((p) => p.id);
    } else {
      scopeProjects = await this.projects.listAllProjectIds();
    }

    const allowed = await this.projects.filterAccessibleProjectIds(
      scopeProjects,
      actorId,
      neededPerm,
    );
    if (
      opts.requireEntireScope &&
      scopeProjects.length > 0 &&
      allowed.length < scopeProjects.length
    ) {
      throw new ForbiddenError(
        'Access to every project in the requested scope is required.',
      );
    }
    if (opts.sensitive && scope === 'Member' && scopeId !== actorId) {
      const role = getWorkspaceRole();
      if (role !== 'WorkspaceOwner' && role !== 'WorkspaceAdmin' && allowed.length === 0) {
        throw new ForbiddenError(
          'AnalyticsSensitiveView permission is required for member metrics.',
        );
      }
    }
    return allowed;
  }

  private async loadSourceRows(
    source: MetricSource,
    projectIds: readonly string[],
    includeArchived: boolean,
  ): Promise<MetricRow[]> {
    if (projectIds.length === 0) return [];

    if (source === 'TestResults') {
      const results =
        await this.testing.listVisibleResultsForProjects(projectIds);
      return results.map((r) => ({
        projectId: r.projectId,
        sprintId: r.sprintId,
        status: r.status,
        environment: r.environment,
        executedBy: r.executedBy,
        executionSequence: r.executionSequence,
        durationMinutes:
          r.durationSeconds !== null ? r.durationSeconds / 60 : null,
        isPassed: r.status === 'Passed',
        isFailed: r.status === 'Failed',
        isBlocked: r.status === 'Blocked',
        isSkipped: r.status === 'Skipped',
        isExecuted: r.status === 'Passed' || r.status === 'Failed',
        hasDefect: r.bugWorkItemId !== null,
        finishedAt: r.finishedAt,
      }));
    }

    const [items, statusCats] = await Promise.all([
      this.workItems.listAllForProjects(projectIds, { includeArchived }),
      this.projects.getStatusCategoriesForProjects(projectIds),
    ]);
    const itemIds = items.map((i) => i.id);
    const [transitions, links] = await Promise.all([
      this.workItems.listTransitionsForWorkItems(itemIds),
      this.workItems.listLinksForWorkItems(itemIds),
    ]);

    const doneIds = new Set<string>();
    const inProgIds = new Set<string>();
    for (const [sid, cat] of statusCats.entries()) {
      if (cat === 'Done') doneIds.add(sid);
      if (cat === 'InProgress') inProgIds.add(sid);
    }

    const transByItem = new Map<string, WorkItemStatusTransition[]>();
    for (const tr of transitions) {
      const list = transByItem.get(tr.workItemId) ?? [];
      list.push(tr);
      transByItem.set(tr.workItemId, list);
    }
    for (const list of transByItem.values()) {
      list.sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());
    }

    const itemById = new Map(items.map((i) => [i.id, i]));
    const blockedIds = new Set<string>();
    for (const lnk of links) {
      if (lnk.linkType === 'Blocks') {
        const blocker = itemById.get(lnk.sourceId);
        if (blocker && !doneIds.has(blocker.statusId)) blockedIds.add(lnk.targetId);
      } else if (lnk.linkType === 'IsBlockedBy') {
        const blocker = itemById.get(lnk.targetId);
        if (blocker && !doneIds.has(blocker.statusId)) blockedIds.add(lnk.sourceId);
      }
    }

    const nowMs = Date.now();
    return items.map((i) => {
      const cat: WorkflowStatusCategory = statusCats.get(i.statusId) ?? 'ToDo';
      const isDone = cat === 'Done';
      const isOpen = !isDone;
      const trs = transByItem.get(i.id) ?? [];
      const firstDone = trs.find((t) => doneIds.has(t.toStatusId))?.changedAt;
      const firstInProg = trs.find((t) =>
        inProgIds.has(t.toStatusId),
      )?.changedAt;
      const completedAt = isDone ? (firstDone ?? i.updatedAt) : null;
      const cycleTimeDays =
        completedAt && firstInProg && completedAt >= firstInProg
          ? (completedAt.getTime() - firstInProg.getTime()) / 86_400_000
          : null;
      const leadTimeDays = completedAt
        ? Math.max(0, (completedAt.getTime() - i.createdAt.getTime()) / 86_400_000)
        : null;
      const isOverdue =
        isOpen && i.dueDate !== null && i.dueDate.getTime() < nowMs;
      const isOnTime =
        isDone &&
        i.dueDate !== null &&
        completedAt !== null &&
        completedAt.getTime() <= i.dueDate.getTime();

      return {
        projectId: i.projectId,
        type: i.type,
        priority: i.priority,
        statusId: i.statusId,
        statusCategory: cat,
        sprintId: i.sprintId,
        assigneeId: i.assigneeId,
        reporterId: i.reporterId,
        storyPoints: i.storyPoints,
        estimateHours: i.estimateHours,
        spentHours: i.spentHours,
        cycleTimeDays,
        leadTimeDays,
        isDone,
        isOpen,
        isOverdue,
        isOnTime,
        isBlocked: blockedIds.has(i.id),
        dueDate: i.dueDate,
        createdAt: i.createdAt,
        completedAt,
      };
    });
  }

  private async buildLabelResolverMap(
    rows: readonly MetricRow[],
    groupBy: string | null,
  ): Promise<Map<string, string> | null> {
    if (
      groupBy === 'assigneeId' ||
      groupBy === 'reporterId' ||
      groupBy === 'executedBy'
    ) {
      const ids = Array.from(
        new Set(
          rows
            .map((r) => r[groupBy])
            .filter((v): v is string => typeof v === 'string' && v.length > 0),
        ),
      );
      if (ids.length === 0) return null;
      const users = await this.identity.findUsersByIds(ids);
      return new Map(users.map((u) => [u.id, u.displayName]));
    }
    return null;
  }

  private async resolveDefinition(
    id: string,
  ): Promise<MetricDefinitionDto | null> {
    const builtIn = BUILT_IN_METRICS.find((b) => b.id === id);
    if (builtIn) {
      return this.builtInToDto(builtIn, getWorkspaceId() ?? '');
    }
    const custom = await this.defs.findCustomById(id);
    return custom ? this.toDefDto(custom) : null;
  }

  private assertMetricCompatibleWithScope(
    def: MetricDefinitionDto,
    targetScope: MetricScope,
    targetScopeId: string | null,
  ): void {
    if (def.isBuiltIn || def.scope === null) return;
    if (def.scope !== targetScope || def.scopeId !== targetScopeId) {
      throw new BadRequestError(
        'KPI or Key Result may only use built-in, unscoped, or same-scope metric definitions.',
      );
    }
  }

  private async ensureCanManageScope(
    actorId: string,
    scope: MetricScope,
    scopeId: string | null,
  ): Promise<void> {
    if (scope === 'Project' && scopeId) {
      await this.projects.ensurePermission(scopeId, actorId, 'ProjectSettings');
      return;
    }
    this.assertWorkspaceAdmin();
  }

  private assertWorkspaceAdmin(): void {
    const role = getWorkspaceRole();
    if (role !== 'WorkspaceOwner' && role !== 'WorkspaceAdmin') {
      throw new ForbiddenError('Workspace admin or owner access required.');
    }
  }

  private async hydrateKpi(actorId: string, kpi: KpiRecord): Promise<KpiDto> {
    const def = await this.resolveDefinition(kpi.metricDefinitionId);
    if (!def) {
      throw new NotFoundError('Referenced metric definition missing.');
    }
    const evaluated = await this.evaluateAuthorized(
      actorId,
      def.spec,
      kpi.scope,
      kpi.scopeId,
    );
    const status = evaluateKpiStatus(
      kpi.direction,
      kpi.targetValue,
      kpi.warningValue,
      evaluated,
    );
    return {
      id: kpi.id,
      name: kpi.name,
      description: kpi.description,
      metricDefinitionId: kpi.metricDefinitionId,
      metricName: def.name,
      unit: evaluated.unit,
      scope: kpi.scope,
      scopeId: kpi.scopeId,
      targetValue: kpi.targetValue,
      warningValue: kpi.warningValue,
      direction: kpi.direction,
      reviewPeriod: kpi.reviewPeriod,
      currentValue: evaluated.value,
      sampleSize: evaluated.sampleSize,
      status,
      buckets: evaluated.buckets,
      createdAt: kpi.createdAt.toISOString(),
      updatedAt: kpi.updatedAt.toISOString(),
    };
  }

  private async hydrateObjective(
    actorId: string,
    obj: ObjectiveRecord,
  ): Promise<ObjectiveDto> {
    // End date is inclusive (+1 day exclusive bound)
    const inclusiveEnd = new Date(obj.endDate.getTime() + 86_400_000);
    const krs: KeyResultDto[] = [];
    let weightedProgress = 0;
    let totalWeight = 0;

    for (const kr of obj.keyResults) {
      const def = await this.resolveDefinition(kr.metricDefinitionId);
      if (!def) continue;
      const evaluated = await this.evaluateAuthorized(
        actorId,
        def.spec,
        obj.scope,
        obj.scopeId,
        { windowFrom: obj.startDate, windowTo: inclusiveEnd },
      );
      const progress = computeKeyResultProgress(
        kr.startValue,
        kr.targetValue,
        evaluated.value,
      );
      krs.push({
        id: kr.id,
        objectiveId: obj.id,
        title: kr.title,
        metricDefinitionId: kr.metricDefinitionId,
        metricName: def.name,
        unit: evaluated.unit,
        startValue: kr.startValue,
        targetValue: kr.targetValue,
        currentValue: evaluated.value,
        sampleSize: evaluated.sampleSize,
        progress,
        weight: kr.weight,
      });
      weightedProgress += progress * kr.weight;
      totalWeight += kr.weight;
    }

    const overallProgress =
      totalWeight > 0 ? Math.round((weightedProgress / totalWeight) * 100) / 100 : 0;

    return {
      id: obj.id,
      title: obj.title,
      description: obj.description,
      scope: obj.scope,
      scopeId: obj.scopeId,
      startDate: obj.startDate.toISOString(),
      endDate: obj.endDate.toISOString(),
      progress: overallProgress,
      keyResults: krs,
      createdAt: obj.createdAt.toISOString(),
      updatedAt: obj.updatedAt.toISOString(),
    };
  }

  private builtInToDto(
    b: (typeof BUILT_IN_METRICS)[number],
    _workspaceId: string,
  ): MetricDefinitionDto {
    const epoch = '2026-01-01T00:00:00.000Z';
    return {
      id: b.id,
      key: b.key,
      name: b.name,
      description: b.description,
      direction: b.direction,
      scope: null,
      scopeId: null,
      isBuiltIn: true,
      isPublicApiEnabled: b.isPublicApiEnabled,
      spec: b.spec,
      createdAt: epoch,
      updatedAt: epoch,
    };
  }

  private toDefDto(d: MetricDefinition): MetricDefinitionDto {
    return {
      id: d.id,
      key: d.key,
      name: d.name,
      description: d.description,
      direction: d.direction,
      scope: d.scope,
      scopeId: d.scopeId,
      isBuiltIn: d.isBuiltIn,
      isPublicApiEnabled: d.isPublicApiEnabled,
      spec: d.spec,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    };
  }
}
