import type {
  TestAutomationStatus,
  TestEnvironment,
  TestPriority,
  TestResultStatus,
  TestRunStatus,
  TestStepInput,
  TestType,
} from '@ktask/contracts';
import type { TestCase, TestResult, TestRun } from '../../domain/testing.entity';

export const TEST_CASE_REPOSITORY = Symbol('TestCaseRepository');
export const TEST_RUN_REPOSITORY = Symbol('TestRunRepository');
export const TEST_RESULT_REPOSITORY = Symbol('TestResultRepository');

export interface TestCaseRepository {
  listByProject(
    projectId: string,
    filters?: { workItemId?: string },
  ): Promise<TestCase[]>;
  findById(projectId: string, id: string): Promise<TestCase | null>;
  create(input: {
    id: string;
    projectId: string;
    key: string;
    title: string;
    description: string | null;
    preconditions: string | null;
    steps: readonly TestStepInput[];
    priority: TestPriority;
    type: TestType;
    automationStatus: TestAutomationStatus;
    estimatedMinutes: number | null;
    workItemId: string | null;
    actorId: string;
  }): Promise<TestCase>;
  update(
    projectId: string,
    id: string,
    patch: Partial<{
      title: string;
      description: string | null;
      preconditions: string | null;
      steps: readonly TestStepInput[];
      priority: TestPriority;
      type: TestType;
      automationStatus: TestAutomationStatus;
      estimatedMinutes: number | null;
      workItemId: string | null;
    }>,
  ): Promise<TestCase | null>;
  softDelete(projectId: string, id: string): Promise<boolean>;
}

export interface TestRunRepository {
  listByProject(projectId: string, status?: TestRunStatus): Promise<TestRun[]>;
  findById(projectId: string, id: string): Promise<TestRun | null>;
  create(input: {
    id: string;
    projectId: string;
    key: string;
    name: string;
    description: string | null;
    environment: TestEnvironment;
    sprintId: string | null;
    testCaseIds: readonly string[];
    actorId: string;
  }): Promise<TestRun>;
  update(
    projectId: string,
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      environment: TestEnvironment;
      status: TestRunStatus;
      sprintId: string | null;
      testCaseIds: readonly string[];
    }>,
  ): Promise<TestRun | null>;
  softDelete(projectId: string, id: string): Promise<boolean>;
}

export interface TestResultRepository {
  listByProject(
    projectId: string,
    filters?: { testCaseId?: string; testRunId?: string; sprintId?: string },
  ): Promise<TestResult[]>;
  listByProjects(projectIds: readonly string[]): Promise<TestResult[]>;
  findById(projectId: string, id: string): Promise<TestResult | null>;
  appendWithNextSequence(input: {
    id: string;
    projectId: string;
    testCaseId: string;
    testRunId: string | null;
    sprintId: string | null;
    status: TestResultStatus;
    environment: TestEnvironment;
    notes: string | null;
    durationSeconds: number | null;
    startedAt: Date;
    finishedAt: Date;
    executedBy: string;
    bugWorkItemId: string | null;
  }): Promise<TestResult>;
  detachRun(projectId: string, testRunId: string): Promise<void>;
  deleteById(projectId: string, id: string): Promise<boolean>;
}
