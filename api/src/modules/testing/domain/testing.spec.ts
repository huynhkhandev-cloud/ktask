import { computeRunTotals } from './testing.policy';

describe('testing domain policy', () => {
  it('excludes Blocked and Skipped from pass rate denominator and uses latest execution sequence per case', () => {
    const totals = computeRunTotals(
      ['tc1', 'tc2', 'tc3', 'tc4', 'tc5'],
      [
        { testCaseId: 'tc1', executionSequence: 1, status: 'Failed' },
        { testCaseId: 'tc1', executionSequence: 2, status: 'Passed' },
        { testCaseId: 'tc2', executionSequence: 1, status: 'Failed' },
        { testCaseId: 'tc3', executionSequence: 1, status: 'Blocked' },
        { testCaseId: 'tc4', executionSequence: 1, status: 'Skipped' },
      ],
    );
    expect(totals).toEqual({
      totalCases: 5,
      passed: 1,
      failed: 1,
      blocked: 1,
      skipped: 1,
      notRun: 1,
      passRate: 50,
    });
  });

  it('returns null passRate when no Passed or Failed executions exist', () => {
    const totals = computeRunTotals(
      ['tc1', 'tc2'],
      [{ testCaseId: 'tc1', executionSequence: 1, status: 'Blocked' }],
    );
    expect(totals.passRate).toBeNull();
    expect(totals.notRun).toBe(1);
  });
});
