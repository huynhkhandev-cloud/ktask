import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { uuidv7 } from 'uuidv7';
import {
  type BreakdownEntryDto,
  type CfdPointDto,
  type FlowMetricsDto,
  type MemberActivityEntryDto,
  type MemberPerformanceScoreDto,
  type MemberWorkloadDto,
  PERFORMANCE_PERIODS,
  type PerformancePeriod,
  type PerformanceSettingsDto,
  type PerformanceTrendPointDto,
  type ProjectBreakdownDto,
  type ProjectHealthDto,
  type ProjectTargetsDto,
  type SprintCapacityMemberDto,
  type SprintHealthDto,
  type UpdatePerformanceSettingsInput,
  type UpdateProjectTargetsInput,
  type VelocitySprintDto,
  type WorkflowStatusCategory,
} from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import {
  getWorkspaceId,
  getWorkspaceRole,
  runInWorkspace,
} from '../../../../core/context/request-context';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  DISTRIBUTED_LOCK,
  type DistributedLock,
} from '../../../../core/ports/distributed-lock';
import { IdentityFacade } from '../../../identity';
import { NotificationsFacade } from '../../../notifications';
import { PlanningFacade } from '../../../planning';
import { ProjectsFacade } from '../../../projects';
import {
  type WorkItem,
  type WorkItemStatusTransition,
  WorkItemsFacade,
} from '../../../work-items';
import { WorkspacesFacade } from '../../../workspaces';
import {
  clamp,
  computeLoadLevel,
  computePerformanceScore,
  computeProjectHealth,
  computeReopenPenalty,
  computeSprintBurndown,
  computeSprintHealth,
  resolvePeriodBounds,
  roundTo,
} from '../../domain/analytics.formulas';
import {
  ANALYTICS_STORE_REPOSITORY,
  type AnalyticsStoreRepository,
} from '../ports/analytics.repository';

const AGING_THRESHOLD_MS = 5 * 86_400_000;
const HOURS_PER_POINT = 4;
const DEFAULT_SPRINT_CAPACITY_HOURS = 40;
const MAX_ACTIVITY_DAYS = 365;

@Injectable()
export class AnalyticsUseCase {
  private readonly logger = new Logger(AnalyticsUseCase.name);
  private readonly isTestEnv: boolean;

  constructor(
    @Inject(ANALYTICS_STORE_REPOSITORY)
    private readonly store: AnalyticsStoreRepository,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly planning: PlanningFacade,
    private readonly identity: IdentityFacade,
    private readonly workspaces: WorkspacesFacade,
    private readonly notifications: NotificationsFacade,
    @Inject(DISTRIBUTED_LOCK) private readonly lock: DistributedLock,
    config: ConfigService<Env, true>,
  ) {
    this.isTestEnv = config.get('NODE_ENV', { infer: true }) === 'test';
  }

  // ---- Project Analytics (ProjectRead) ----

  async getProjectHealth(
    actorId: string,
    projectId: string,
  ): Promise<ProjectHealthDto> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    return this.computeProjectHealthInternal(projectId);
  }

  async getSprintHealth(
    actorId: string,
    sprintId: string,
  ): Promise<SprintHealthDto> {
    const sprint = await this.planning.findSprintById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'ProjectRead',
    );

    const [allItems, statuses] = await Promise.all([
      this.workItems.listAllForProjects([sprint.projectId], {
        includeArchived: true,
      }),
      this.projects.getStatuses(sprint.projectId),
    ]);
    const sprintItems = allItems.filter((i) => i.sprintId === sprint.id);
    const doneIds = new Set(
      statuses.filter((s) => s.category === 'Done').map((s) => s.id),
    );
    const itemIds = sprintItems.map((i) => i.id);
    const [links, transitions] = await Promise.all([
      this.workItems.listLinksForWorkItems(itemIds),
      this.workItems.listTransitionsForWorkItems(itemIds),
    ]);
    const blockedSet = this.findBlockedIds(sprintItems, links, doneIds);

    let doneCount = 0;
    let totalPoints = 0;
    let completedPoints = 0;
    for (const item of sprintItems) {
      const pts = item.storyPoints ?? 0;
      totalPoints += pts;
      if (doneIds.has(item.statusId)) {
        doneCount += 1;
        completedPoints += pts;
      }
    }

    const health = computeSprintHealth({
      totalItems: sprintItems.length,
      doneItems: doneCount,
      blockedItems: blockedSet.size,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
    });

    const transByItem = this.groupTransitionsByItem(transitions);
    const burndown = computeSprintBurndown({
      startDate: sprint.startDate,
      endDate: sprint.endDate,
      isCompleted: sprint.status === 'Completed',
      items: sprintItems.map((i) => ({
        id: i.id,
        points: i.storyPoints ?? 1,
        currentStatusId: i.statusId,
        transitions: transByItem.get(i.id) ?? [],
      })),
      doneStatusIds: doneIds,
    });

    return {
      sprintId: sprint.id,
      sprintName: sprint.name,
      score: health.score,
      totalItems: sprintItems.length,
      doneItems: doneCount,
      blockedItems: blockedSet.size,
      totalPoints: roundTo(totalPoints, 1),
      completedPoints: roundTo(completedPoints, 1),
      elapsedRatio: health.elapsedRatio,
      completionRatio: health.completionRatio,
      burndown,
    };
  }

  async getProjectVelocity(
    actorId: string,
    projectId: string,
  ): Promise<VelocitySprintDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const [sprints, items, statuses] = await Promise.all([
      this.planning.listSprintsByProject(projectId, 'Completed'),
      this.workItems.listAllForProjects([projectId], { includeArchived: true }),
      this.projects.getStatuses(projectId),
    ]);

    const recent = [...sprints]
      .sort((a, b) => a.endDate.getTime() - b.endDate.getTime())
      .slice(-10);
    const doneIds = new Set(
      statuses.filter((s) => s.category === 'Done').map((s) => s.id),
    );
    const relevantItems = items.filter((i) =>
      recent.some((s) => s.id === i.sprintId),
    );
    const transitions = await this.workItems.listTransitionsForWorkItems(
      relevantItems.map((i) => i.id),
    );
    const transByItem = this.groupTransitionsByItem(transitions);

    return recent.map((sp) => {
      const spItems = relevantItems.filter((i) => i.sprintId === sp.id);
      let planned = 0;
      let completed = 0;
      for (const item of spItems) {
        const pts = item.storyPoints ?? 0;
        planned += pts;
        const firstDone = this.findFirstTransitionTo(
          transByItem.get(item.id) ?? [],
          doneIds,
        );
        const completedOnTime =
          firstDone !== null
            ? firstDone.getTime() <= sp.endDate.getTime()
            : doneIds.has(item.statusId);
        if (completedOnTime) completed += pts;
      }
      return {
        sprintId: sp.id,
        sprintName: sp.name,
        plannedPoints: roundTo(planned, 1),
        completedPoints: roundTo(completed, 1),
        endDate: sp.endDate.toISOString(),
      };
    });
  }

  async getProjectBreakdown(
    actorId: string,
    projectId: string,
  ): Promise<ProjectBreakdownDto> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const [items, statuses] = await Promise.all([
      this.workItems.listAllForProjects([projectId], { includeArchived: false }),
      this.projects.getStatuses(projectId),
    ]);
    const statusMap = new Map(statuses.map((s) => [s.id, s.name]));

    const aggregate = (
      keyFn: (i: WorkItem) => string,
      labelFn: (k: string) => string,
    ): BreakdownEntryDto[] => {
      const map = new Map<string, { count: number; points: number }>();
      for (const item of items) {
        const k = keyFn(item);
        const cur = map.get(k) ?? { count: 0, points: 0 };
        cur.count += 1;
        cur.points += item.storyPoints ?? 0;
        map.set(k, cur);
      }
      return Array.from(map.entries()).map(([key, v]) => ({
        key,
        label: labelFn(key),
        count: v.count,
        points: roundTo(v.points, 1),
      }));
    };

    return {
      byStatus: aggregate(
        (i) => i.statusId,
        (k) => statusMap.get(k) ?? k,
      ),
      byPriority: aggregate(
        (i) => i.priority,
        (k) => k,
      ),
      byType: aggregate(
        (i) => i.type,
        (k) => k,
      ),
    };
  }

  async getProjectBlocked(actorId: string, projectId: string) {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const [items, statuses] = await Promise.all([
      this.workItems.listAllForProjects([projectId], { includeArchived: false }),
      this.projects.getStatuses(projectId),
    ]);
    const doneIds = new Set(
      statuses.filter((s) => s.category === 'Done').map((s) => s.id),
    );
    const links = await this.workItems.listLinksForWorkItems(
      items.map((i) => i.id),
    );
    const blockedIds = this.findBlockedIds(items, links, doneIds);
    return items
      .filter((i) => blockedIds.has(i.id))
      .map((i) => ({
        id: i.id,
        key: i.key,
        title: i.title,
        priority: i.priority,
        assigneeId: i.assigneeId,
      }));
  }

  async getFlowMetrics(
    actorId: string,
    projectId: string,
    days = 30,
  ): Promise<FlowMetricsDto> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const safeDays = clamp(days, 1, 365);
    const cutoff = new Date(Date.now() - safeDays * 86_400_000);
    const [items, statuses] = await Promise.all([
      this.workItems.listAllForProjects([projectId], { includeArchived: true }),
      this.projects.getStatuses(projectId),
    ]);
    const doneIds = new Set(
      statuses.filter((s) => s.category === 'Done').map((s) => s.id),
    );
    const inProgIds = new Set(
      statuses.filter((s) => s.category === 'InProgress').map((s) => s.id),
    );
    const transitions = await this.workItems.listTransitionsForWorkItems(
      items.map((i) => i.id),
    );
    const transByItem = this.groupTransitionsByItem(transitions);

    const cycleDays: number[] = [];
    const leadDays: number[] = [];
    let completedInWindow = 0;

    for (const item of items) {
      if (!doneIds.has(item.statusId)) continue;
      const trs = transByItem.get(item.id) ?? [];
      const doneAt = this.findFirstTransitionTo(trs, doneIds) ?? item.updatedAt;
      if (doneAt < cutoff) continue;
      completedInWindow += 1;

      const lead = Math.max(
        0,
        (doneAt.getTime() - item.createdAt.getTime()) / 86_400_000,
      );
      leadDays.push(lead);

      const firstInProg = this.findFirstTransitionTo(trs, inProgIds);
      if (firstInProg && doneAt.getTime() >= firstInProg.getTime()) {
        cycleDays.push(
          (doneAt.getTime() - firstInProg.getTime()) / 86_400_000,
        );
      }
    }

    const avgCycle =
      cycleDays.length > 0
        ? roundTo(cycleDays.reduce((a, b) => a + b, 0) / cycleDays.length, 2)
        : null;
    const avgLead =
      leadDays.length > 0
        ? roundTo(leadDays.reduce((a, b) => a + b, 0) / leadDays.length, 2)
        : null;
    const efficiency =
      avgCycle !== null && avgLead !== null && avgLead > 0
        ? roundTo(clamp((avgCycle / avgLead) * 100, 0, 100), 1)
        : null;
    const weeks = safeDays / 7;

    return {
      avgCycleTimeDays: avgCycle,
      avgLeadTimeDays: avgLead,
      flowEfficiencyPercent: efficiency,
      throughputPerWeek: roundTo(completedInWindow / weeks, 2),
      sampleSize: completedInWindow,
    };
  }

  async getCfd(
    actorId: string,
    projectId: string,
    days = 30,
  ): Promise<CfdPointDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const safeDays = clamp(days, 1, 90);
    const [items, statuses] = await Promise.all([
      this.workItems.listAllForProjects([projectId], { includeArchived: true }),
      this.projects.getStatuses(projectId),
    ]);
    const catByStatus = new Map<string, WorkflowStatusCategory>(
      statuses.map((s) => [s.id, s.category]),
    );
    const transitions = await this.workItems.listTransitionsForWorkItems(
      items.map((i) => i.id),
    );
    const transByItem = this.groupTransitionsByItem(transitions);

    const today = new Date();
    const startUtc = new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate() - (safeDays - 1),
      ),
    );

    const points: CfdPointDto[] = [];
    for (let d = 0; d < safeDays; d += 1) {
      const day = new Date(startUtc.getTime() + d * 86_400_000);
      const nextDayMs = day.getTime() + 86_400_000;
      let todo = 0;
      let inProgress = 0;
      let done = 0;

      for (const item of items) {
        if (item.createdAt.getTime() >= nextDayMs) continue;
        const trs = transByItem.get(item.id) ?? [];
        let statusId: string | null = null;
        for (const tr of trs) {
          if (tr.changedAt.getTime() < nextDayMs) statusId = tr.toStatusId;
        }
        if (!statusId) {
          statusId =
            trs.length > 0 && trs[0].fromStatusId
              ? trs[0].fromStatusId
              : item.statusId;
        }
        const cat = catByStatus.get(statusId) ?? 'ToDo';
        if (cat === 'Done') done += 1;
        else if (cat === 'InProgress') inProgress += 1;
        else todo += 1;
      }

      points.push({
        date: day.toISOString().slice(0, 10),
        todo,
        inProgress,
        done,
      });
    }
    return points;
  }

  // ---- Sensitive Analytics (AnalyticsSensitiveView) ----

  async getProjectWorkload(
    actorId: string,
    projectId: string,
  ): Promise<MemberWorkloadDto[]> {
    await this.projects.ensurePermission(
      projectId,
      actorId,
      'AnalyticsSensitiveView',
    );
    return this.computeWorkloadInternal(projectId);
  }

  async getSprintCapacity(
    actorId: string,
    sprintId: string,
  ): Promise<SprintCapacityMemberDto[]> {
    const sprint = await this.planning.findSprintById(sprintId);
    if (!sprint) throw new NotFoundError('Sprint not found.');
    await this.projects.ensurePermission(
      sprint.projectId,
      actorId,
      'AnalyticsSensitiveView',
    );

    const [memberIds, caps, items] = await Promise.all([
      this.projects.getProjectMemberIds(sprint.projectId),
      this.planning.listCapacities(sprint.id),
      this.workItems.listAllForProjects([sprint.projectId], {
        includeArchived: false,
      }),
    ]);
    const sprintItems = items.filter((i) => i.sprintId === sprint.id);
    const capMap = new Map(caps.map((c) => [c.userId, c.capacityHours]));
    const users =
      memberIds.length > 0 ? await this.identity.findUsersByIds(memberIds) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return memberIds.map((uid) => {
      const assigned = sprintItems.filter((i) => i.assigneeId === uid);
      const allocatedHours = assigned.reduce(
        (sum, i) =>
          sum + (i.estimateHours ?? (i.storyPoints ?? 0) * HOURS_PER_POINT),
        0,
      );
      const allocatedPoints = assigned.reduce(
        (sum, i) => sum + (i.storyPoints ?? 0),
        0,
      );
      const capacityHours = capMap.get(uid) ?? DEFAULT_SPRINT_CAPACITY_HOURS;
      const u = userMap.get(uid);
      return {
        userId: uid,
        displayName: u?.displayName ?? 'Member',
        avatarUrl: u?.avatarUrl ?? null,
        capacityHours,
        allocatedHours: roundTo(allocatedHours, 1),
        allocatedPoints: roundTo(allocatedPoints, 1),
        utilizationPercent:
          capacityHours > 0
            ? roundTo((allocatedHours / capacityHours) * 100, 1)
            : 0,
      };
    });
  }

  async getProjectTargets(
    actorId: string,
    projectId: string,
  ): Promise<ProjectTargetsDto> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    return this.store.getProjectTargets(projectId);
  }

  async updateProjectTargets(
    actorId: string,
    projectId: string,
    input: UpdateProjectTargetsInput,
  ): Promise<ProjectTargetsDto> {
    await this.projects.ensurePermission(
      projectId,
      actorId,
      'AnalyticsSensitiveView',
    );
    const current = await this.store.getProjectTargets(projectId);
    return this.store.saveProjectTargets(uuidv7(), projectId, {
      wipPerMemberTarget:
        input.wipPerMemberTarget !== undefined
          ? input.wipPerMemberTarget
          : current.wipPerMemberTarget,
      throughputPerWeekTarget:
        input.throughputPerWeekTarget !== undefined
          ? input.throughputPerWeekTarget
          : current.throughputPerWeekTarget,
      cycleTimeDaysTarget:
        input.cycleTimeDaysTarget !== undefined
          ? input.cycleTimeDaysTarget
          : current.cycleTimeDaysTarget,
    });
  }

  async getPerformanceTrend(
    actorId: string,
    projectId: string,
    memberId?: string,
    period: PerformancePeriod = 'week',
  ): Promise<PerformanceTrendPointDto[]> {
    // Verified rule: ProjectRead when memberId omitted; AnalyticsSensitiveView when memberId specified
    await this.projects.ensurePermission(
      projectId,
      actorId,
      memberId ? 'AnalyticsSensitiveView' : 'ProjectRead',
    );
    const settings = await this.store.getSettings();
    const [items, statuses] = await Promise.all([
      this.workItems.listAllForProjects([projectId], { includeArchived: true }),
      this.projects.getStatuses(projectId),
    ]);
    const scoped = memberId
      ? items.filter((i) => i.assigneeId === memberId)
      : items;
    const doneIds = new Set(
      statuses.filter((s) => s.category === 'Done').map((s) => s.id),
    );
    const inProgIds = new Set(
      statuses.filter((s) => s.category === 'InProgress').map((s) => s.id),
    );
    const transitions = await this.workItems.listTransitionsForWorkItems(
      scoped.map((i) => i.id),
    );
    const transByItem = this.groupTransitionsByItem(transitions);

    const points: PerformanceTrendPointDto[] = [];
    for (let back = 5; back >= 0; back -= 1) {
      const bounds = resolvePeriodBounds(period, settings.timezone, new Date(), back);
      let completedItems = 0;
      let completedPoints = 0;
      let withDue = 0;
      let onTime = 0;
      const cycleList: number[] = [];

      for (const item of scoped) {
        if (!doneIds.has(item.statusId)) continue;
        const trs = transByItem.get(item.id) ?? [];
        const doneAt = this.findFirstTransitionTo(trs, doneIds) ?? item.updatedAt;
        if (doneAt < bounds.start || doneAt >= bounds.end) continue;
        completedItems += 1;
        completedPoints += item.storyPoints ?? 1;
        if (item.dueDate) {
          withDue += 1;
          if (doneAt.getTime() <= item.dueDate.getTime()) onTime += 1;
        }
        const inProgAt = this.findFirstTransitionTo(trs, inProgIds);
        if (inProgAt && doneAt >= inProgAt) {
          cycleList.push((doneAt.getTime() - inProgAt.getTime()) / 86_400_000);
        }
      }

      points.push({
        periodStart: bounds.start.toISOString(),
        label: bounds.label,
        completedItems,
        completedPoints: roundTo(completedPoints, 1),
        avgCycleTimeDays:
          cycleList.length > 0
            ? roundTo(
                cycleList.reduce((a, b) => a + b, 0) / cycleList.length,
                2,
              )
            : null,
        onTimeRate:
          withDue > 0 ? roundTo((onTime / withDue) * 100, 1) : null,
      });
    }
    return points;
  }

  async getProjectMemberPerformance(
    actorId: string,
    projectId: string,
    periodRaw?: string,
  ): Promise<MemberPerformanceScoreDto[]> {
    await this.projects.ensurePermission(
      projectId,
      actorId,
      'AnalyticsSensitiveView',
    );
    const period = this.parsePeriod(periodRaw);
    const memberIds = await this.projects.getProjectMemberIds(projectId);
    const out: MemberPerformanceScoreDto[] = [];
    for (const uid of memberIds) {
      out.push(await this.computeMemberScore(uid, period, [projectId]));
    }
    return out;
  }

  async getMemberActivity(
    actorId: string,
    projectId: string,
    options: { memberId?: string; from?: string; to?: string },
  ): Promise<MemberActivityEntryDto[]> {
    await this.projects.ensurePermission(
      projectId,
      actorId,
      'AnalyticsSensitiveView',
    );
    if ((options.from && !options.to) || (!options.from && options.to)) {
      throw new BadRequestError('Provide both from and to dates, or neither.');
    }
    let fromDate = new Date(Date.now() - 30 * 86_400_000);
    let toDate = new Date();
    if (options.from && options.to) {
      fromDate = new Date(options.from);
      toDate = new Date(options.to);
      if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
        throw new BadRequestError('Invalid date range.');
      }
      if (toDate.getTime() <= fromDate.getTime()) {
        throw new BadRequestError('to must be after from.');
      }
      if (toDate.getTime() - fromDate.getTime() > MAX_ACTIVITY_DAYS * 86_400_000) {
        throw new BadRequestError(
          `Date range cannot exceed ${MAX_ACTIVITY_DAYS} days.`,
        );
      }
    }

    const items = await this.workItems.listAllForProjects([projectId], {
      includeArchived: true,
    });
    const itemMap = new Map(items.map((i) => [i.id, i]));
    const transitions = await this.workItems.listTransitionsForWorkItems(
      items.map((i) => i.id),
    );

    return transitions
      .filter((tr) => {
        if (options.memberId && tr.changedById !== options.memberId) return false;
        return tr.changedAt >= fromDate && tr.changedAt <= toDate;
      })
      .sort((a, b) => b.changedAt.getTime() - a.changedAt.getTime())
      .slice(0, 200)
      .map((tr) => {
        const wi = itemMap.get(tr.workItemId);
        return {
          id: tr.id,
          workItemId: tr.workItemId,
          workItemKey: wi?.key ?? 'WI',
          workItemTitle: wi?.title ?? 'Work Item',
          action: 'StatusChanged',
          timestamp: tr.changedAt.toISOString(),
        };
      });
  }

  // ---- Performance Score (Self + Workspace Owner) ----

  async getMyPerformance(
    actorId: string,
    periodRaw?: string,
    projectId?: string,
  ): Promise<MemberPerformanceScoreDto> {
    const period = this.parsePeriod(periodRaw);
    let projectIds: string[];
    if (projectId) {
      await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
      projectIds = [projectId];
    } else {
      projectIds = await this.projects.getUserProjectIds(actorId);
    }
    return this.computeMemberScore(actorId, period, projectIds);
  }

  /**
   * Exact check order required by F11 spec:
   * auth -> workspace owner (empty 403) -> membership (404) -> period (400) -> project access (403)
   */
  async getOtherMemberPerformance(
    actorId: string,
    targetUserId: string,
    periodRaw?: string,
    projectId?: string,
  ): Promise<MemberPerformanceScoreDto> {
    if (getWorkspaceRole() !== 'WorkspaceOwner') {
      throw new ForbiddenError('');
    }
    const workspaceId = getWorkspaceId()!;
    const isMember = await this.workspaces.isActiveMember(
      workspaceId,
      targetUserId,
    );
    if (!isMember) {
      throw new NotFoundError('That member is not available in this workspace.');
    }
    const period = this.parsePeriod(periodRaw);
    let projectIds: string[];
    if (projectId) {
      await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
      projectIds = [projectId];
    } else {
      projectIds = await this.projects.listAllProjectIds();
    }
    return this.computeMemberScore(targetUserId, period, projectIds);
  }

  async listWorkspacePerformanceScores(
    actorId: string,
    periodRaw?: string,
  ): Promise<MemberPerformanceScoreDto[]> {
    if (getWorkspaceRole() !== 'WorkspaceOwner') {
      throw new ForbiddenError('Workspace owner access required.');
    }
    const workspaceId = getWorkspaceId()!;
    const period = this.parsePeriod(periodRaw);
    const [members, projectIds] = await Promise.all([
      this.workspaces.listActiveMembers(workspaceId),
      this.projects.listAllProjectIds(),
    ]);
    const nonStakeholders = members.filter(
      (m) => m.role !== 'WorkspaceStakeholder',
    );
    const out: MemberPerformanceScoreDto[] = [];
    for (const m of nonStakeholders) {
      out.push(await this.computeMemberScore(m.userId, period, projectIds));
    }
    return out;
  }

  async getPerformanceSettings(): Promise<PerformanceSettingsDto> {
    return this.store.getSettings();
  }

  async updatePerformanceSettings(
    input: UpdatePerformanceSettingsInput,
  ): Promise<PerformanceSettingsDto> {
    const role = getWorkspaceRole();
    if (role !== 'WorkspaceOwner' && role !== 'WorkspaceAdmin') {
      throw new ForbiddenError('Workspace admin or owner access required.');
    }
    return this.store.saveSettings(uuidv7(), input);
  }

  // ---- Daily Performance Monitor Job ----

  @Cron('0 3 * * *', { timeZone: 'UTC' })
  async runDailyPerformanceMonitor(): Promise<void> {
    if (this.isTestEnv) return;
    await this.lock.withLock(
      'job:performance-monitor',
      30 * 60_000,
      async () => {
        await this.executePerformanceMonitor();
      },
    );
  }

  private async executePerformanceMonitor(): Promise<void> {
    try {
      const snapshotDate = new Date().toISOString().slice(0, 10);
      const workspaces = await this.workspaces.listAllActiveWorkspaces();
      for (const ws of workspaces) {
        await runInWorkspace(ws.id, async () => {
          const projectIds = await this.projects.listAllProjectIds();
          for (const pid of projectIds) {
            const [health, workload] = await Promise.all([
              this.computeProjectHealthInternal(pid),
              this.computeWorkloadInternal(pid),
            ]);
            await this.store.saveSnapshot({
              id: uuidv7(),
              projectId: pid,
              userId: null,
              snapshotDate,
              healthScore: health.score,
              openCount: health.openCount,
              inProgressCount: workload.reduce(
                (sum, w) => sum + w.inProgressCount,
                0,
              ),
              overdueCount: health.overdueCount,
            });
            for (const member of workload) {
              if (member.loadLevel !== 'overloaded') continue;
              const suppressed = await this.store.wasAlertSentWithinDays(
                member.userId,
                'OverloadAlert',
                3,
              );
              if (suppressed) continue;
              await this.store.recordAlertSent(
                uuidv7(),
                member.userId,
                'OverloadAlert',
              );
              await this.notifications.dispatch({
                workspaceId: ws.id,
                recipientUserIds: [member.userId],
                eventType: 'PerformanceAlert',
                title: 'Workload above WIP cap',
                message: `You have ${member.inProgressCount} items in progress (cap: ${member.wipCap}).`,
                resourceType: 'Project',
                resourceId: pid,
                projectId: pid,
                linkPath: `/projects/${pid}/workload`,
                variables: {
                  title: 'Workload above WIP cap',
                  message: `You have ${member.inProgressCount} items in progress (cap: ${member.wipCap}).`,
                },
              });
            }
          }
        });
      }
    } catch (err) {
      this.logger.warn(
        `Daily performance monitor failed: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    }
  }

  // ---- Internal helpers ----

  private parsePeriod(raw?: string): PerformancePeriod {
    const val = (raw ?? 'month').trim().toLowerCase();
    if (!(PERFORMANCE_PERIODS as readonly string[]).includes(val)) {
      throw new BadRequestError('period must be week, month or quarter.');
    }
    return val as PerformancePeriod;
  }

  private async computeProjectHealthInternal(
    projectId: string,
  ): Promise<ProjectHealthDto> {
    const [items, statuses] = await Promise.all([
      this.workItems.listAllForProjects([projectId], { includeArchived: false }),
      this.projects.getStatuses(projectId),
    ]);
    const doneIds = new Set(
      statuses.filter((s) => s.category === 'Done').map((s) => s.id),
    );
    const inProgIds = new Set(
      statuses.filter((s) => s.category === 'InProgress').map((s) => s.id),
    );
    const openItems = items.filter((i) => !doneIds.has(i.statusId));
    const doneCount = items.length - openItems.length;
    const links = await this.workItems.listLinksForWorkItems(
      openItems.map((i) => i.id),
    );
    const blockedIds = this.findBlockedIds(items, links, doneIds);

    const nowMs = Date.now();
    let overdueCount = 0;
    let agingCount = 0;
    for (const item of openItems) {
      if (item.dueDate && item.dueDate.getTime() < nowMs) overdueCount += 1;
      if (
        inProgIds.has(item.statusId) &&
        nowMs - item.updatedAt.getTime() > AGING_THRESHOLD_MS
      ) {
        agingCount += 1;
      }
    }

    return {
      projectId,
      score: computeProjectHealth({
        openCount: openItems.length,
        overdueCount,
        blockedCount: blockedIds.size,
        agingCount,
      }),
      openCount: openItems.length,
      overdueCount,
      blockedCount: blockedIds.size,
      agingCount,
      doneCount,
    };
  }

  private async computeWorkloadInternal(
    projectId: string,
  ): Promise<MemberWorkloadDto[]> {
    const [memberIds, items, statuses, settings, targets] = await Promise.all([
      this.projects.getProjectMemberIds(projectId),
      this.workItems.listAllForProjects([projectId], { includeArchived: false }),
      this.projects.getStatuses(projectId),
      this.store.getSettings(),
      this.store.getProjectTargets(projectId),
    ]);
    const wipCap = targets.wipPerMemberTarget ?? settings.wipCapPerMember;
    const doneIds = new Set(
      statuses.filter((s) => s.category === 'Done').map((s) => s.id),
    );
    const inProgIds = new Set(
      statuses.filter((s) => s.category === 'InProgress').map((s) => s.id),
    );
    const links = await this.workItems.listLinksForWorkItems(
      items.map((i) => i.id),
    );
    const blockedIds = this.findBlockedIds(items, links, doneIds);
    const users =
      memberIds.length > 0 ? await this.identity.findUsersByIds(memberIds) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));
    const nowMs = Date.now();

    return memberIds.map((uid) => {
      const open = items.filter(
        (i) => i.assigneeId === uid && !doneIds.has(i.statusId),
      );
      const inProgressCount = open.filter((i) => inProgIds.has(i.statusId)).length;
      const blockedCount = open.filter((i) => blockedIds.has(i.id)).length;
      const overdueCount = open.filter(
        (i) => i.dueDate !== null && i.dueDate.getTime() < nowMs,
      ).length;
      const storyPoints = open.reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);
      const estimatedHours = open.reduce(
        (sum, i) =>
          sum + (i.estimateHours ?? (i.storyPoints ?? 0) * HOURS_PER_POINT),
        0,
      );
      const u = userMap.get(uid);
      return {
        userId: uid,
        displayName: u?.displayName ?? 'Member',
        avatarUrl: u?.avatarUrl ?? null,
        openCount: open.length,
        inProgressCount,
        blockedCount,
        overdueCount,
        storyPoints: roundTo(storyPoints, 1),
        estimatedHours: roundTo(estimatedHours, 1),
        wipCap,
        loadLevel: computeLoadLevel(open.length, inProgressCount, wipCap),
      };
    });
  }

  private async computeMemberScore(
    userId: string,
    period: PerformancePeriod,
    projectIds: readonly string[],
  ): Promise<MemberPerformanceScoreDto> {
    const [user, settings] = await Promise.all([
      this.identity.findUserById(userId),
      this.store.getSettings(),
    ]);
    const now = new Date();
    const bounds = resolvePeriodBounds(period, settings.timezone, now, 0);

    const [items, statusCats] =
      projectIds.length > 0
        ? await Promise.all([
            this.workItems.listAllForProjects(projectIds, {
              includeArchived: true,
            }),
            this.projects.getStatusCategoriesForProjects(projectIds),
          ])
        : [[], new Map<string, WorkflowStatusCategory>()];

    // Counts Task and Bug only, assigned to userId
    const memberItems = items.filter(
      (i) =>
        i.assigneeId === userId && (i.type === 'Task' || i.type === 'Bug'),
    );
    const transitions = await this.workItems.listTransitionsForWorkItems(
      memberItems.map((i) => i.id),
    );
    const transByItem = this.groupTransitionsByItem(transitions);

    const doneIds = new Set<string>();
    for (const [sid, cat] of statusCats.entries()) {
      if (cat === 'Done') doneIds.add(sid);
    }

    // Reopens per item
    const reopensByItem = new Map<string, number>();
    for (const pid of projectIds) {
      const list = await this.workItems.listReopensByProject(pid);
      for (const r of list) {
        reopensByItem.set(
          r.workItemId,
          (reopensByItem.get(r.workItemId) ?? 0) + 1,
        );
      }
    }

    let completedItems = 0;
    let completedPoints = 0;
    let completedWithDuePoints = 0;
    let completedOnTimePoints = 0;
    let reopenPenaltyTotal = 0;
    let openItems = 0;
    let openWithDuePoints = 0;
    let overdueOpenItems = 0;
    let overdueOpenPoints = 0;

    // Previous 4 periods for output baseline
    const prevBounds = [1, 2, 3, 4].map((b) =>
      resolvePeriodBounds(period, settings.timezone, now, b),
    );
    const prevPoints = [0, 0, 0, 0];

    for (const item of memberItems) {
      const weight = item.storyPoints ?? 1;
      const isDone = doneIds.has(item.statusId);

      if (isDone) {
        const doneAt =
          this.findFirstTransitionTo(transByItem.get(item.id) ?? [], doneIds) ??
          item.updatedAt;
        if (doneAt >= bounds.start && doneAt < bounds.end) {
          completedItems += 1;
          completedPoints += weight;
          reopenPenaltyTotal += computeReopenPenalty(
            reopensByItem.get(item.id) ?? 0,
          );
          if (item.dueDate) {
            completedWithDuePoints += weight;
            if (doneAt.getTime() <= item.dueDate.getTime()) {
              completedOnTimePoints += weight;
            }
          }
        } else {
          for (let idx = 0; idx < prevBounds.length; idx += 1) {
            if (
              doneAt >= prevBounds[idx].start &&
              doneAt < prevBounds[idx].end
            ) {
              prevPoints[idx] += weight;
            }
          }
        }
      } else if (!item.isArchived) {
        openItems += 1;
        if (item.dueDate) {
          openWithDuePoints += weight;
          if (item.dueDate.getTime() < now.getTime()) {
            overdueOpenItems += 1;
            overdueOpenPoints += weight;
          }
        }
      }
    }

    const prev4Avg = prevPoints.reduce((a, b) => a + b, 0) / 4;
    const result = computePerformanceScore({
      completedWithDuePoints,
      completedOnTimePoints,
      completedPoints,
      reopenPenaltyTotal,
      prev4PeriodAvgPoints: prev4Avg,
      openWithDuePoints,
      overdueOpenPoints,
      weights: {
        onTime: settings.onTimeWeight,
        quality: settings.qualityWeight,
        output: settings.outputWeight,
        overdueControl: settings.overdueControlWeight,
      },
    });

    return {
      userId,
      displayName: user?.displayName ?? 'Member',
      avatarUrl: user?.avatarUrl ?? null,
      period,
      periodStart: bounds.start.toISOString(),
      periodEnd: bounds.end.toISOString(),
      timezone: settings.timezone,
      score: result.score,
      stage: result.stage,
      completedItems,
      completedPoints: roundTo(completedPoints, 1),
      reopenPenalty: roundTo(reopenPenaltyTotal, 1),
      openItems,
      overdueOpenItems,
      components: result.components,
    };
  }

  private groupTransitionsByItem(
    transitions: readonly WorkItemStatusTransition[],
  ): Map<string, WorkItemStatusTransition[]> {
    const map = new Map<string, WorkItemStatusTransition[]>();
    for (const tr of transitions) {
      const list = map.get(tr.workItemId) ?? [];
      list.push(tr);
      map.set(tr.workItemId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());
    }
    return map;
  }

  private findFirstTransitionTo(
    transitions: readonly WorkItemStatusTransition[],
    targetStatusIds: Set<string>,
  ): Date | null {
    for (const tr of transitions) {
      if (targetStatusIds.has(tr.toStatusId)) return tr.changedAt;
    }
    return null;
  }

  private findBlockedIds(
    allItems: readonly WorkItem[],
    links: ReadonlyArray<{
      sourceId: string;
      targetId: string;
      linkType: string;
    }>,
    doneIds: Set<string>,
  ): Set<string> {
    const itemById = new Map(allItems.map((i) => [i.id, i]));
    const blocked = new Set<string>();
    for (const lnk of links) {
      if (lnk.linkType === 'Blocks') {
        const blocker = itemById.get(lnk.sourceId);
        const target = itemById.get(lnk.targetId);
        if (
          blocker &&
          target &&
          !doneIds.has(blocker.statusId) &&
          !doneIds.has(target.statusId)
        ) {
          blocked.add(target.id);
        }
      } else if (lnk.linkType === 'IsBlockedBy') {
        const blocker = itemById.get(lnk.targetId);
        const target = itemById.get(lnk.sourceId);
        if (
          blocker &&
          target &&
          !doneIds.has(blocker.statusId) &&
          !doneIds.has(target.statusId)
        ) {
          blocked.add(target.id);
        }
      }
    }
    return blocked;
  }
}
