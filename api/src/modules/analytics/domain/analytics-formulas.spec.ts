import {
  computeLoadLevel,
  computePerformanceScore,
  computeProjectHealth,
  computeReopenPenalty,
  computeSprintHealth,
  resolvePeriodBounds,
} from './analytics.formulas';

describe('analytics & performance score formulas', () => {
  it('computes project health and returns 100 when there are no open items', () => {
    expect(
      computeProjectHealth({
        openCount: 0,
        overdueCount: 0,
        blockedCount: 0,
        agingCount: 0,
      }),
    ).toBe(100);
    expect(
      computeProjectHealth({
        openCount: 10,
        overdueCount: 2,
        blockedCount: 1,
        agingCount: 2,
      }),
    ).toBe(82.5);
  });

  it('computes sprint health with schedule gap and blocked penalty', () => {
    const res = computeSprintHealth({
      totalItems: 10,
      doneItems: 3,
      blockedItems: 2,
      startDate: new Date('2026-05-01T00:00:00Z'),
      endDate: new Date('2026-05-11T00:00:00Z'),
      now: new Date('2026-05-06T00:00:00Z'), // 50% elapsed
    });
    // 100 - (0.5 - 0.3)*100 - 50*(2/10) = 100 - 20 - 10 = 70
    expect(res.score).toBe(70);
  });

  it('computes quadratic reopen penalty n(n+1)/2', () => {
    expect(computeReopenPenalty(0)).toBe(0);
    expect(computeReopenPenalty(1)).toBe(1);
    expect(computeReopenPenalty(2)).toBe(3);
    expect(computeReopenPenalty(3)).toBe(6);
  });

  it('returns null score on empty data and classifies stages <30 low, >65 high', () => {
    const empty = computePerformanceScore({
      completedWithDuePoints: 0,
      completedOnTimePoints: 0,
      completedPoints: 0,
      reopenPenaltyTotal: 0,
      prev4PeriodAvgPoints: 0,
      openWithDuePoints: 0,
      overdueOpenPoints: 0,
      weights: { onTime: 30, quality: 30, output: 25, overdueControl: 15 },
    });
    expect(empty.score).toBeNull();
    expect(empty.stage).toBeNull();

    const strong = computePerformanceScore({
      completedWithDuePoints: 10,
      completedOnTimePoints: 9,
      completedPoints: 10,
      reopenPenaltyTotal: 1,
      prev4PeriodAvgPoints: 10,
      openWithDuePoints: 5,
      overdueOpenPoints: 0,
      weights: { onTime: 30, quality: 30, output: 25, overdueControl: 15 },
    });
    expect(strong.score).toBe(94);
    expect(strong.stage).toBe('high');
  });

  it('resolves week/month/quarter bounds in Asia/Ho_Chi_Minh timezone', () => {
    // 2026-04-01 01:00 UTC+7 = 2026-03-31 18:00 UTC -> April in HCM!
    const instant = new Date('2026-03-31T18:00:00Z');
    const month = resolvePeriodBounds('month', 'Asia/Ho_Chi_Minh', instant);
    expect(month.label).toBe('2026-04-01');
    const quarter = resolvePeriodBounds('quarter', 'Asia/Ho_Chi_Minh', instant);
    expect(quarter.label).toBe('2026-04-01');
  });

  it('classifies member load levels cleanly', () => {
    expect(computeLoadLevel(0, 0, 3)).toBe('idle');
    expect(computeLoadLevel(5, 2, 3)).toBe('balanced');
    expect(computeLoadLevel(5, 3, 3)).toBe('atCapacity');
    expect(computeLoadLevel(5, 4, 3)).toBe('overloaded');
  });
});
