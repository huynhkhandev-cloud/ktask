import {
  evaluateAutomationConditions,
  MAX_AUTOMATION_DEPTH,
  runWithAutomationGuard,
  validateAutomationConditions,
} from './automation.policy';

describe('automation.policy', () => {
  it('validates allowed fields, ops, and required values', () => {
    expect(
      validateAutomationConditions([
        { field: 'priority', op: 'eq', value: 'High' },
        { field: 'title', op: 'contains', value: 'urgent' },
        { field: 'assigneeId', op: 'exists' },
      ]),
    ).toBeNull();

    expect(
      validateAutomationConditions([
        { field: 'unknownField', op: 'eq', value: 'x' },
      ]),
    ).toMatch(/unsupported field/i);

    expect(
      validateAutomationConditions([
        { field: 'title', op: 'contains', value: '' },
      ]),
    ).toMatch(/non-empty string/i);
  });

  it('evaluates matching conditions and skips rules with invalid conditions at runtime', () => {
    const ctx = {
      priority: 'Critical',
      title: 'Production outage in checkout',
      assigneeId: 'user-1',
      toStatusName: 'Done',
    };
    expect(
      evaluateAutomationConditions(
        [
          { field: 'priority', op: 'eq', value: 'critical' },
          { field: 'title', op: 'contains', value: 'outage' },
          { field: 'assigneeId', op: 'exists' },
        ],
        ctx,
      ),
    ).toBe(true);

    // Invalid condition at runtime MUST return false, never true
    expect(
      evaluateAutomationConditions(
        [{ field: 'badField', op: 'eq', value: 'anything' }],
        ctx,
      ),
    ).toBe(false);
  });

  it('blocks self-reentry and respects MAX_AUTOMATION_DEPTH', async () => {
    const selfRes = await runWithAutomationGuard('rule-a', async () => {
      return runWithAutomationGuard('rule-a', async () => 'should-not-run');
    });
    expect(selfRes.executed).toBe(true);
    if (selfRes.executed) {
      expect(selfRes.value.executed).toBe(false);
    }

    // Chain up to MAX_AUTOMATION_DEPTH + 1
    let deepestBlocked = false;
    const recurse = async (n: number): Promise<void> => {
      const res = await runWithAutomationGuard(`rule-${n}`, async () => {
        if (n <= MAX_AUTOMATION_DEPTH) {
          await recurse(n + 1);
        }
      });
      if (!res.executed) deepestBlocked = true;
    };
    await recurse(1);
    expect(deepestBlocked).toBe(true);
  });
});
