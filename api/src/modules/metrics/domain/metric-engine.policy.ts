import type {
  KpiStatus,
  MetricBucketValueDto,
  MetricCondition,
  MetricDirection,
  MetricFieldDescriptorDto,
  MetricFilter,
  MetricSource,
  MetricSpec,
  MetricValueDto,
} from '@ktask/contracts';

export const WORK_ITEM_METRIC_FIELDS: readonly MetricFieldDescriptorDto[] = [
  { field: 'type', label: 'Type', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'priority', label: 'Priority', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'statusCategory', label: 'Status category', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'statusId', label: 'Status', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'sprintId', label: 'Sprint', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'projectId', label: 'Project', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'assigneeId', label: 'Assignee', kind: 'person', filterable: true, aggregatable: false, groupable: true },
  { field: 'reporterId', label: 'Reporter', kind: 'person', filterable: true, aggregatable: false, groupable: true },
  { field: 'storyPoints', label: 'Story points', kind: 'number', filterable: true, aggregatable: true, groupable: false },
  { field: 'estimateHours', label: 'Estimate hours', kind: 'number', filterable: true, aggregatable: true, groupable: false },
  { field: 'spentHours', label: 'Spent hours', kind: 'number', filterable: true, aggregatable: true, groupable: false },
  { field: 'cycleTimeDays', label: 'Cycle time (days)', kind: 'number', filterable: true, aggregatable: true, groupable: false },
  { field: 'leadTimeDays', label: 'Lead time (days)', kind: 'number', filterable: true, aggregatable: true, groupable: false },
  { field: 'isDone', label: 'Is done', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'isOpen', label: 'Is open', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'isOverdue', label: 'Is overdue', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'isOnTime', label: 'Is on time', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'isBlocked', label: 'Is blocked', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'dueDate', label: 'Due date', kind: 'date', filterable: true, aggregatable: false, groupable: false },
  { field: 'createdAt', label: 'Created at', kind: 'date', filterable: true, aggregatable: false, groupable: false },
  { field: 'completedAt', label: 'Completed at', kind: 'date', filterable: true, aggregatable: false, groupable: false },
];

export const TEST_RESULT_METRIC_FIELDS: readonly MetricFieldDescriptorDto[] = [
  { field: 'status', label: 'Result status', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'environment', label: 'Environment', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'projectId', label: 'Project', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'sprintId', label: 'Sprint', kind: 'string', filterable: true, aggregatable: false, groupable: true },
  { field: 'executedBy', label: 'Executed by', kind: 'person', filterable: true, aggregatable: false, groupable: true },
  { field: 'executionSequence', label: 'Execution sequence', kind: 'number', filterable: true, aggregatable: true, groupable: false },
  { field: 'durationMinutes', label: 'Duration (min)', kind: 'number', filterable: true, aggregatable: true, groupable: false },
  { field: 'isPassed', label: 'Is passed', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'isFailed', label: 'Is failed', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'isBlocked', label: 'Is blocked', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'isSkipped', label: 'Is skipped', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'isExecuted', label: 'Is executed (Pass/Fail)', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'hasDefect', label: 'Has linked defect', kind: 'boolean', filterable: true, aggregatable: false, groupable: true },
  { field: 'finishedAt', label: 'Finished at', kind: 'date', filterable: true, aggregatable: false, groupable: false },
];

const PERSON_FIELDS = new Set(['assigneeId', 'reporterId', 'executedBy']);

export function getMetricFieldsForSource(
  source: MetricSource,
): MetricFieldDescriptorDto[] {
  return [
    ...(source === 'TestResults'
      ? TEST_RESULT_METRIC_FIELDS
      : WORK_ITEM_METRIC_FIELDS),
  ];
}

export function usesSensitivePersonFields(spec: MetricSpec): boolean {
  if (spec.groupBy && PERSON_FIELDS.has(spec.groupBy)) return true;
  const checkFilter = (f?: MetricFilter): boolean =>
    Boolean(f?.conditions.some((c) => PERSON_FIELDS.has(c.field)));
  return (
    checkFilter(spec.filter) ||
    checkFilter(spec.aggregation.numerator) ||
    checkFilter(spec.aggregation.denominator)
  );
}

export function validateMetricSpec(spec: MetricSpec): string | null {
  const fields = getMetricFieldsForSource(spec.source);
  const fieldMap = new Map(fields.map((f) => [f.field, f]));

  const agg = spec.aggregation;
  if (spec.unit === 'Percentage' && agg.type !== 'Ratio') {
    return 'Percentage unit requires a Ratio aggregation.';
  }

  if (agg.type === 'Ratio') {
    if (!agg.numerator || agg.numerator.conditions.length === 0) {
      return 'Ratio aggregation requires a numerator condition.';
    }
  } else if (agg.type === 'Percentile') {
    if (!agg.field) return 'Percentile aggregation requires a numeric field.';
    if (
      agg.percentile === undefined ||
      agg.percentile < 0 ||
      agg.percentile > 100
    ) {
      return 'Percentile must be between 0 and 100.';
    }
  } else if (
    agg.type === 'Sum' ||
    agg.type === 'Avg' ||
    agg.type === 'Min' ||
    agg.type === 'Max'
  ) {
    if (!agg.field) return `${agg.type} aggregation requires a field.`;
  }

  if (agg.field) {
    const desc = fieldMap.get(agg.field);
    if (!desc || !desc.aggregatable) {
      return `Field '${agg.field}' is not aggregatable for ${spec.source}.`;
    }
  }

  if (spec.groupBy) {
    const desc = fieldMap.get(spec.groupBy);
    if (!desc || !desc.groupable) {
      return `Field '${spec.groupBy}' cannot be used for groupBy in ${spec.source}.`;
    }
  }

  const checkFilterFields = (f?: MetricFilter): string | null => {
    if (!f) return null;
    for (const c of f.conditions) {
      const desc = fieldMap.get(c.field);
      if (!desc || !desc.filterable) {
        return `Unknown filter field '${c.field}' for ${spec.source}.`;
      }
    }
    return null;
  };

  return (
    checkFilterFields(spec.filter) ??
    checkFilterFields(agg.numerator) ??
    checkFilterFields(agg.denominator)
  );
}

const DATE_TOKEN_RE =
  /^@(today|now|yesterday|tomorrow|startofweek|startofmonth|startofquarter|startofyear)(?:([+-])(\d+)([dwhm]))?$/i;

export function resolveMetricDateToken(
  raw: string,
  now: Date = new Date(),
): Date | null {
  const m = DATE_TOKEN_RE.exec(raw.trim());
  if (!m) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const base = m[1].toLowerCase();
  const sign = m[2] === '-' ? -1 : 1;
  const amount = m[3] ? Number(m[3]) : 0;
  const unit = m[4]?.toLowerCase();

  let d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  if (base === 'now') d = new Date(now.getTime());
  else if (base === 'yesterday') d.setUTCDate(d.getUTCDate() - 1);
  else if (base === 'tomorrow') d.setUTCDate(d.getUTCDate() + 1);
  else if (base === 'startofweek') {
    const dow = d.getUTCDay();
    d.setUTCDate(d.getUTCDate() - (dow === 0 ? 6 : dow - 1));
  } else if (base === 'startofmonth') {
    d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  } else if (base === 'startofquarter') {
    const q = Math.floor(now.getUTCMonth() / 3) * 3;
    d = new Date(Date.UTC(now.getUTCFullYear(), q, 1));
  } else if (base === 'startofyear') {
    d = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  }

  if (amount > 0 && unit) {
    const delta = sign * amount;
    if (unit === 'd') d.setUTCDate(d.getUTCDate() + delta);
    else if (unit === 'w') d.setUTCDate(d.getUTCDate() + delta * 7);
    else if (unit === 'h') d.setTime(d.getTime() + delta * 3_600_000);
    else if (unit === 'm') d.setTime(d.getTime() + delta * 60_000);
  }
  return d;
}

export type MetricRow = Record<string, unknown>;

function matchesCondition(
  row: MetricRow,
  cond: MetricCondition,
  now: Date,
): boolean {
  const val = row[cond.field];
  const op = cond.op.trim().toLowerCase();
  if (op === 'isempty') {
    return val === null || val === undefined || val === '';
  }
  if (op === 'isnotempty') {
    return val !== null && val !== undefined && val !== '';
  }
  const rhs = cond.values[0];
  if (val instanceof Date) {
    const target =
      typeof rhs === 'string' ? resolveMetricDateToken(rhs, now) : null;
    if (!target) return false;
    if (op === 'lt' || op === '<') return val.getTime() < target.getTime();
    if (op === 'lte' || op === '<=') return val.getTime() <= target.getTime();
    if (op === 'gt' || op === '>') return val.getTime() > target.getTime();
    if (op === 'gte' || op === '>=') return val.getTime() >= target.getTime();
    if (op === 'eq' || op === '=') return val.getTime() === target.getTime();
    return false;
  }
  if (typeof val === 'boolean') {
    const rhsBool = rhs === true || rhs === 'true';
    if (op === 'eq' || op === '=') return val === rhsBool;
    if (op === 'neq' || op === '!=') return val !== rhsBool;
    return false;
  }
  if (typeof val === 'number') {
    const rhsNum = Number(rhs);
    if (Number.isNaN(rhsNum)) return false;
    if (op === 'eq' || op === '=') return val === rhsNum;
    if (op === 'neq' || op === '!=') return val !== rhsNum;
    if (op === 'lt' || op === '<') return val < rhsNum;
    if (op === 'lte' || op === '<=') return val <= rhsNum;
    if (op === 'gt' || op === '>') return val > rhsNum;
    if (op === 'gte' || op === '>=') return val >= rhsNum;
    if (op === 'in') return cond.values.map(Number).includes(val);
    return false;
  }
  const str = typeof val === 'string' ? val.toLowerCase() : '';
  const rhsStr =
    typeof rhs === 'string' || typeof rhs === 'number' || typeof rhs === 'boolean'
      ? String(rhs).toLowerCase()
      : '';
  if (op === 'eq' || op === '=') return str === rhsStr;
  if (op === 'neq' || op === '!=') return str !== rhsStr;
  if (op === 'in') {
    return cond.values.some(
      (v) =>
        str ===
        (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
          ? String(v).toLowerCase()
          : ''),
    );
  }
  if (op === 'notin') {
    return cond.values.every(
      (v) =>
        str !==
        (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
          ? String(v).toLowerCase()
          : ''),
    );
  }
  if (op === 'contains') return str.includes(rhsStr);
  return false;
}

function matchesFilter(
  row: MetricRow,
  filter: MetricFilter | undefined,
  now: Date,
): boolean {
  if (!filter || filter.conditions.length === 0) return true;
  if (filter.match === 'Any') {
    return filter.conditions.some((c) => matchesCondition(row, c, now));
  }
  return filter.conditions.every((c) => matchesCondition(row, c, now));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeAggregate(
  rows: readonly MetricRow[],
  spec: MetricSpec,
  now: Date,
): { value: number | null; sampleSize: number } {
  const agg = spec.aggregation;
  if (agg.type === 'Count') {
    return { value: rows.length, sampleSize: rows.length };
  }

  if (agg.type === 'Ratio') {
    const denomRows = agg.denominator
      ? rows.filter((r) => matchesFilter(r, agg.denominator, now))
      : rows;
    const numRows = denomRows.filter((r) =>
      matchesFilter(r, agg.numerator, now),
    );
    const denom = agg.denominatorField
      ? denomRows.reduce((s, r) => {
          const v = r[agg.denominatorField!];
          return typeof v === 'number' ? s + v : s;
        }, 0)
      : denomRows.length;
    if (denom <= 0) {
      return { value: null, sampleSize: 0 };
    }
    const num = agg.numeratorField
      ? numRows.reduce((s, r) => {
          const v = r[agg.numeratorField!];
          return typeof v === 'number' ? s + v : s;
        }, 0)
      : numRows.length;
    const factor = spec.unit === 'Percentage' ? 100 : 1;
    return {
      value: round2((num / denom) * factor),
      sampleSize: denomRows.length,
    };
  }

  // Drop null/missing measures (never zero them!)
  const nums: number[] = [];
  for (const r of rows) {
    const v = agg.field ? r[agg.field] : null;
    if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
  }
  if (nums.length === 0) {
    return { value: null, sampleSize: 0 };
  }

  if (agg.type === 'Sum') {
    return {
      value: round2(nums.reduce((a, b) => a + b, 0)),
      sampleSize: nums.length,
    };
  }
  if (agg.type === 'Avg') {
    return {
      value: round2(nums.reduce((a, b) => a + b, 0) / nums.length),
      sampleSize: nums.length,
    };
  }
  if (agg.type === 'Min') {
    return { value: round2(Math.min(...nums)), sampleSize: nums.length };
  }
  if (agg.type === 'Max') {
    return { value: round2(Math.max(...nums)), sampleSize: nums.length };
  }

  // Percentile (linear interpolation)
  const sorted = [...nums].sort((a, b) => a - b);
  const p = (agg.percentile ?? 95) / 100;
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const val =
    lo === hi
      ? sorted[lo]
      : sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  return { value: round2(val), sampleSize: sorted.length };
}

/**
 * Single shared source-agnostic metric evaluator.
 */
export function evaluateMetricSpec(
  rows: readonly MetricRow[],
  spec: MetricSpec,
  options?: {
    windowFrom?: Date;
    windowTo?: Date;
    now?: Date;
    labelResolver?: (key: string) => string;
  },
): MetricValueDto {
  const now = options?.now ?? new Date();
  const winField = spec.window?.field;
  const fromDate =
    options?.windowFrom ??
    (spec.window?.from ? resolveMetricDateToken(spec.window.from, now) : null);
  const toDate =
    options?.windowTo ??
    (spec.window?.to ? resolveMetricDateToken(spec.window.to, now) : null);

  const filtered = rows.filter((row) => {
    if (!matchesFilter(row, spec.filter, now)) return false;
    if (winField && (fromDate || toDate)) {
      const val = row[winField];
      if (!(val instanceof Date)) return false;
      if (fromDate && val.getTime() < fromDate.getTime()) return false;
      if (toDate && val.getTime() >= toDate.getTime()) return false;
    }
    return true;
  });

  const overall = computeAggregate(filtered, spec, now);

  const buckets: MetricBucketValueDto[] = [];
  if (spec.groupBy) {
    const grouped = new Map<string, MetricRow[]>();
    for (const row of filtered) {
      const raw = row[spec.groupBy];
      const key =
        typeof raw === 'string' && raw
          ? raw
          : typeof raw === 'number' || typeof raw === 'boolean'
            ? String(raw)
            : '__none__';
      const list = grouped.get(key) ?? [];
      list.push(row);
      grouped.set(key, list);
    }
    for (const [key, groupRows] of grouped.entries()) {
      const res = computeAggregate(groupRows, spec, now);
      buckets.push({
        key,
        label:
          key === '__none__'
            ? 'Unassigned'
            : options?.labelResolver
              ? options.labelResolver(key)
              : key,
        value: res.value,
        sampleSize: res.sampleSize,
      });
    }
  }

  return {
    value: overall.value,
    unit: spec.unit,
    sampleSize: overall.sampleSize,
    buckets,
  };
}

function judgeSingleValue(
  value: number | null,
  direction: MetricDirection,
  target: number,
  warning: number,
): KpiStatus {
  if (value === null) return 'NoData';
  if (direction === 'Increase') {
    if (value >= target) return 'OnTrack';
    if (value >= warning) return 'AtRisk';
    return 'OffTrack';
  }
  if (value <= target) return 'OnTrack';
  if (value <= warning) return 'AtRisk';
  return 'OffTrack';
}

const STATUS_SEVERITY: Record<KpiStatus, number> = {
  NoData: 0,
  OnTrack: 1,
  AtRisk: 2,
  OffTrack: 3,
};

/** Evaluates KPI status; grouped metrics are judged on the worst bucket. */
export function evaluateKpiStatus(
  direction: MetricDirection,
  target: number,
  warning: number,
  evaluated: MetricValueDto,
): KpiStatus {
  if (evaluated.buckets.length > 0) {
    let worst: KpiStatus = 'NoData';
    for (const b of evaluated.buckets) {
      const st = judgeSingleValue(b.value, direction, target, warning);
      if (STATUS_SEVERITY[st] > STATUS_SEVERITY[worst]) worst = st;
    }
    return worst;
  }
  return judgeSingleValue(evaluated.value, direction, target, warning);
}

/** Key result progress = clamp((current - start) / (target - start), 0, 1). */
export function computeKeyResultProgress(
  startValue: number,
  targetValue: number,
  currentValue: number | null,
): number {
  if (currentValue === null) return 0;
  const span = targetValue - startValue;
  if (span === 0) return currentValue >= targetValue ? 1 : 0;
  const raw = (currentValue - startValue) / span;
  return round2(Math.min(1, Math.max(0, raw)));
}
