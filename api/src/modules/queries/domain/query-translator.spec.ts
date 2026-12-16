import {
  escapeRegex,
  evaluateCondition,
  normalizeOperator,
  resolveDateToken,
  validateAndNormalizeQuery,
} from './query-translator.policy';

describe('query translator & evaluator', () => {
  const fixedNow = new Date('2026-04-01T15:30:00.000Z'); // Wednesday, start of Q2

  it('resolves date tokens accurately across week (Monday), month, quarter, year edges', () => {
    expect(resolveDateToken('@today', fixedNow)?.toISOString()).toBe(
      '2026-04-01T00:00:00.000Z',
    );
    expect(resolveDateToken('@yesterday', fixedNow)?.toISOString()).toBe(
      '2026-03-31T00:00:00.000Z',
    );
    expect(resolveDateToken('@startofweek', fixedNow)?.toISOString()).toBe(
      '2026-03-30T00:00:00.000Z', // Monday
    );
    expect(resolveDateToken('@startofmonth', fixedNow)?.toISOString()).toBe(
      '2026-04-01T00:00:00.000Z',
    );
    expect(resolveDateToken('@startofquarter', fixedNow)?.toISOString()).toBe(
      '2026-04-01T00:00:00.000Z',
    );
    expect(resolveDateToken('@startofyear', fixedNow)?.toISOString()).toBe(
      '2026-01-01T00:00:00.000Z',
    );
    expect(resolveDateToken('@today-7d', fixedNow)?.toISOString()).toBe(
      '2026-03-25T00:00:00.000Z',
    );
    expect(resolveDateToken('@startofmonth+2w', fixedNow)?.toISOString()).toBe(
      '2026-04-15T00:00:00.000Z',
    );
  });

  it('normalizes operator aliases and throws exact message on unknown operators', () => {
    expect(normalizeOperator('=')).toBe('eq');
    expect(normalizeOperator('!=')).toBe('neq');
    expect(normalizeOperator('<>')).toBe('neq');
    expect(normalizeOperator('like')).toBe('contains');
    expect(() => normalizeOperator('$where')).toThrow(
      "Unknown operator '$where'.",
    );
  });

  it('rejects unknown fields (NoSQL injection attempt) and mixed WorkItem + TimeLog 2D axes', () => {
    expect(() =>
      validateAndNormalizeQuery(
        {
          match: 'all',
          conditions: [{ field: '$ne', op: 'eq', values: ['x'] }],
          sort: [],
          chartType: 'table',
          includeArchived: false,
        },
        'u-1',
      ),
    ).toThrow("Unknown query field '$ne'.");

    expect(() =>
      validateAndNormalizeQuery(
        {
          match: 'all',
          conditions: [],
          sort: [],
          groupBy: 'priority',
          secondaryGroupBy: 'loggedMonth',
          chartType: 'bar',
          includeArchived: false,
        },
        'u-1',
      ),
    ).toThrow('Cannot combine a work item groupBy axis with a time log groupBy axis.');
  });

  it('escapes regex metacharacters safely for contains queries', () => {
    expect(escapeRegex('a.*b+(c)?$')).toBe('a\\.\\*b\\+\\(c\\)\\?\\$');
    expect(
      evaluateCondition('Check (foo)+bar', {
        target: 'workItem',
        canonicalField: 'title',
        op: 'contains',
        values: ['(foo)+'],
      }),
    ).toBe(true);
    expect(
      evaluateCondition('Check foobar', {
        target: 'workItem',
        canonicalField: 'title',
        op: 'contains',
        values: ['(foo)+'],
      }),
    ).toBe(false);
  });
});
