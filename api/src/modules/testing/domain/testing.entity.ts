import type {
  TestAutomationStatus,
  TestEnvironment,
  TestPriority,
  TestResultStatus,
  TestRunStatus,
  TestStepInput,
  TestType,
} from '@ktask/contracts';

export interface TestCase {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly key: string;
  readonly title: string;
  readonly description: string | null;
  readonly preconditions: string | null;
  readonly steps: readonly TestStepInput[];
  readonly priority: TestPriority;
  readonly type: TestType;
  readonly automationStatus: TestAutomationStatus;
  readonly estimatedMinutes: number | null;
  readonly workItemId: string | null;
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface TestRun {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly key: string;
  readonly name: string;
  readonly description: string | null;
  readonly environment: TestEnvironment;
  readonly status: TestRunStatus;
  readonly sprintId: string | null;
  readonly testCaseIds: readonly string[];
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface TestResult {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly testCaseId: string;
  readonly testRunId: string | null;
  readonly sprintId: string | null;
  readonly executionSequence: number;
  readonly status: TestResultStatus;
  readonly environment: TestEnvironment;
  readonly notes: string | null;
  readonly durationSeconds: number | null;
  readonly startedAt: Date;
  readonly finishedAt: Date;
  readonly executedBy: string;
  readonly bugWorkItemId: string | null;
  readonly createdAt: Date;
}
