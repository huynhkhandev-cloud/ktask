import type { MetricDirection, MetricSpec } from '@ktask/contracts';

export interface BuiltInMetricSeed {
  readonly id: string;
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly direction: MetricDirection;
  readonly isPublicApiEnabled: boolean;
  readonly spec: MetricSpec;
}

/** Fixed deterministic IDs for all 14 built-in metrics specified in F12. */
export const BUILT_IN_METRICS: readonly BuiltInMetricSeed[] = [
  {
    id: '01900000-0000-7000-8000-000000000001',
    key: 'on_time_completion_rate',
    name: 'On-Time Completion Rate',
    description: 'Percentage of due-dated completed items finished on or before due date.',
    direction: 'Increase',
    isPublicApiEnabled: true,
    spec: {
      source: 'WorkItems',
      filter: {
        match: 'All',
        conditions: [
          { field: 'isDone', op: 'eq', values: [true] },
          { field: 'dueDate', op: 'isnotempty', values: [] },
        ],
      },
      aggregation: {
        type: 'Ratio',
        numerator: {
          match: 'All',
          conditions: [{ field: 'isOnTime', op: 'eq', values: [true] }],
        },
      },
      window: { field: 'completedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Percentage',
      includeArchived: true,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000002',
    key: 'avg_cycle_time_days',
    name: 'Average Cycle Time',
    description: 'Mean days from first InProgress transition to Done.',
    direction: 'Decrease',
    isPublicApiEnabled: true,
    spec: {
      source: 'WorkItems',
      filter: {
        match: 'All',
        conditions: [{ field: 'isDone', op: 'eq', values: [true] }],
      },
      aggregation: { type: 'Avg', field: 'cycleTimeDays' },
      window: { field: 'completedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Days',
      includeArchived: true,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000003',
    key: 'throughput_per_week',
    name: 'Weekly Throughput',
    description: 'Work items completed in the last 7 days.',
    direction: 'Increase',
    isPublicApiEnabled: true,
    spec: {
      source: 'WorkItems',
      filter: {
        match: 'All',
        conditions: [{ field: 'isDone', op: 'eq', values: [true] }],
      },
      aggregation: { type: 'Count' },
      window: { field: 'completedAt', from: '@today-7d', to: '@today+1d' },
      unit: 'Count',
      includeArchived: true,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000004',
    key: 'wip_per_member',
    name: 'WIP per Member',
    description: 'In-progress items grouped by assignee.',
    direction: 'Decrease',
    isPublicApiEnabled: false,
    spec: {
      source: 'WorkItems',
      filter: {
        match: 'All',
        conditions: [
          { field: 'statusCategory', op: 'eq', values: ['InProgress'] },
          { field: 'assigneeId', op: 'isnotempty', values: [] },
        ],
      },
      aggregation: { type: 'Count' },
      groupBy: 'assigneeId',
      unit: 'Count',
      includeArchived: false,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000005',
    key: 'overdue_rate',
    name: 'Overdue Rate',
    description: 'Percentage of open due-dated items currently past due.',
    direction: 'Decrease',
    isPublicApiEnabled: true,
    spec: {
      source: 'WorkItems',
      filter: {
        match: 'All',
        conditions: [
          { field: 'isOpen', op: 'eq', values: [true] },
          { field: 'dueDate', op: 'isnotempty', values: [] },
        ],
      },
      aggregation: {
        type: 'Ratio',
        numerator: {
          match: 'All',
          conditions: [{ field: 'isOverdue', op: 'eq', values: [true] }],
        },
      },
      unit: 'Percentage',
      includeArchived: false,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000006',
    key: 'p95_cycle_time_days',
    name: 'P95 Cycle Time',
    description: '95th percentile cycle time in days for completed items.',
    direction: 'Decrease',
    isPublicApiEnabled: true,
    spec: {
      source: 'WorkItems',
      filter: {
        match: 'All',
        conditions: [{ field: 'isDone', op: 'eq', values: [true] }],
      },
      aggregation: { type: 'Percentile', field: 'cycleTimeDays', percentile: 95 },
      window: { field: 'completedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Days',
      includeArchived: true,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000007',
    key: 'completed_story_points',
    name: 'Completed Story Points',
    description: 'Total story points completed month-to-date.',
    direction: 'Increase',
    isPublicApiEnabled: true,
    spec: {
      source: 'WorkItems',
      filter: {
        match: 'All',
        conditions: [{ field: 'isDone', op: 'eq', values: [true] }],
      },
      aggregation: { type: 'Sum', field: 'storyPoints' },
      window: { field: 'completedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Points',
      includeArchived: true,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000008',
    key: 'blocked_items',
    name: 'Blocked Items',
    description: 'Open work items currently blocked by unresolved dependencies.',
    direction: 'Decrease',
    isPublicApiEnabled: true,
    spec: {
      source: 'WorkItems',
      filter: {
        match: 'All',
        conditions: [
          { field: 'isOpen', op: 'eq', values: [true] },
          { field: 'isBlocked', op: 'eq', values: [true] },
        ],
      },
      aggregation: { type: 'Count' },
      unit: 'Count',
      includeArchived: false,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000009',
    key: 'test_pass_rate',
    name: 'Test Pass Rate',
    description: 'Percentage of executed (Passed + Failed) tests that Passed.',
    direction: 'Increase',
    isPublicApiEnabled: true,
    spec: {
      source: 'TestResults',
      filter: {
        match: 'All',
        conditions: [{ field: 'isExecuted', op: 'eq', values: [true] }],
      },
      aggregation: {
        type: 'Ratio',
        numerator: {
          match: 'All',
          conditions: [{ field: 'isPassed', op: 'eq', values: [true] }],
        },
      },
      window: { field: 'finishedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Percentage',
      includeArchived: false,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000010',
    key: 'test_first_pass_rate',
    name: 'Test First-Pass Rate',
    description: 'Percentage of first executions (sequence #1) that Passed.',
    direction: 'Increase',
    isPublicApiEnabled: true,
    spec: {
      source: 'TestResults',
      filter: {
        match: 'All',
        conditions: [
          { field: 'executionSequence', op: 'eq', values: [1] },
          { field: 'isExecuted', op: 'eq', values: [true] },
        ],
      },
      aggregation: {
        type: 'Ratio',
        numerator: {
          match: 'All',
          conditions: [{ field: 'isPassed', op: 'eq', values: [true] }],
        },
      },
      window: { field: 'finishedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Percentage',
      includeArchived: false,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000011',
    key: 'test_block_rate',
    name: 'Test Block Rate',
    description: 'Percentage of test executions that ended Blocked.',
    direction: 'Decrease',
    isPublicApiEnabled: true,
    spec: {
      source: 'TestResults',
      aggregation: {
        type: 'Ratio',
        numerator: {
          match: 'All',
          conditions: [{ field: 'isBlocked', op: 'eq', values: [true] }],
        },
      },
      window: { field: 'finishedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Percentage',
      includeArchived: false,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000012',
    key: 'test_executions',
    name: 'Test Executions',
    description: 'Total test executions recorded month-to-date.',
    direction: 'Increase',
    isPublicApiEnabled: true,
    spec: {
      source: 'TestResults',
      aggregation: { type: 'Count' },
      window: { field: 'finishedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Count',
      includeArchived: false,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000013',
    key: 'avg_test_execution_minutes',
    name: 'Avg Test Execution Duration',
    description: 'Average test execution time in minutes.',
    direction: 'Decrease',
    isPublicApiEnabled: true,
    spec: {
      source: 'TestResults',
      aggregation: { type: 'Avg', field: 'durationMinutes' },
      window: { field: 'finishedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Minutes',
      includeArchived: false,
    },
  },
  {
    id: '01900000-0000-7000-8000-000000000014',
    key: 'test_defect_yield',
    name: 'Test Defect Yield',
    description: 'Percentage of test executions that surfaced a linked Bug.',
    direction: 'Increase',
    isPublicApiEnabled: true,
    spec: {
      source: 'TestResults',
      aggregation: {
        type: 'Ratio',
        numerator: {
          match: 'All',
          conditions: [{ field: 'hasDefect', op: 'eq', values: [true] }],
        },
      },
      window: { field: 'finishedAt', from: '@startofmonth', to: '@today+1d' },
      unit: 'Percentage',
      includeArchived: false,
    },
  },
];
