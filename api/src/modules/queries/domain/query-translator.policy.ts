import type {
  QueryCondition,
  QueryDefinition,
  QueryPresetDto,
} from '@ktask/contracts';

export type CanonicalOp =
  | 'eq'
  | 'neq'
  | 'in'
  | 'notin'
  | 'lt'
  | 'lte'
  | 'gt'
  | 'gte'
  | 'contains'
  | 'isempty'
  | 'isnotempty';

const OPERATOR_ALIASES: Record<string, CanonicalOp> = {
  eq: 'eq',
  '=': 'eq',
  '==': 'eq',
  neq: 'neq',
  '!=': 'neq',
  '<>': 'neq',
  in: 'in',
  notin: 'notin',
  lt: 'lt',
  '<': 'lt',
  lte: 'lte',
  '<=': 'lte',
  gt: 'gt',
  '>': 'gt',
  gte: 'gte',
  '>=': 'gte',
  contains: 'contains',
  like: 'contains',
  isempty: 'isempty',
  isnotempty: 'isnotempty',
};

export const WORK_ITEM_FIELD_MAP: Record<string, string> = {
  type: 'type',
  status: 'statusId',
  statusid: 'statusId',
  priority: 'priority',
  assignee: 'assigneeId',
  assigneeid: 'assigneeId',
  reporter: 'reporterId',
  reporterid: 'reporterId',
  sprint: 'sprintId',
  sprintid: 'sprintId',
  parent: 'parentId',
  parentid: 'parentId',
  title: 'title',
  description: 'description',
  duedate: 'dueDate',
  createdat: 'createdAt',
  updatedat: 'updatedAt',
  storypoints: 'storyPoints',
  estimatehours: 'estimateHours',
  spenthours: 'spentHours',
  isarchived: 'isArchived',
  number: 'number',
  labels: 'labelIds',
  labelids: 'labelIds',
};

export const TIME_LOG_FIELD_MAP: Record<string, string> = {
  loggedat: 'loggedAt',
  logger: 'userId',
  loggedby: 'userId',
  loggedweek: 'loggedWeek',
  loggedmonth: 'loggedMonth',
};

export const WORK_ITEM_GROUP_AXES: Record<string, string> = {
  type: 'type',
  priority: 'priority',
  status: 'statusId',
  statusid: 'statusId',
  assignee: 'assigneeId',
  assigneeid: 'assigneeId',
  sprint: 'sprintId',
  sprintid: 'sprintId',
  parent: 'parentId',
  parentid: 'parentId',
  reporter: 'reporterId',
  reporterid: 'reporterId',
};

export const TIME_LOG_GROUP_AXES: Record<string, string> = {
  logger: 'userId',
  loggedby: 'userId',
  loggedweek: 'loggedWeek',
  loggedmonth: 'loggedMonth',
};

export const SORT_FIELD_WHITELIST: Record<string, string> = {
  createdat: 'createdAt',
  updatedat: 'updatedAt',
  duedate: 'dueDate',
  priority: 'priority',
  type: 'type',
  title: 'title',
  number: 'number',
  storypoints: 'storyPoints',
  estimatehours: 'estimateHours',
  spenthours: 'spentHours',
};

const DATE_FIELDS = new Set(['dueDate', 'createdAt', 'updatedAt', 'loggedAt']);
const NUMERIC_FIELDS = new Set([
  'storyPoints',
  'estimateHours',
  'spentHours',
  'number',
]);

export function normalizeOperator(raw: string): CanonicalOp {
  const key = raw.trim().toLowerCase();
  const mapped = OPERATOR_ALIASES[key];
  if (!mapped) {
    throw new Error(`Unknown operator '${raw}'.`);
  }
  return mapped;
}

export function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const DATE_TOKEN_REGEX =
  /^@(today|now|yesterday|tomorrow|startofweek|startofmonth|startofquarter|startofyear)(?:([+-])(\d+)([dwhm]))?$/i;

/**
 * Resolves `@today`, `@startofweek` (Monday UTC), `@startofmonth`, `@startofquarter`,
 * `@startofyear` with optional `+/-N[d|w|h|m]` offsets.
 */
export function resolveDateToken(raw: string, now: Date = new Date()): Date | null {
  const trimmed = raw.trim();
  const match = DATE_TOKEN_REGEX.exec(trimmed);
  if (!match) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const baseToken = match[1].toLowerCase();
  const sign = match[2] === '-' ? -1 : 1;
  const amount = match[3] ? Number(match[3]) : 0;
  const unit = match[4]?.toLowerCase();

  let date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );

  switch (baseToken) {
    case 'now':
      date = new Date(now.getTime());
      break;
    case 'today':
      break;
    case 'yesterday':
      date.setUTCDate(date.getUTCDate() - 1);
      break;
    case 'tomorrow':
      date.setUTCDate(date.getUTCDate() + 1);
      break;
    case 'startofweek': {
      // Monday = 1 ... Sunday = 0 -> offset back to Monday
      const dow = date.getUTCDay();
      const diffToMonday = dow === 0 ? 6 : dow - 1;
      date.setUTCDate(date.getUTCDate() - diffToMonday);
      break;
    }
    case 'startofmonth':
      date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      break;
    case 'startofquarter': {
      const qMonth = Math.floor(now.getUTCMonth() / 3) * 3;
      date = new Date(Date.UTC(now.getUTCFullYear(), qMonth, 1));
      break;
    }
    case 'startofyear':
      date = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
      break;
  }

  if (amount > 0 && unit) {
    const delta = sign * amount;
    if (unit === 'd') date.setUTCDate(date.getUTCDate() + delta);
    else if (unit === 'w') date.setUTCDate(date.getUTCDate() + delta * 7);
    else if (unit === 'h') date.setTime(date.getTime() + delta * 3_600_000);
    else if (unit === 'm') date.setTime(date.getTime() + delta * 60_000);
  }
  return date;
}

export interface ValidatedCondition {
  readonly target: 'workItem' | 'timeLog';
  readonly canonicalField: string;
  readonly op: CanonicalOp;
  readonly values: readonly (string | number | boolean | null)[];
}

export interface ValidatedQueryPlan {
  readonly match: 'all' | 'any';
  readonly workItemConditions: readonly ValidatedCondition[];
  readonly timeLogConditions: readonly ValidatedCondition[];
  readonly sort: ReadonlyArray<{ field: string; direction: 'asc' | 'desc' }>;
  readonly groupAxis: 'workItem' | 'timeLog' | null;
  readonly primaryGroupField: string | null;
  readonly secondaryGroupField: string | null;
  readonly includeArchived: boolean;
}

export function validateAndNormalizeQuery(
  definition: QueryDefinition,
  actorId: string,
): ValidatedQueryPlan {
  const workItemConditions: ValidatedCondition[] = [];
  const timeLogConditions: ValidatedCondition[] = [];

  for (const cond of definition.conditions) {
    const op = normalizeOperator(cond.op);
    const fieldKey = cond.field.trim().toLowerCase();
    const resolvedValues = cond.values.map((v) =>
      typeof v === 'string' && v.trim().toLowerCase() === '@me' ? actorId : v,
    );

    if (fieldKey in WORK_ITEM_FIELD_MAP) {
      workItemConditions.push({
        target: 'workItem',
        canonicalField: WORK_ITEM_FIELD_MAP[fieldKey],
        op,
        values: resolvedValues,
      });
    } else if (fieldKey in TIME_LOG_FIELD_MAP) {
      timeLogConditions.push({
        target: 'timeLog',
        canonicalField: TIME_LOG_FIELD_MAP[fieldKey],
        op,
        values: resolvedValues,
      });
    } else {
      throw new Error(`Unknown query field '${cond.field}'.`);
    }
  }

  const sort: Array<{ field: string; direction: 'asc' | 'desc' }> = [];
  for (const s of definition.sort) {
    const mapped = SORT_FIELD_WHITELIST[s.field.trim().toLowerCase()];
    if (!mapped) throw new Error(`Unsupported sort field '${s.field}'.`);
    sort.push({ field: mapped, direction: s.direction });
  }

  let groupAxis: 'workItem' | 'timeLog' | null = null;
  let primaryGroupField: string | null = null;
  let secondaryGroupField: string | null = null;

  if (definition.groupBy) {
    const key = definition.groupBy.trim().toLowerCase();
    if (key in WORK_ITEM_GROUP_AXES) {
      groupAxis = 'workItem';
      primaryGroupField = WORK_ITEM_GROUP_AXES[key];
    } else if (key in TIME_LOG_GROUP_AXES) {
      groupAxis = 'timeLog';
      primaryGroupField = TIME_LOG_GROUP_AXES[key];
    } else {
      throw new Error(`Unsupported groupBy axis '${definition.groupBy}'.`);
    }
  }

  if (definition.secondaryGroupBy) {
    const key = definition.secondaryGroupBy.trim().toLowerCase();
    const secAxis: 'workItem' | 'timeLog' | null =
      key in WORK_ITEM_GROUP_AXES
        ? 'workItem'
        : key in TIME_LOG_GROUP_AXES
          ? 'timeLog'
          : null;
    if (!secAxis) {
      throw new Error(
        `Unsupported secondary groupBy axis '${definition.secondaryGroupBy}'.`,
      );
    }
    if (groupAxis && secAxis !== groupAxis) {
      throw new Error(
        'Cannot combine a work item groupBy axis with a time log groupBy axis.',
      );
    }
    groupAxis = secAxis;
    secondaryGroupField =
      secAxis === 'workItem'
        ? WORK_ITEM_GROUP_AXES[key]
        : TIME_LOG_GROUP_AXES[key];
  }

  return {
    match: definition.match,
    workItemConditions,
    timeLogConditions,
    sort,
    groupAxis,
    primaryGroupField,
    secondaryGroupField,
    includeArchived: definition.includeArchived,
  };
}

export function isoWeekKey(date: Date): string {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function isoMonthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function scalarToString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Date) return value.toISOString();
  return '';
}

export function evaluateCondition(
  rawValue: unknown,
  cond: ValidatedCondition,
  now: Date = new Date(),
): boolean {
  const { canonicalField, op, values } = cond;

  if (op === 'isempty') {
    if (Array.isArray(rawValue)) return rawValue.length === 0;
    return rawValue === null || rawValue === undefined || rawValue === '';
  }
  if (op === 'isnotempty') {
    if (Array.isArray(rawValue)) return rawValue.length > 0;
    return rawValue !== null && rawValue !== undefined && rawValue !== '';
  }

  const first = values[0];

  // Array fields (e.g. labelIds)
  if (Array.isArray(rawValue)) {
    const strSet = new Set(rawValue.map(String));
    if (op === 'eq' || op === 'contains') return first !== undefined && strSet.has(String(first));
    if (op === 'neq') return first === undefined || !strSet.has(String(first));
    if (op === 'in') return values.some((v) => strSet.has(String(v)));
    if (op === 'notin') return values.every((v) => !strSet.has(String(v)));
    return false;
  }

  // Date fields
  if (DATE_FIELDS.has(canonicalField)) {
    const itemDate = rawValue instanceof Date ? rawValue : null;
    if (!itemDate) return false;
    const target =
      typeof first === 'string' ? resolveDateToken(first, now) : null;
    if (!target) return false;
    const a = itemDate.getTime();
    const b = target.getTime();
    if (op === 'eq') return Math.abs(a - b) < 86_400_000 && itemDate.toISOString().slice(0, 10) === target.toISOString().slice(0, 10);
    if (op === 'neq') return itemDate.toISOString().slice(0, 10) !== target.toISOString().slice(0, 10);
    if (op === 'lt') return a < b;
    if (op === 'lte') return a <= b;
    if (op === 'gt') return a > b;
    if (op === 'gte') return a >= b;
    return false;
  }

  // Numeric fields
  if (NUMERIC_FIELDS.has(canonicalField)) {
    const num = typeof rawValue === 'number' ? rawValue : null;
    if (num === null) return false;
    const rhs = Number(first);
    if (Number.isNaN(rhs)) return false;
    if (op === 'eq') return num === rhs;
    if (op === 'neq') return num !== rhs;
    if (op === 'lt') return num < rhs;
    if (op === 'lte') return num <= rhs;
    if (op === 'gt') return num > rhs;
    if (op === 'gte') return num >= rhs;
    if (op === 'in') return values.map(Number).includes(num);
    if (op === 'notin') return !values.map(Number).includes(num);
    return false;
  }

  // String / boolean / enum fields
  const lhsStr = scalarToString(rawValue);
  const lhsLower = lhsStr.toLowerCase();
  if (op === 'eq') return lhsLower === String(first ?? '').toLowerCase();
  if (op === 'neq') return lhsLower !== String(first ?? '').toLowerCase();
  if (op === 'in') {
    return values.some((v) => lhsLower === String(v ?? '').toLowerCase());
  }
  if (op === 'notin') {
    return values.every((v) => lhsLower !== String(v ?? '').toLowerCase());
  }
  if (op === 'contains') {
    const needle = String(first ?? '');
    if (!needle) return true;
    const regex = new RegExp(escapeRegex(needle), 'i');
    return regex.test(lhsStr);
  }
  return false;
}

export function buildQueryPresets(): QueryPresetDto[] {
  const emptyDef = (
    conditions: QueryCondition[],
    overrides?: Partial<QueryDefinition>,
  ): QueryDefinition => ({
    match: 'all',
    conditions,
    sort: [{ field: 'updatedAt', direction: 'desc' }],
    groupBy: null,
    secondaryGroupBy: null,
    chartType: 'table',
    includeArchived: false,
    ...overrides,
  });

  return [
    {
      id: 'preset-my-items',
      name: 'My assigned work',
      description: 'Items currently assigned to you, grouped by priority.',
      definition: emptyDef([{ field: 'assignee', op: 'eq', values: ['@me'] }], {
        groupBy: 'priority',
        chartType: 'bar',
      }),
    },
    {
      id: 'preset-high-bugs',
      name: 'High & Critical bugs',
      description: 'Open Critical or High priority defects.',
      definition: emptyDef(
        [
          { field: 'type', op: 'eq', values: ['Bug'] },
          { field: 'priority', op: 'in', values: ['Critical', 'High'] },
        ],
        { groupBy: 'status', chartType: 'bar' },
      ),
    },
    {
      id: 'preset-overdue',
      name: 'Overdue items',
      description: 'Items with due date earlier than today.',
      definition: emptyDef(
        [{ field: 'dueDate', op: 'lt', values: ['@today'] }],
        { sort: [{ field: 'dueDate', direction: 'asc' }] },
      ),
    },
    {
      id: 'preset-unassigned',
      name: 'Unassigned items',
      description: 'Items needing an owner.',
      definition: emptyDef([{ field: 'assignee', op: 'isempty', values: [] }], {
        groupBy: 'type',
        chartType: 'pie',
      }),
    },
    {
      id: 'preset-time-this-month',
      name: 'Time logged this month',
      description: 'Hours logged since the start of the current month by member.',
      definition: emptyDef(
        [{ field: 'loggedAt', op: 'gte', values: ['@startofmonth'] }],
        { groupBy: 'loggedBy', chartType: 'bar' },
      ),
    },
  ];
}
