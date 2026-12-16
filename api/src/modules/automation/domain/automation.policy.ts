import { AsyncLocalStorage } from 'node:async_hooks';
import {
  ACTIVE_AUTOMATION_ACTIONS,
  ACTIVE_AUTOMATION_TRIGGERS,
  AUTOMATION_CONDITION_OPS,
  type AutomationAction,
  type AutomationCondition,
  type AutomationTrigger,
} from '@ktask/contracts';

export const ALLOWED_CONDITION_FIELDS = new Set<string>([
  'type',
  'priority',
  'statusId',
  'statusName',
  'fromStatusId',
  'toStatusId',
  'fromStatusName',
  'toStatusName',
  'assigneeId',
  'previousAssigneeId',
  'title',
  'key',
  'labels',
  'storyPoints',
  'isUrgent',
  'sprintId',
]);

const VALID_OPS = new Set<string>(AUTOMATION_CONDITION_OPS);
const ACTIVE_TRIGGERS = new Set<string>(ACTIVE_AUTOMATION_TRIGGERS);
const ACTIVE_ACTIONS = new Set<string>(ACTIVE_AUTOMATION_ACTIONS);

export const MAX_AUTOMATION_DEPTH = 3;

export function isActiveTrigger(trigger: AutomationTrigger): boolean {
  return ACTIVE_TRIGGERS.has(trigger);
}

export function isActiveAction(action: AutomationAction): boolean {
  return ACTIVE_ACTIONS.has(action);
}

/** Returns an error message if any condition is malformed or uses an unsupported field/op/value. */
export function validateAutomationConditions(
  conditions: readonly AutomationCondition[],
): string | null {
  for (let i = 0; i < conditions.length; i += 1) {
    const c = conditions[i];
    if (!c || typeof c !== 'object') {
      return `Condition #${i + 1} is invalid.`;
    }
    const field = typeof c.field === 'string' ? c.field.trim() : '';
    if (!field || !ALLOWED_CONDITION_FIELDS.has(field)) {
      return `Condition #${i + 1} references unsupported field '${field || '(empty)'}'.`;
    }
    if (!VALID_OPS.has(c.op)) {
      return `Condition #${i + 1} uses unsupported operator '${String(c.op)}'.`;
    }
    if (c.op === 'eq' || c.op === 'neq') {
      if (c.value === undefined) {
        return `Condition #${i + 1} (${c.op}) requires a value.`;
      }
    }
    if (c.op === 'contains') {
      if (typeof c.value !== 'string' || c.value.trim().length === 0) {
        return `Condition #${i + 1} (contains) requires a non-empty string value.`;
      }
    }
  }
  return null;
}

function scalarToString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return '';
}

/**
 * Evaluates conditions against an event context.
 * If ANY condition is invalid at runtime, returns false (skip rule, never treat as match).
 */
export function evaluateAutomationConditions(
  conditions: readonly AutomationCondition[],
  context: Record<string, unknown>,
): boolean {
  if (validateAutomationConditions(conditions) !== null) {
    return false;
  }
  for (const c of conditions) {
    const actual = context[c.field];
    const hasValue =
      actual !== undefined &&
      actual !== null &&
      (typeof actual !== 'string' || actual.trim().length > 0) &&
      (!Array.isArray(actual) || actual.length > 0);

    if (c.op === 'exists') {
      if (!hasValue) return false;
      continue;
    }
    if (c.op === 'notexists') {
      if (hasValue) return false;
      continue;
    }
    if (c.op === 'eq') {
      const expectedStr = scalarToString(c.value);
      if (Array.isArray(actual)) {
        if (!actual.some((v) => scalarToString(v) === expectedStr)) return false;
      } else if (
        typeof actual === 'string' &&
        typeof c.value === 'string'
      ) {
        if (actual.toLowerCase() !== c.value.toLowerCase()) return false;
      } else if (actual !== c.value) {
        return false;
      }
      continue;
    }
    if (c.op === 'neq') {
      const expectedStr = scalarToString(c.value);
      if (Array.isArray(actual)) {
        if (actual.some((v) => scalarToString(v) === expectedStr)) return false;
      } else if (
        typeof actual === 'string' &&
        typeof c.value === 'string'
      ) {
        if (actual.toLowerCase() === c.value.toLowerCase()) return false;
      } else if (actual === c.value) {
        return false;
      }
      continue;
    }
    if (c.op === 'contains') {
      const needle = scalarToString(c.value).toLowerCase();
      if (Array.isArray(actual)) {
        if (
          !actual.some((v) => scalarToString(v).toLowerCase().includes(needle))
        ) {
          return false;
        }
      } else if (typeof actual === 'string') {
        if (!actual.toLowerCase().includes(needle)) return false;
      } else {
        return false;
      }
    }
  }
  return true;
}

interface AutomationExecutionFrame {
  readonly depth: number;
  readonly activeRuleIds: ReadonlySet<string>;
}

const executionStore = new AsyncLocalStorage<AutomationExecutionFrame>();

export function getAutomationDepth(): number {
  return executionStore.getStore()?.depth ?? 0;
}

/**
 * Prevents self-triggering and runaway chains beyond MAX_AUTOMATION_DEPTH.
 * Returns { executed: false } if blocked by loop guard.
 */
export async function runWithAutomationGuard<T>(
  ruleId: string,
  fn: () => Promise<T>,
): Promise<{ executed: true; value: T } | { executed: false; reason: string }> {
  const current = executionStore.getStore();
  const depth = current?.depth ?? 0;
  if (depth >= MAX_AUTOMATION_DEPTH) {
    return {
      executed: false,
      reason: `Max automation depth (${MAX_AUTOMATION_DEPTH}) reached.`,
    };
  }
  if (current?.activeRuleIds.has(ruleId)) {
    return {
      executed: false,
      reason: `Rule ${ruleId} cannot re-trigger itself.`,
    };
  }
  const nextIds = new Set(current?.activeRuleIds ?? []);
  nextIds.add(ruleId);
  const value = await executionStore.run(
    { depth: depth + 1, activeRuleIds: nextIds },
    fn,
  );
  return { executed: true, value };
}
