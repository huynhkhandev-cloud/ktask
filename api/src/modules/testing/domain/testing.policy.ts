import type { TestResultStatus, TestRunTotalsDto } from '@ktask/contracts';

/**
 * Computes run tallies from latest result per case in the run.
 * Blocked and Skipped are excluded from failure/pass-rate denominator (`passed + failed`).
 */
export function computeRunTotals(
  testCaseIds: readonly string[],
  runResults: ReadonlyArray<{
    testCaseId: string;
    executionSequence: number;
    status: TestResultStatus;
  }>,
): TestRunTotalsDto {
  const latestByCase = new Map<
    string,
    { executionSequence: number; status: TestResultStatus }
  >();
  for (const r of runResults) {
    const prev = latestByCase.get(r.testCaseId);
    if (!prev || r.executionSequence > prev.executionSequence) {
      latestByCase.set(r.testCaseId, {
        executionSequence: r.executionSequence,
        status: r.status,
      });
    }
  }

  const caseSet = new Set<string>([
    ...testCaseIds,
    ...latestByCase.keys(),
  ]);

  let passed = 0;
  let failed = 0;
  let blocked = 0;
  let skipped = 0;
  let notRun = 0;

  for (const cid of caseSet) {
    const latest = latestByCase.get(cid);
    if (!latest) notRun += 1;
    else if (latest.status === 'Passed') passed += 1;
    else if (latest.status === 'Failed') failed += 1;
    else if (latest.status === 'Blocked') blocked += 1;
    else if (latest.status === 'Skipped') skipped += 1;
  }

  const executed = passed + failed;
  const passRate =
    executed > 0 ? Number(((passed / executed) * 100).toFixed(1)) : null;

  return {
    totalCases: caseSet.size,
    passed,
    failed,
    blocked,
    skipped,
    notRun,
    passRate,
  };
}
