import { BUILT_IN_METRICS } from './built-in-metrics.catalog';
import {
  computeKeyResultProgress,
  evaluateKpiStatus,
  evaluateMetricSpec,
  usesSensitivePersonFields,
  validateMetricSpec,
} from './metric-engine.policy';

describe('unified dynamic metrics engine', () => {
  it('defines all 14 built-in metrics with fixed unique IDs and valid specs', () => {
    expect(BUILT_IN_METRICS).toHaveLength(14);
    const ids = new Set(BUILT_IN_METRICS.map((m) => m.id));
    expect(ids.size).toBe(14);
    for (const m of BUILT_IN_METRICS) {
      expect(validateMetricSpec(m.spec)).toBeNull();
    }
  });

  it('drops null measures rather than zeroing and computes percentile & rounding accurately', () => {
    const rows = [
      { cycleTimeDays: 2 },
      { cycleTimeDays: null },
      { cycleTimeDays: 4 },
      { cycleTimeDays: 10 },
    ];
    const avg = evaluateMetricSpec(rows, {
      source: 'WorkItems',
      aggregation: { type: 'Avg', field: 'cycleTimeDays' },
      unit: 'Days',
      includeArchived: false,
    });
    expect(avg.sampleSize).toBe(3);
    expect(avg.value).toBe(5.33);

    const p95 = evaluateMetricSpec(rows, {
      source: 'WorkItems',
      aggregation: { type: 'Percentile', field: 'cycleTimeDays', percentile: 95 },
      unit: 'Days',
      includeArchived: false,
    });
    expect(p95.value).toBe(9.4);
  });

  it('returns null (NoData) for zero denominator ratios and evaluates grouped KPI on worst bucket', () => {
    const noData = evaluateMetricSpec([], {
      source: 'TestResults',
      aggregation: {
        type: 'Ratio',
        numerator: {
          match: 'All',
          conditions: [{ field: 'isPassed', op: 'eq', values: [true] }],
        },
      },
      unit: 'Percentage',
      includeArchived: false,
    });
    expect(noData.value).toBeNull();
    expect(noData.sampleSize).toBe(0);
    expect(evaluateKpiStatus('Increase', 90, 80, noData)).toBe('NoData');

    const grouped = evaluateMetricSpec(
      [
        { assigneeId: 'u1', statusCategory: 'InProgress' },
        { assigneeId: 'u2', statusCategory: 'InProgress' },
        { assigneeId: 'u2', statusCategory: 'InProgress' },
        { assigneeId: 'u2', statusCategory: 'InProgress' },
        { assigneeId: 'u2', statusCategory: 'InProgress' },
      ],
      {
        source: 'WorkItems',
        aggregation: { type: 'Count' },
        groupBy: 'assigneeId',
        unit: 'Count',
        includeArchived: false,
      },
    );
    // u1 = 1 (OnTrack), u2 = 4 (OffTrack when target<=2, warning<=3) -> worst bucket = OffTrack!
    expect(evaluateKpiStatus('Decrease', 2, 3, grouped)).toBe('OffTrack');
  });

  it('detects sensitive person fields including executedBy', () => {
    expect(
      usesSensitivePersonFields({
        source: 'TestResults',
        aggregation: { type: 'Count' },
        groupBy: 'executedBy',
        unit: 'Count',
        includeArchived: false,
      }),
    ).toBe(true);
    expect(
      usesSensitivePersonFields({
        source: 'WorkItems',
        aggregation: { type: 'Count' },
        groupBy: 'priority',
        unit: 'Count',
        includeArchived: false,
      }),
    ).toBe(false);
  });

  it('clamps key result progress between 0 and 1 for both Increase and Decrease targets', () => {
    expect(computeKeyResultProgress(0, 100, 50)).toBe(0.5);
    expect(computeKeyResultProgress(0, 100, 150)).toBe(1);
    expect(computeKeyResultProgress(10, 4, 7)).toBe(0.5);
    expect(computeKeyResultProgress(0, 100, null)).toBe(0);
  });
});
