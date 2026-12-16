import { z } from 'zod';

export const TEST_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export type TestPriority = (typeof TEST_PRIORITIES)[number];

export const TEST_TYPES = [
  'Functional',
  'Regression',
  'Integration',
  'Performance',
  'Security',
  'Usability',
  'Smoke',
  'Other',
] as const;
export type TestType = (typeof TEST_TYPES)[number];

export const TEST_AUTOMATION_STATUSES = [
  'Manual',
  'PlannedForAutomation',
  'Automated',
] as const;
export type TestAutomationStatus = (typeof TEST_AUTOMATION_STATUSES)[number];

export const TEST_ENVIRONMENTS = [
  'Development',
  'QC',
  'UAT',
  'Staging',
  'Production',
] as const;
export type TestEnvironment = (typeof TEST_ENVIRONMENTS)[number];

export const TEST_RESULT_STATUSES = [
  'Passed',
  'Failed',
  'Blocked',
  'Skipped',
] as const;
export type TestResultStatus = (typeof TEST_RESULT_STATUSES)[number];

export const TEST_RUN_STATUSES = ['Active', 'Completed', 'Aborted'] as const;
export type TestRunStatus = (typeof TEST_RUN_STATUSES)[number];

export const testStepSchema = z.object({
  order: z.number().int().min(0),
  action: z.string().trim().min(1).max(2000),
  expected: z.string().trim().max(2000).default(''),
});
export type TestStepInput = z.infer<typeof testStepSchema>;

export const createTestCaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'A test case needs a title.')
    .max(500, 'Title must be at most 500 characters.'),
  description: z.string().max(10_000).nullable().optional(),
  preconditions: z.string().max(4000).nullable().optional(),
  steps: z.array(testStepSchema).max(100).default([]),
  priority: z.enum(TEST_PRIORITIES).default('Medium'),
  type: z.enum(TEST_TYPES).default('Functional'),
  automationStatus: z.enum(TEST_AUTOMATION_STATUSES).default('Manual'),
  estimatedMinutes: z
    .number()
    .refine((v) => v > 0, 'Estimated minutes must be more than 0.')
    .nullable()
    .optional(),
  workItemId: z.string().trim().min(1).nullable().optional(),
});
export type CreateTestCaseInput = z.infer<typeof createTestCaseSchema>;

export const updateTestCaseSchema = createTestCaseSchema.partial();
export type UpdateTestCaseInput = z.infer<typeof updateTestCaseSchema>;

export const createTestRunSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'A test run needs a name.')
    .max(300, 'Name must be at most 300 characters.'),
  description: z.string().max(4000).nullable().optional(),
  environment: z.enum(TEST_ENVIRONMENTS).default('QC'),
  sprintId: z.string().trim().min(1).nullable().optional(),
  testCaseIds: z.array(z.string().trim().min(1)).max(500).default([]),
});
export type CreateTestRunInput = z.infer<typeof createTestRunSchema>;

export const updateTestRunSchema = z.object({
  name: z.string().trim().min(1, 'A test run needs a name.').max(300).optional(),
  description: z.string().max(4000).nullable().optional(),
  environment: z.enum(TEST_ENVIRONMENTS).optional(),
  status: z.enum(TEST_RUN_STATUSES).optional(),
  sprintId: z.string().trim().min(1).nullable().optional(),
  testCaseIds: z.array(z.string().trim().min(1)).max(500).optional(),
});
export type UpdateTestRunInput = z.infer<typeof updateTestRunSchema>;

export const createTestResultSchema = z
  .object({
    testCaseId: z
      .string()
      .trim()
      .min(1, 'A result must say which test case was executed.'),
    testRunId: z.string().trim().min(1).nullable().optional(),
    sprintId: z.string().trim().min(1).nullable().optional(),
    status: z.enum(TEST_RESULT_STATUSES),
    environment: z.enum(TEST_ENVIRONMENTS).default('QC'),
    notes: z.string().max(5000).nullable().optional(),
    durationSeconds: z
      .number()
      .min(0, 'Duration cannot be negative.')
      .nullable()
      .optional(),
    startedAt: z.string().datetime({ offset: true }).optional(),
    finishedAt: z.string().datetime({ offset: true }).optional(),
    bugWorkItemId: z.string().trim().min(1).nullable().optional(),
  })
  .refine(
    (v) =>
      !v.startedAt ||
      !v.finishedAt ||
      new Date(v.finishedAt).getTime() >= new Date(v.startedAt).getTime(),
    {
      message: 'An execution cannot finish before it started.',
      path: ['finishedAt'],
    },
  );
export type CreateTestResultInput = z.infer<typeof createTestResultSchema>;

export interface TestCaseDto {
  id: string;
  projectId: string;
  key: string;
  title: string;
  description: string | null;
  preconditions: string | null;
  steps: TestStepInput[];
  priority: TestPriority;
  type: TestType;
  automationStatus: TestAutomationStatus;
  estimatedMinutes: number | null;
  workItemId: string | null;
  latestStatus: TestResultStatus | 'NotRun';
  executionCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TestRunTotalsDto {
  totalCases: number;
  passed: number;
  failed: number;
  blocked: number;
  skipped: number;
  notRun: number;
  passRate: number | null;
}

export interface TestRunDto {
  id: string;
  projectId: string;
  key: string;
  name: string;
  description: string | null;
  environment: TestEnvironment;
  status: TestRunStatus;
  sprintId: string | null;
  testCaseIds: string[];
  totals: TestRunTotalsDto;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TestResultDto {
  id: string;
  projectId: string;
  testCaseId: string;
  testCaseKey: string;
  testCaseTitle: string;
  testRunId: string | null;
  sprintId: string | null;
  executionSequence: number;
  status: TestResultStatus;
  environment: TestEnvironment;
  notes: string | null;
  durationSeconds: number | null;
  startedAt: string;
  finishedAt: string;
  executedBy: string;
  executedByName: string;
  bugWorkItemId: string | null;
  createdAt: string;
}
