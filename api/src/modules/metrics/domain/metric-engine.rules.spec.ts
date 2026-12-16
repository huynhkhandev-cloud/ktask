import type { MetricSpec } from '@ktask/contracts';
import {
  computeKeyResultProgress,
  evaluateKpiStatus,
  evaluateMetricSpec,
  resolveMetricDateToken,
  usesSensitivePersonFields,
  validateMetricSpec,
} from './metric-engine.policy';

const NOW = new Date('2026-05-20T10:30:00Z'); // a Wednesday

const spec = (patch: Partial<MetricSpec> = {}) =>
  ({
    source: 'WorkItems',
    unit: 'Count',
    aggregation: { type: 'Count' },
    ...patch,
  }) as MetricSpec;

const rows = [
  {
    type: 'Story',
    storyPoints: 3,
    isDone: true,
    assigneeId: 'u1',
    completedAt: new Date('2026-05-18T00:00:00Z'),
  },
  {
    type: 'Bug',
    storyPoints: 8,
    isDone: false,
    assigneeId: null,
    completedAt: null,
  },
  {
    type: 'Task',
    storyPoints: null,
    isDone: false,
    assigneeId: 'u2',
    completedAt: new Date('2026-04-01T00:00:00Z'),
  },
];

const countWhere = (field: string, op: string, ...values: unknown[]) =>
  evaluateMetricSpec(
    rows,
    spec({
      filter: { match: 'All', conditions: [{ field, op, values }] },
    } as Partial<MetricSpec>),
    { now: NOW },
  ).value;

describe('metric filters', () => {
  it.each([
    ['type', 'eq', ['story'], 1],
    ['type', 'neq', ['story'], 2],
    ['type', 'in', ['Story', 'Bug'], 2],
    ['type', 'notin', ['Story', 'Bug'], 1],
    ['type', 'contains', ['as'], 1],
    ['type', 'unknown', ['Story'], 0],
    ['assigneeId', 'isempty', [], 1],
    ['assigneeId', 'isnotempty', [], 2],
    ['isDone', '=', [true], 1],
    ['isDone', '!=', ['true'], 2],
    ['isDone', 'gt', [true], 0],
    ['storyPoints', 'eq', [3], 1],
    ['storyPoints', 'lt', [8], 1],
    ['storyPoints', 'lte', [8], 2],
    ['storyPoints', 'gt', [3], 1],
    ['storyPoints', 'gte', [3], 2],
    ['storyPoints', 'in', [3, 8], 2],
    ['storyPoints', 'eq', ['many'], 0],
    ['completedAt', 'lt', ['2026-05-01'], 1],
    ['completedAt', 'lte', ['2026-04-01'], 1],
    ['completedAt', 'gt', ['@startofweek-1d'], 1],
    ['completedAt', 'gte', ['@startofmonth'], 1],
    ['completedAt', 'eq', ['2026-04-01T00:00:00Z'], 1],
    ['completedAt', 'between', ['2026-04-01'], 0],
    ['completedAt', 'gt', ['not a date'], 0],
  ])('%s %s %j matches %i rows', (field, op, values, expected) => {
    expect(countWhere(field, op, ...values)).toBe(expected);
  });

  it('matches any condition when asked to', () => {
    const result = evaluateMetricSpec(
      rows,
      spec({
        filter: {
          match: 'Any',
          conditions: [
            { field: 'type', op: 'eq', values: ['Story'] },
            { field: 'type', op: 'eq', values: ['Bug'] },
          ],
        },
      } as Partial<MetricSpec>),
    );

    expect(result.value).toBe(2);
  });
});

describe('metric aggregations', () => {
  it.each([
    ['Sum', 11],
    ['Avg', 5.5],
    ['Min', 3],
    ['Max', 8],
  ] as const)('%s skips missing measures', (type, expected) => {
    const result = evaluateMetricSpec(
      rows,
      spec({ aggregation: { type, field: 'storyPoints' } }),
    );

    expect(result).toMatchObject({ value: expected, sampleSize: 2 });
  });

  it('interpolates a percentile', () => {
    const result = evaluateMetricSpec(
      rows,
      spec({
        aggregation: {
          type: 'Percentile',
          field: 'storyPoints',
          percentile: 50,
        },
      }),
    );

    expect(result.value).toBe(5.5);
  });

  it('reports no value when nothing can be measured', () => {
    const result = evaluateMetricSpec(
      rows,
      spec({ aggregation: { type: 'Sum', field: 'spentHours' } }),
    );

    expect(result).toMatchObject({ value: null, sampleSize: 0 });
  });

  it('turns a ratio of summed fields into a percentage', () => {
    const result = evaluateMetricSpec(
      rows,
      spec({
        unit: 'Percentage',
        aggregation: {
          type: 'Ratio',
          numerator: {
            match: 'All',
            conditions: [{ field: 'isDone', op: 'eq', values: [true] }],
          },
          numeratorField: 'storyPoints',
          denominatorField: 'storyPoints',
        },
      }),
    );

    expect(result.value).toBe(27.27);
  });

  it('has no ratio over an empty denominator', () => {
    const result = evaluateMetricSpec(
      [],
      spec({ aggregation: { type: 'Ratio' } }),
    );

    expect(result.value).toBeNull();
  });

  it('groups rows and names the ones without a key', () => {
    const result = evaluateMetricSpec(rows, spec({ groupBy: 'assigneeId' }), {
      labelResolver: (id) => `user ${id}`,
    });

    expect(result.buckets.map((b) => [b.label, b.value])).toEqual([
      ['user u1', 1],
      ['Unassigned', 1],
      ['user u2', 1],
    ]);
  });

  it('keeps only rows dated inside the window', () => {
    const result = evaluateMetricSpec(
      rows,
      spec({
        window: { field: 'completedAt', from: '@startofmonth', to: '@now' },
      }),
      { now: NOW },
    );

    expect(result.value).toBe(1);
  });
});

describe('metric date tokens', () => {
  it.each([
    ['@today', '2026-05-20T00:00:00.000Z'],
    ['@now', '2026-05-20T10:30:00.000Z'],
    ['@yesterday', '2026-05-19T00:00:00.000Z'],
    ['@tomorrow', '2026-05-21T00:00:00.000Z'],
    ['@startofweek', '2026-05-18T00:00:00.000Z'],
    ['@startofquarter', '2026-04-01T00:00:00.000Z'],
    ['@startofyear', '2026-01-01T00:00:00.000Z'],
    ['@today+2w', '2026-06-03T00:00:00.000Z'],
    ['@now-3h', '2026-05-20T07:30:00.000Z'],
    ['@now+5m', '2026-05-20T10:35:00.000Z'],
  ])('resolves %s', (token, expected) => {
    expect(resolveMetricDateToken(token, NOW)?.toISOString()).toBe(expected);
  });
});

describe('metric definitions', () => {
  it.each<[Partial<MetricSpec>, RegExp]>([
    [{ unit: 'Percentage' }, /requires a Ratio/],
    [{ aggregation: { type: 'Ratio' } }, /numerator condition/],
    [{ aggregation: { type: 'Percentile' } }, /numeric field/],
    [
      { aggregation: { type: 'Percentile', field: 'storyPoints' } },
      /between 0 and 100/,
    ],
    [{ aggregation: { type: 'Sum' } }, /requires a field/],
    [{ aggregation: { type: 'Sum', field: 'type' } }, /not aggregatable/],
    [{ groupBy: 'storyPoints' }, /groupBy/],
    [
      {
        filter: {
          match: 'All',
          conditions: [{ field: 'nope', op: 'eq', values: [1] }],
        },
      },
      /Unknown filter field/,
    ],
  ])('rejects %j', (patch, message) => {
    expect(validateMetricSpec(spec(patch))).toMatch(message);
  });

  it('accepts a plain count', () => {
    expect(validateMetricSpec(spec())).toBeNull();
  });

  it('flags specs that single out people', () => {
    expect(usesSensitivePersonFields(spec({ groupBy: 'assigneeId' }))).toBe(
      true,
    );
    expect(usesSensitivePersonFields(spec())).toBe(false);
  });
});

describe('KPI judgement', () => {
  const value = (v: number | null) => ({
    value: v,
    unit: 'Count' as const,
    sampleSize: 1,
    buckets: [],
  });

  it.each([
    ['Increase', 12, 'OnTrack'],
    ['Increase', 8, 'AtRisk'],
    ['Increase', 2, 'OffTrack'],
    ['Increase', null, 'NoData'],
  ] as const)('%s target 10 warning 5: %s is %s', (direction, v, status) => {
    expect(evaluateKpiStatus(direction, 10, 5, value(v))).toBe(status);
  });

  it('judges a grouped decrease metric on its worst bucket', () => {
    const grouped = {
      ...value(0),
      buckets: [
        { key: 'a', label: 'a', value: 1, sampleSize: 1 },
        { key: 'b', label: 'b', value: 9, sampleSize: 1 },
        { key: 'c', label: 'c', value: 4, sampleSize: 1 },
      ],
    };

    expect(evaluateKpiStatus('Decrease', 2, 5, grouped)).toBe('OffTrack');
  });

  it.each([
    [0, 10, 5, 0.5],
    [0, 10, 25, 1],
    [10, 0, 12, 0],
    [5, 5, 5, 1],
    [5, 5, 4, 0],
    [0, 10, null, 0],
  ])('progress from %i to %i at %s is %s', (start, target, current, done) => {
    expect(computeKeyResultProgress(start, target, current)).toBe(done);
  });
});
