import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  TestAutomationStatus,
  TestEnvironment,
  TestPriority,
  TestResultStatus,
  TestRunStatus,
  TestStepInput,
  TestType,
} from '@ktask/contracts';
import type {
  TestCaseRepository,
  TestResultRepository,
  TestRunRepository,
} from '../../application/ports/testing.repositories';
import type { TestCase, TestResult, TestRun } from '../../domain/testing.entity';
import {
  TEST_CASE_MODEL_NAME,
  TEST_RESULT_MODEL_NAME,
  TEST_RUN_MODEL_NAME,
  type TestCaseDocument,
  type TestResultDocument,
  type TestRunDocument,
} from './testing.schemas';

const toCase = (doc: TestCaseDocument): TestCase => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  key: doc.key,
  title: doc.title,
  description: doc.description,
  preconditions: doc.preconditions,
  steps: doc.steps.map((s) => ({ ...s })),
  priority: doc.priority,
  type: doc.type,
  automationStatus: doc.automation_status,
  estimatedMinutes: doc.estimated_minutes,
  workItemId: doc.work_item_id,
  createdBy: doc.created_by,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toRun = (doc: TestRunDocument): TestRun => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  key: doc.key,
  name: doc.name,
  description: doc.description,
  environment: doc.environment,
  status: doc.status,
  sprintId: doc.sprint_id,
  testCaseIds: [...doc.test_case_ids],
  createdBy: doc.created_by,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toResult = (doc: TestResultDocument): TestResult => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  testCaseId: doc.test_case_id,
  testRunId: doc.test_run_id,
  sprintId: doc.sprint_id,
  executionSequence: doc.execution_sequence,
  status: doc.status,
  environment: doc.environment,
  notes: doc.notes,
  durationSeconds: doc.duration_seconds,
  startedAt: doc.started_at,
  finishedAt: doc.finished_at,
  executedBy: doc.executed_by,
  bugWorkItemId: doc.bug_work_item_id,
  createdAt: doc.created_at,
});

@Injectable()
export class MongoTestCaseRepository implements TestCaseRepository {
  constructor(
    @InjectModel(TEST_CASE_MODEL_NAME)
    private readonly model: Model<TestCaseDocument>,
  ) {}

  async listByProject(
    projectId: string,
    filters?: { workItemId?: string },
  ): Promise<TestCase[]> {
    const query: Record<string, unknown> = { project_id: projectId };
    if (filters?.workItemId) query.work_item_id = filters.workItemId;
    const docs = await this.model
      .find(query)
      .sort({ created_at: -1 })
      .lean<TestCaseDocument[]>()
      .exec();
    return docs.map(toCase);
  }

  async findById(projectId: string, id: string): Promise<TestCase | null> {
    const doc = await this.model
      .findOne({ _id: id, project_id: projectId })
      .lean<TestCaseDocument>()
      .exec();
    return doc ? toCase(doc) : null;
  }

  async create(input: {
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
  }): Promise<TestCase> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      key: input.key,
      title: input.title,
      description: input.description,
      preconditions: input.preconditions,
      steps: input.steps.map((s) => ({ ...s })),
      priority: input.priority,
      type: input.type,
      automation_status: input.automationStatus,
      estimated_minutes: input.estimatedMinutes,
      work_item_id: input.workItemId,
      created_by: input.actorId,
    });
    return toCase(created.toObject());
  }

  async update(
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
  ): Promise<TestCase | null> {
    const set: Record<string, unknown> = {};
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.preconditions !== undefined) set.preconditions = patch.preconditions;
    if (patch.steps !== undefined) set.steps = patch.steps.map((s) => ({ ...s }));
    if (patch.priority !== undefined) set.priority = patch.priority;
    if (patch.type !== undefined) set.type = patch.type;
    if (patch.automationStatus !== undefined)
      set.automation_status = patch.automationStatus;
    if (patch.estimatedMinutes !== undefined)
      set.estimated_minutes = patch.estimatedMinutes;
    if (patch.workItemId !== undefined) set.work_item_id = patch.workItemId;

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, project_id: projectId },
        { $set: set },
        { returnDocument: 'after' },
      )
      .lean<TestCaseDocument>()
      .exec();
    return doc ? toCase(doc) : null;
  }

  async softDelete(projectId: string, id: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id, project_id: projectId },
        { $set: { is_deleted: true, deleted_at: new Date() } },
      )
      .exec();
    return res.modifiedCount > 0;
  }
}

@Injectable()
export class MongoTestRunRepository implements TestRunRepository {
  constructor(
    @InjectModel(TEST_RUN_MODEL_NAME)
    private readonly model: Model<TestRunDocument>,
  ) {}

  async listByProject(
    projectId: string,
    status?: TestRunStatus,
  ): Promise<TestRun[]> {
    const filter: Record<string, unknown> = { project_id: projectId };
    if (status) filter.status = status;
    const docs = await this.model
      .find(filter)
      .sort({ created_at: -1 })
      .lean<TestRunDocument[]>()
      .exec();
    return docs.map(toRun);
  }

  async findById(projectId: string, id: string): Promise<TestRun | null> {
    const doc = await this.model
      .findOne({ _id: id, project_id: projectId })
      .lean<TestRunDocument>()
      .exec();
    return doc ? toRun(doc) : null;
  }

  async create(input: {
    id: string;
    projectId: string;
    key: string;
    name: string;
    description: string | null;
    environment: TestEnvironment;
    sprintId: string | null;
    testCaseIds: readonly string[];
    actorId: string;
  }): Promise<TestRun> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      key: input.key,
      name: input.name,
      description: input.description,
      environment: input.environment,
      status: 'Active',
      sprint_id: input.sprintId,
      test_case_ids: [...input.testCaseIds],
      created_by: input.actorId,
    });
    return toRun(created.toObject());
  }

  async update(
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
  ): Promise<TestRun | null> {
    const set: Record<string, unknown> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.environment !== undefined) set.environment = patch.environment;
    if (patch.status !== undefined) set.status = patch.status;
    if (patch.sprintId !== undefined) set.sprint_id = patch.sprintId;
    if (patch.testCaseIds !== undefined) set.test_case_ids = [...patch.testCaseIds];

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, project_id: projectId },
        { $set: set },
        { returnDocument: 'after' },
      )
      .lean<TestRunDocument>()
      .exec();
    return doc ? toRun(doc) : null;
  }

  async softDelete(projectId: string, id: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id, project_id: projectId },
        { $set: { is_deleted: true, deleted_at: new Date() } },
      )
      .exec();
    return res.modifiedCount > 0;
  }
}

@Injectable()
export class MongoTestResultRepository implements TestResultRepository {
  constructor(
    @InjectModel(TEST_RESULT_MODEL_NAME)
    private readonly model: Model<TestResultDocument>,
  ) {}

  async listByProject(
    projectId: string,
    filters?: { testCaseId?: string; testRunId?: string; sprintId?: string },
  ): Promise<TestResult[]> {
    const query: Record<string, unknown> = { project_id: projectId };
    if (filters?.testCaseId) query.test_case_id = filters.testCaseId;
    if (filters?.testRunId) query.test_run_id = filters.testRunId;
    if (filters?.sprintId) query.sprint_id = filters.sprintId;
    const docs = await this.model
      .find(query)
      .sort({ created_at: -1, execution_sequence: -1 })
      .lean<TestResultDocument[]>()
      .exec();
    return docs.map(toResult);
  }

  async listByProjects(projectIds: readonly string[]): Promise<TestResult[]> {
    if (projectIds.length === 0) return [];
    const docs = await this.model
      .find({ project_id: { $in: [...projectIds] } })
      .sort({ created_at: -1 })
      .lean<TestResultDocument[]>()
      .exec();
    return docs.map(toResult);
  }

  async findById(projectId: string, id: string): Promise<TestResult | null> {
    const doc = await this.model
      .findOne({ _id: id, project_id: projectId })
      .lean<TestResultDocument>()
      .exec();
    return doc ? toResult(doc) : null;
  }

  /**
   * Append-only insert with retry on duplicate (workspace_id, test_case_id, execution_sequence).
   */
  async appendWithNextSequence(input: {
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
  }): Promise<TestResult> {
    const maxAttempts = 5;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const latest = await this.model
        .findOne({ test_case_id: input.testCaseId })
        .sort({ execution_sequence: -1 })
        .select({ execution_sequence: 1 })
        .lean<{ execution_sequence: number }>()
        .exec();
      const nextSeq = (latest?.execution_sequence ?? 0) + 1;
      try {
        const created = await this.model.create({
          _id: input.id,
          project_id: input.projectId,
          test_case_id: input.testCaseId,
          test_run_id: input.testRunId,
          sprint_id: input.sprintId,
          execution_sequence: nextSeq,
          status: input.status,
          environment: input.environment,
          notes: input.notes,
          duration_seconds: input.durationSeconds,
          started_at: input.startedAt,
          finished_at: input.finishedAt,
          executed_by: input.executedBy,
          bug_work_item_id: input.bugWorkItemId,
          created_at: new Date(),
        });
        return toResult(created.toObject());
      } catch (err) {
        if ((err as { code?: number })?.code === 11000 && attempt < maxAttempts - 1) {
          continue;
        }
        throw err;
      }
    }
    throw new Error('Could not allocate execution sequence.');
  }

  async detachRun(projectId: string, testRunId: string): Promise<void> {
    await this.model
      .updateMany(
        { project_id: projectId, test_run_id: testRunId },
        { $set: { test_run_id: null } },
      )
      .exec();
  }

  async deleteById(projectId: string, id: string): Promise<boolean> {
    const res = await this.model
      .deleteOne({ _id: id, project_id: projectId })
      .exec();
    return (res.deletedCount ?? 0) > 0;
  }
}
