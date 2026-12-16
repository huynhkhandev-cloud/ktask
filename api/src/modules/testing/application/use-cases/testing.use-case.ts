import { Inject, Injectable } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';
import type {
  CreateTestCaseInput,
  CreateTestResultInput,
  CreateTestRunInput,
  TestCaseDto,
  TestResultDto,
  TestRunDto,
  TestRunStatus,
  UpdateTestCaseInput,
  UpdateTestRunInput,
} from '@ktask/contracts';
import { CounterService } from '../../../../core/database/counter.service';
import {
  BadRequestError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { IdentityFacade } from '../../../identity';
import { PlanningFacade } from '../../../planning';
import { ProjectsFacade } from '../../../projects';
import { WorkItemsFacade } from '../../../work-items';
import type { TestCase, TestResult, TestRun } from '../../domain/testing.entity';
import { computeRunTotals } from '../../domain/testing.policy';
import {
  TEST_CASE_REPOSITORY,
  TEST_RESULT_REPOSITORY,
  TEST_RUN_REPOSITORY,
  type TestCaseRepository,
  type TestResultRepository,
  type TestRunRepository,
} from '../ports/testing.repositories';

@Injectable()
export class TestingUseCase {
  constructor(
    @Inject(TEST_CASE_REPOSITORY) private readonly cases: TestCaseRepository,
    @Inject(TEST_RUN_REPOSITORY) private readonly runs: TestRunRepository,
    @Inject(TEST_RESULT_REPOSITORY)
    private readonly results: TestResultRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly counters: CounterService,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly planning: PlanningFacade,
    private readonly identity: IdentityFacade,
  ) {}

  // ---- Test Cases ----

  async listCases(
    actorId: string,
    projectId: string,
    workItemId?: string,
  ): Promise<TestCaseDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const [caseList, allResults] = await Promise.all([
      this.cases.listByProject(projectId, { workItemId }),
      this.results.listByProject(projectId),
    ]);
    return this.enrichCases(caseList, allResults);
  }

  async getCase(
    actorId: string,
    projectId: string,
    id: string,
  ): Promise<TestCaseDto> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const tc = await this.cases.findById(projectId, id);
    if (!tc) throw new NotFoundError('Test case not found.');
    const res = await this.results.listByProject(projectId, { testCaseId: id });
    return this.enrichCases([tc], res)[0];
  }

  async createCase(
    actorId: string,
    projectId: string,
    input: CreateTestCaseInput,
  ): Promise<TestCaseDto> {
    await this.projects.ensurePermission(projectId, actorId, 'WorkItemWrite');
    await this.entitlements.ensureFeature('Testing');

    if (input.workItemId) {
      const wi = await this.workItems.findById(input.workItemId);
      if (!wi || wi.projectId !== projectId) {
        throw new BadRequestError(
          'A test case can only cover a work item in the same project.',
        );
      }
    }

    const seq = await this.counters.next('test_case', projectId);
    const created = await this.cases.create({
      id: uuidv7(),
      projectId,
      key: `TC-${seq}`,
      title: input.title,
      description: input.description ?? null,
      preconditions: input.preconditions ?? null,
      steps: input.steps,
      priority: input.priority,
      type: input.type,
      automationStatus: input.automationStatus,
      estimatedMinutes: input.estimatedMinutes ?? null,
      workItemId: input.workItemId ?? null,
      actorId,
    });
    return this.enrichCases([created], [])[0];
  }

  async updateCase(
    actorId: string,
    projectId: string,
    id: string,
    input: UpdateTestCaseInput,
  ): Promise<TestCaseDto> {
    await this.projects.ensurePermission(projectId, actorId, 'WorkItemWrite');
    if (input.workItemId) {
      const wi = await this.workItems.findById(input.workItemId);
      if (!wi || wi.projectId !== projectId) {
        throw new BadRequestError(
          'A test case can only cover a work item in the same project.',
        );
      }
    }
    const updated = await this.cases.update(projectId, id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.preconditions !== undefined
        ? { preconditions: input.preconditions }
        : {}),
      ...(input.steps !== undefined ? { steps: input.steps } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.automationStatus !== undefined
        ? { automationStatus: input.automationStatus }
        : {}),
      ...(input.estimatedMinutes !== undefined
        ? { estimatedMinutes: input.estimatedMinutes }
        : {}),
      ...(input.workItemId !== undefined
        ? { workItemId: input.workItemId }
        : {}),
    });
    if (!updated) throw new NotFoundError('Test case not found.');
    const res = await this.results.listByProject(projectId, { testCaseId: id });
    return this.enrichCases([updated], res)[0];
  }

  async deleteCase(
    actorId: string,
    projectId: string,
    id: string,
  ): Promise<void> {
    await this.projects.ensurePermission(projectId, actorId, 'WorkItemDelete');
    const deleted = await this.cases.softDelete(projectId, id);
    if (!deleted) throw new NotFoundError('Test case not found.');
  }

  // ---- Test Runs ----

  async listRuns(
    actorId: string,
    projectId: string,
    status?: TestRunStatus,
  ): Promise<TestRunDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const [runList, activeCases, allResults] = await Promise.all([
      this.runs.listByProject(projectId, status),
      this.cases.listByProject(projectId),
      this.results.listByProject(projectId),
    ]);
    const activeCaseIds = new Set(activeCases.map((c) => c.id));
    const visibleResults = allResults.filter((r) =>
      activeCaseIds.has(r.testCaseId),
    );
    return runList.map((run) =>
      this.toRunDto(run, activeCaseIds, visibleResults),
    );
  }

  async getRun(
    actorId: string,
    projectId: string,
    id: string,
  ): Promise<TestRunDto> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const run = await this.runs.findById(projectId, id);
    if (!run) throw new NotFoundError('Test run not found.');
    const [activeCases, runResults] = await Promise.all([
      this.cases.listByProject(projectId),
      this.results.listByProject(projectId, { testRunId: id }),
    ]);
    const activeCaseIds = new Set(activeCases.map((c) => c.id));
    const visibleResults = runResults.filter((r) =>
      activeCaseIds.has(r.testCaseId),
    );
    return this.toRunDto(run, activeCaseIds, visibleResults);
  }

  async createRun(
    actorId: string,
    projectId: string,
    input: CreateTestRunInput,
  ): Promise<TestRunDto> {
    await this.projects.ensurePermission(projectId, actorId, 'WorkItemWrite');
    await this.entitlements.ensureFeature('Testing');

    if (input.sprintId) {
      const sprint = await this.planning.findSprintById(input.sprintId);
      if (!sprint || sprint.projectId !== projectId) {
        throw new BadRequestError('Sprint must belong to this project.');
      }
    }

    const activeCases = await this.cases.listByProject(projectId);
    const activeCaseIds = new Set(activeCases.map((c) => c.id));
    const validCaseIds = Array.from(new Set(input.testCaseIds)).filter((cid) =>
      activeCaseIds.has(cid),
    );

    const seq = await this.counters.next('test_run', projectId);
    const created = await this.runs.create({
      id: uuidv7(),
      projectId,
      key: `TR-${seq}`,
      name: input.name,
      description: input.description ?? null,
      environment: input.environment,
      sprintId: input.sprintId ?? null,
      testCaseIds: validCaseIds,
      actorId,
    });
    return this.toRunDto(created, activeCaseIds, []);
  }

  async updateRun(
    actorId: string,
    projectId: string,
    id: string,
    input: UpdateTestRunInput,
  ): Promise<TestRunDto> {
    await this.projects.ensurePermission(projectId, actorId, 'WorkItemWrite');
    if (input.sprintId) {
      const sprint = await this.planning.findSprintById(input.sprintId);
      if (!sprint || sprint.projectId !== projectId) {
        throw new BadRequestError('Sprint must belong to this project.');
      }
    }
    const updated = await this.runs.update(projectId, id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.environment !== undefined
        ? { environment: input.environment }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.sprintId !== undefined ? { sprintId: input.sprintId } : {}),
      ...(input.testCaseIds !== undefined
        ? { testCaseIds: Array.from(new Set(input.testCaseIds)) }
        : {}),
    });
    if (!updated) throw new NotFoundError('Test run not found.');
    const [activeCases, runResults] = await Promise.all([
      this.cases.listByProject(projectId),
      this.results.listByProject(projectId, { testRunId: id }),
    ]);
    const activeCaseIds = new Set(activeCases.map((c) => c.id));
    return this.toRunDto(
      updated,
      activeCaseIds,
      runResults.filter((r) => activeCaseIds.has(r.testCaseId)),
    );
  }

  async deleteRun(
    actorId: string,
    projectId: string,
    id: string,
  ): Promise<void> {
    await this.projects.ensurePermission(projectId, actorId, 'WorkItemDelete');
    const deleted = await this.runs.softDelete(projectId, id);
    if (!deleted) throw new NotFoundError('Test run not found.');
    // Deleting a run detaches its results (keeps results intact with testRunId = null)
    await this.results.detachRun(projectId, id);
  }

  // ---- Test Results (append-only) ----

  async listResults(
    actorId: string,
    projectId: string,
    filters?: { testCaseId?: string; testRunId?: string; sprintId?: string },
  ): Promise<TestResultDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const [activeCases, rawResults] = await Promise.all([
      this.cases.listByProject(projectId),
      this.results.listByProject(projectId, filters),
    ]);
    const caseMap = new Map(activeCases.map((c) => [c.id, c]));
    // Hide results belonging to soft-deleted cases
    const visible = rawResults.filter((r) => caseMap.has(r.testCaseId));
    return this.toResultDtos(visible, caseMap);
  }

  async recordResult(
    actorId: string,
    projectId: string,
    input: CreateTestResultInput,
  ): Promise<TestResultDto> {
    await this.projects.ensurePermission(projectId, actorId, 'WorkItemWrite');
    const tc = await this.cases.findById(projectId, input.testCaseId);
    if (!tc) {
      throw new BadRequestError('Test case not found in this project.');
    }

    let resolvedSprintId = input.sprintId ?? null;
    if (input.testRunId) {
      const run = await this.runs.findById(projectId, input.testRunId);
      if (!run) {
        throw new BadRequestError('Test run not found in this project.');
      }
      if (!resolvedSprintId) resolvedSprintId = run.sprintId;
    }

    if (resolvedSprintId) {
      const sprint = await this.planning.findSprintById(resolvedSprintId);
      if (!sprint || sprint.projectId !== projectId) {
        throw new BadRequestError('Sprint must belong to this project.');
      }
    }

    if (input.bugWorkItemId) {
      const bug = await this.workItems.findById(input.bugWorkItemId);
      if (!bug || bug.projectId !== projectId || bug.type !== 'Bug') {
        throw new BadRequestError(
          'Linked defect must be a Bug in the same project.',
        );
      }
    }

    const now = new Date();
    const startedAt = input.startedAt ? new Date(input.startedAt) : now;
    const finishedAt = input.finishedAt ? new Date(input.finishedAt) : now;
    if (finishedAt.getTime() < startedAt.getTime()) {
      throw new BadRequestError('An execution cannot finish before it started.');
    }

    const created = await this.results.appendWithNextSequence({
      id: uuidv7(),
      projectId,
      testCaseId: tc.id,
      testRunId: input.testRunId ?? null,
      sprintId: resolvedSprintId,
      status: input.status,
      environment: input.environment,
      notes: input.notes ?? null,
      durationSeconds: input.durationSeconds ?? null,
      startedAt,
      finishedAt,
      executedBy: actorId,
      bugWorkItemId: input.bugWorkItemId ?? null,
    });

    const [dto] = await this.toResultDtos([created], new Map([[tc.id, tc]]));
    return dto;
  }

  async deleteResult(
    actorId: string,
    projectId: string,
    id: string,
  ): Promise<void> {
    await this.projects.ensurePermission(projectId, actorId, 'WorkItemDelete');
    const deleted = await this.results.deleteById(projectId, id);
    if (!deleted) throw new NotFoundError('Test result not found.');
  }

  // ---- Helpers ----

  private enrichCases(
    cases: readonly TestCase[],
    allResults: readonly TestResult[],
  ): TestCaseDto[] {
    const byCase = new Map<string, TestResult[]>();
    for (const r of allResults) {
      const list = byCase.get(r.testCaseId) ?? [];
      list.push(r);
      byCase.set(r.testCaseId, list);
    }

    return cases.map((tc) => {
      const list = byCase.get(tc.id) ?? [];
      let latest: TestResult | null = null;
      for (const r of list) {
        if (!latest || r.executionSequence > latest.executionSequence) {
          latest = r;
        }
      }
      return {
        id: tc.id,
        projectId: tc.projectId,
        key: tc.key,
        title: tc.title,
        description: tc.description,
        preconditions: tc.preconditions,
        steps: tc.steps.map((s) => ({ ...s })),
        priority: tc.priority,
        type: tc.type,
        automationStatus: tc.automationStatus,
        estimatedMinutes: tc.estimatedMinutes,
        workItemId: tc.workItemId,
        latestStatus: latest ? latest.status : 'NotRun',
        executionCount: list.length,
        createdBy: tc.createdBy,
        createdAt: tc.createdAt.toISOString(),
        updatedAt: tc.updatedAt.toISOString(),
      };
    });
  }

  private toRunDto(
    run: TestRun,
    activeCaseIds: Set<string>,
    visibleResults: readonly TestResult[],
  ): TestRunDto {
    const runCaseIds = run.testCaseIds.filter((id) => activeCaseIds.has(id));
    const runResults = visibleResults.filter((r) => r.testRunId === run.id);
    return {
      id: run.id,
      projectId: run.projectId,
      key: run.key,
      name: run.name,
      description: run.description,
      environment: run.environment,
      status: run.status,
      sprintId: run.sprintId,
      testCaseIds: runCaseIds,
      totals: computeRunTotals(runCaseIds, runResults),
      createdBy: run.createdBy,
      createdAt: run.createdAt.toISOString(),
      updatedAt: run.updatedAt.toISOString(),
    };
  }

  private async toResultDtos(
    list: readonly TestResult[],
    caseMap: Map<string, TestCase>,
  ): Promise<TestResultDto[]> {
    const userIds = Array.from(new Set(list.map((r) => r.executedBy)));
    const users =
      userIds.length > 0 ? await this.identity.findUsersByIds(userIds) : [];
    const userMap = new Map(users.map((u) => [u.id, u.displayName]));

    return list.map((r) => {
      const tc = caseMap.get(r.testCaseId);
      return {
        id: r.id,
        projectId: r.projectId,
        testCaseId: r.testCaseId,
        testCaseKey: tc?.key ?? 'TC',
        testCaseTitle: tc?.title ?? 'Test Case',
        testRunId: r.testRunId,
        sprintId: r.sprintId,
        executionSequence: r.executionSequence,
        status: r.status,
        environment: r.environment,
        notes: r.notes,
        durationSeconds: r.durationSeconds,
        startedAt: r.startedAt.toISOString(),
        finishedAt: r.finishedAt.toISOString(),
        executedBy: r.executedBy,
        executedByName: userMap.get(r.executedBy) ?? 'User',
        bugWorkItemId: r.bugWorkItemId,
        createdAt: r.createdAt.toISOString(),
      };
    });
  }
}
