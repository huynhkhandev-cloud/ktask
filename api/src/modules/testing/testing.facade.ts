import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateTestCaseInput,
  CreateTestResultInput,
  CreateTestRunInput,
  TestCaseDto,
  TestResultDto,
  TestRunDto,
  UpdateTestCaseInput,
  UpdateTestRunInput,
} from '@ktask/contracts';
import {
  TEST_CASE_REPOSITORY,
  TEST_RESULT_REPOSITORY,
  type TestCaseRepository,
  type TestResultRepository,
} from './application/ports/testing.repositories';
import { TestingUseCase } from './application/use-cases/testing.use-case';
import type { TestCase, TestResult } from './domain/testing.entity';

/** Public facade for Metrics engine (F12 TestResults source) and MCP. */
@Injectable()
export class TestingFacade {
  constructor(
    @Inject(TEST_CASE_REPOSITORY) private readonly cases: TestCaseRepository,
    @Inject(TEST_RESULT_REPOSITORY)
    private readonly results: TestResultRepository,
    private readonly useCase: TestingUseCase,
  ) {}

  async listVisibleResultsForProjects(
    projectIds: readonly string[],
  ): Promise<TestResult[]> {
    if (projectIds.length === 0) return [];
    const activeCaseIds = new Set<string>();
    for (const pid of projectIds) {
      const list = await this.cases.listByProject(pid);
      for (const tc of list) activeCaseIds.add(tc.id);
    }
    const raw = await this.results.listByProjects(projectIds);
    return raw.filter((r) => activeCaseIds.has(r.testCaseId));
  }

  listCasesByProject(projectId: string): Promise<TestCase[]> {
    return this.cases.listByProject(projectId);
  }

  // ---- User-scoped UseCase delegation for MCP ----

  listCases(
    actorId: string,
    projectId: string,
    workItemId?: string,
  ): Promise<TestCaseDto[]> {
    return this.useCase.listCases(actorId, projectId, workItemId);
  }

  getCase(
    actorId: string,
    projectId: string,
    id: string,
  ): Promise<TestCaseDto> {
    return this.useCase.getCase(actorId, projectId, id);
  }

  createCase(
    actorId: string,
    projectId: string,
    input: CreateTestCaseInput,
  ): Promise<TestCaseDto> {
    return this.useCase.createCase(actorId, projectId, input);
  }

  updateCase(
    actorId: string,
    projectId: string,
    id: string,
    input: UpdateTestCaseInput,
  ): Promise<TestCaseDto> {
    return this.useCase.updateCase(actorId, projectId, id, input);
  }

  deleteCase(actorId: string, projectId: string, id: string): Promise<void> {
    return this.useCase.deleteCase(actorId, projectId, id);
  }

  listRuns(actorId: string, projectId: string): Promise<TestRunDto[]> {
    return this.useCase.listRuns(actorId, projectId);
  }

  getRun(
    actorId: string,
    projectId: string,
    id: string,
  ): Promise<TestRunDto> {
    return this.useCase.getRun(actorId, projectId, id);
  }

  createRun(
    actorId: string,
    projectId: string,
    input: CreateTestRunInput,
  ): Promise<TestRunDto> {
    return this.useCase.createRun(actorId, projectId, input);
  }

  updateRun(
    actorId: string,
    projectId: string,
    id: string,
    input: UpdateTestRunInput,
  ): Promise<TestRunDto> {
    return this.useCase.updateRun(actorId, projectId, id, input);
  }

  deleteRun(actorId: string, projectId: string, id: string): Promise<void> {
    return this.useCase.deleteRun(actorId, projectId, id);
  }

  listResults(
    actorId: string,
    projectId: string,
    filter?: { testCaseId?: string; testRunId?: string },
  ): Promise<TestResultDto[]> {
    return this.useCase.listResults(actorId, projectId, filter);
  }

  recordResult(
    actorId: string,
    projectId: string,
    input: CreateTestResultInput,
  ): Promise<TestResultDto> {
    return this.useCase.recordResult(actorId, projectId, input);
  }

  deleteResult(actorId: string, projectId: string, id: string): Promise<void> {
    return this.useCase.deleteResult(actorId, projectId, id);
  }
}
