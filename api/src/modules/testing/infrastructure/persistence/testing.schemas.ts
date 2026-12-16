import { Schema } from 'mongoose';
import {
  TEST_AUTOMATION_STATUSES,
  TEST_ENVIRONMENTS,
  TEST_PRIORITIES,
  TEST_RESULT_STATUSES,
  TEST_RUN_STATUSES,
  TEST_TYPES,
  type TestAutomationStatus,
  type TestEnvironment,
  type TestPriority,
  type TestResultStatus,
  type TestRunStatus,
  type TestType,
} from '@ktask/contracts';
import { softDeletePlugin } from '../../../../core/database/soft-delete.plugin';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';

export const TEST_CASE_MODEL_NAME = 'TestCase';
export const TEST_RUN_MODEL_NAME = 'TestRun';
export const TEST_RESULT_MODEL_NAME = 'TestResult';

export interface TestCaseDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  key: string;
  title: string;
  description: string | null;
  preconditions: string | null;
  steps: Array<{ order: number; action: string; expected: string }>;
  priority: TestPriority;
  type: TestType;
  automation_status: TestAutomationStatus;
  estimated_minutes: number | null;
  work_item_id: string | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

const TestStepSubSchema = new Schema(
  {
    order: { type: Number, required: true },
    action: { type: String, required: true },
    expected: { type: String, default: '' },
  },
  { _id: false },
);

export const TestCaseSchema = new Schema<TestCaseDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    key: { type: String, required: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    preconditions: { type: String, default: null },
    steps: { type: [TestStepSubSchema], default: [] },
    priority: { type: String, enum: [...TEST_PRIORITIES], default: 'Medium' },
    type: { type: String, enum: [...TEST_TYPES], default: 'Functional' },
    automation_status: {
      type: String,
      enum: [...TEST_AUTOMATION_STATUSES],
      default: 'Manual',
    },
    estimated_minutes: { type: Number, default: null },
    work_item_id: { type: String, default: null },
    created_by: { type: String, required: true },
  },
  {
    collection: 'test_cases',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
TestCaseSchema.plugin(workspacePlugin);
TestCaseSchema.plugin(softDeletePlugin);
TestCaseSchema.index(
  { workspace_id: 1, project_id: 1, key: 1 },
  { unique: true, name: 'uq_test_cases_project_key' },
);
TestCaseSchema.index(
  { workspace_id: 1, project_id: 1, work_item_id: 1 },
  { name: 'idx_test_cases_work_item_id' },
);

export interface TestRunDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  key: string;
  name: string;
  description: string | null;
  environment: TestEnvironment;
  status: TestRunStatus;
  sprint_id: string | null;
  test_case_ids: string[];
  created_by: string;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
  deleted_at: Date | null;
}

export const TestRunSchema = new Schema<TestRunDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    key: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    environment: { type: String, enum: [...TEST_ENVIRONMENTS], default: 'QC' },
    status: { type: String, enum: [...TEST_RUN_STATUSES], default: 'Active' },
    sprint_id: { type: String, default: null },
    test_case_ids: { type: [String], default: [] },
    created_by: { type: String, required: true },
  },
  {
    collection: 'test_runs',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
TestRunSchema.plugin(workspacePlugin);
TestRunSchema.plugin(softDeletePlugin);
TestRunSchema.index(
  { workspace_id: 1, project_id: 1, key: 1 },
  { unique: true, name: 'uq_test_runs_project_key' },
);

export interface TestResultDocument {
  _id: string;
  workspace_id: string;
  project_id: string;
  test_case_id: string;
  test_run_id: string | null;
  sprint_id: string | null;
  execution_sequence: number;
  status: TestResultStatus;
  environment: TestEnvironment;
  notes: string | null;
  duration_seconds: number | null;
  started_at: Date;
  finished_at: Date;
  executed_by: string;
  bug_work_item_id: string | null;
  created_at: Date;
}

export const TestResultSchema = new Schema<TestResultDocument>(
  {
    _id: { type: String, required: true },
    project_id: { type: String, required: true },
    test_case_id: { type: String, required: true },
    test_run_id: { type: String, default: null },
    sprint_id: { type: String, default: null },
    execution_sequence: { type: Number, required: true },
    status: { type: String, enum: [...TEST_RESULT_STATUSES], required: true },
    environment: { type: String, enum: [...TEST_ENVIRONMENTS], default: 'QC' },
    notes: { type: String, default: null },
    duration_seconds: { type: Number, default: null },
    started_at: { type: Date, required: true },
    finished_at: { type: Date, required: true },
    executed_by: { type: String, required: true },
    bug_work_item_id: { type: String, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'test_results', versionKey: false },
);
TestResultSchema.plugin(workspacePlugin);
TestResultSchema.index(
  { workspace_id: 1, test_case_id: 1, execution_sequence: 1 },
  { unique: true, name: 'uq_test_results_case_sequence' },
);
TestResultSchema.index(
  { workspace_id: 1, project_id: 1, test_run_id: 1 },
  { name: 'idx_test_results_project_run' },
);
TestResultSchema.index(
  { workspace_id: 1, project_id: 1, sprint_id: 1 },
  { name: 'idx_test_results_project_sprint' },
);
