import type {
  LoadLevel,
  PerformanceComponentDto,
  PerformancePeriod,
  PerformanceStage,
  SprintBurndownPointDto,
} from '@ktask/contracts';

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeProjectHealth(input: {
  openCount: number;
  overdueCount: number;
  blockedCount: number;
  agingCount: number;
}): number {
  if (input.openCount <= 0) return 100;
  const raw =
    100 -
    (60 * input.overdueCount) / input.openCount -
    (25 * input.blockedCount) / input.openCount -
    (15 * input.agingCount) / input.openCount;
  return roundTo(clamp(raw, 0, 100), 1);
}

/**
 * Verified formula from legacy AnalyticsEndpoints:
 * round(clamp(100 - max(0, elapsed - completion) * 100 - 50 * min(1, blocked/total), 0, 100), 1)
 */
export function computeSprintHealth(input: {
  totalItems: number;
  doneItems: number;
  blockedItems: number;
  startDate: Date;
  endDate: Date;
  now?: Date;
}): { score: number; elapsedRatio: number; completionRatio: number } {
  if (input.totalItems <= 0) {
    return { score: 100, elapsedRatio: 0, completionRatio: 1 };
  }
  const now = input.now ?? new Date();
  const totalMs = Math.max(
    1,
    input.endDate.getTime() - input.startDate.getTime(),
  );
  const elapsedRatio = clamp(
    (now.getTime() - input.startDate.getTime()) / totalMs,
    0,
    1,
  );
  const completionRatio = clamp(input.doneItems / input.totalItems, 0, 1);
  const scheduleGap = Math.max(0, elapsedRatio - completionRatio);
  const blockedRatio = Math.min(1, input.blockedItems / input.totalItems);
  const raw = 100 - scheduleGap * 100 - 50 * blockedRatio;
  return {
    score: roundTo(clamp(raw, 0, 100), 1),
    elapsedRatio: roundTo(elapsedRatio, 3),
    completionRatio: roundTo(completionRatio, 3),
  };
}

export function computeLoadLevel(
  openCount: number,
  inProgressCount: number,
  wipCap: number,
): LoadLevel {
  if (openCount <= 0) return 'idle';
  if (inProgressCount > wipCap) return 'overloaded';
  if (inProgressCount === wipCap) return 'atCapacity';
  return 'balanced';
}

export function computeReopenPenalty(reopenCount: number): number {
  if (reopenCount <= 0) return 0;
  return (reopenCount * (reopenCount + 1)) / 2;
}

/**
 * Computes [start, end) UTC instants for a week (Monday), month, or quarter
 * in the target IANA timezone (default Asia/Ho_Chi_Minh).
 */
export function resolvePeriodBounds(
  period: PerformancePeriod,
  timezone = 'Asia/Ho_Chi_Minh',
  now: Date = new Date(),
  periodsBack = 0,
): { start: Date; end: Date; label: string } {
  const safeTz = isValidTimeZone(timezone) ? timezone : 'Asia/Ho_Chi_Minh';
  const localParts = getLocalDateParts(now, safeTz);
  const offsetMs = getTimeZoneOffsetMs(now, safeTz);

  let startYear = localParts.year;
  let startMonth = localParts.month; // 0-based
  let startDay = localParts.day;
  let endYear = startYear;
  let endMonth = startMonth;
  let endDay = startDay;

  if (period === 'week') {
    const localDate = new Date(Date.UTC(startYear, startMonth, startDay));
    const dow = localDate.getUTCDay(); // 0=Sun..6=Sat
    const diffToMonday = dow === 0 ? 6 : dow - 1;
    localDate.setUTCDate(localDate.getUTCDate() - diffToMonday - periodsBack * 7);
    const endLocal = new Date(localDate.getTime() + 7 * 86_400_000);
    startYear = localDate.getUTCFullYear();
    startMonth = localDate.getUTCMonth();
    startDay = localDate.getUTCDate();
    endYear = endLocal.getUTCFullYear();
    endMonth = endLocal.getUTCMonth();
    endDay = endLocal.getUTCDate();
  } else if (period === 'month') {
    const startLocal = new Date(Date.UTC(startYear, startMonth - periodsBack, 1));
    const endLocal = new Date(
      Date.UTC(startLocal.getUTCFullYear(), startLocal.getUTCMonth() + 1, 1),
    );
    startYear = startLocal.getUTCFullYear();
    startMonth = startLocal.getUTCMonth();
    startDay = 1;
    endYear = endLocal.getUTCFullYear();
    endMonth = endLocal.getUTCMonth();
    endDay = 1;
  } else {
    const currentQ = Math.floor(startMonth / 3);
    const startLocal = new Date(
      Date.UTC(startYear, (currentQ - periodsBack) * 3, 1),
    );
    const endLocal = new Date(
      Date.UTC(startLocal.getUTCFullYear(), startLocal.getUTCMonth() + 3, 1),
    );
    startYear = startLocal.getUTCFullYear();
    startMonth = startLocal.getUTCMonth();
    startDay = 1;
    endYear = endLocal.getUTCFullYear();
    endMonth = endLocal.getUTCMonth();
    endDay = 1;
  }

  const start = new Date(Date.UTC(startYear, startMonth, startDay) - offsetMs);
  const end = new Date(Date.UTC(endYear, endMonth, endDay) - offsetMs);
  const label = `${startYear}-${String(startMonth + 1).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`;
  return { start, end, label };
}

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function getLocalDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const num = (t: string) =>
    Number(parts.find((p) => p.type === t)?.value ?? '0');
  return {
    year: num('year'),
    month: num('month') - 1,
    day: num('day'),
    hour: num('hour') === 24 ? 0 : num('hour'),
    minute: num('minute'),
    second: num('second'),
  };
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const p = getLocalDateParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month, p.day, p.hour, p.minute, p.second);
  const roundedDate = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - roundedDate;
}

export interface PerformanceCalcInput {
  readonly completedWithDuePoints: number;
  readonly completedOnTimePoints: number;
  readonly completedPoints: number;
  readonly reopenPenaltyTotal: number;
  readonly prev4PeriodAvgPoints: number;
  readonly openWithDuePoints: number;
  readonly overdueOpenPoints: number;
  readonly weights: {
    onTime: number;
    quality: number;
    output: number;
    overdueControl: number;
  };
}

export function computePerformanceScore(input: PerformanceCalcInput): {
  score: number | null;
  stage: PerformanceStage | null;
  components: PerformanceComponentDto[];
} {
  const onTimeVal =
    input.completedWithDuePoints > 0
      ? roundTo(
          clamp(
            (input.completedOnTimePoints / input.completedWithDuePoints) * 100,
            0,
            100,
          ),
          1,
        )
      : null;

  const qualityVal =
    input.completedPoints > 0
      ? roundTo(
          clamp(
            100 - (input.reopenPenaltyTotal / input.completedPoints) * 100,
            0,
            100,
          ),
          1,
        )
      : null;

  const outputVal =
    input.prev4PeriodAvgPoints > 0
      ? roundTo(
          clamp((input.completedPoints / input.prev4PeriodAvgPoints) * 100, 0, 100),
          1,
        )
      : input.completedPoints > 0
        ? 100
        : null;

  const overdueVal =
    input.openWithDuePoints > 0
      ? roundTo(
          clamp(
            100 - (input.overdueOpenPoints / input.openWithDuePoints) * 100,
            0,
            100,
          ),
          1,
        )
      : null;

  const components: PerformanceComponentDto[] = [
    {
      key: 'onTime',
      label: 'On-time delivery',
      value: onTimeVal,
      weight: input.weights.onTime,
      explanation:
        onTimeVal === null
          ? 'No completed Tasks or Bugs with due dates in this period.'
          : `${roundTo(input.completedOnTimePoints, 1)} of ${roundTo(input.completedWithDuePoints, 1)} due-dated points finished on or before their due date.`,
    },
    {
      key: 'quality',
      label: 'Quality',
      value: qualityVal,
      weight: input.weights.quality,
      explanation:
        qualityVal === null
          ? 'No completed Tasks or Bugs in this period.'
          : `100 minus quadratic reopen penalty (${roundTo(input.reopenPenaltyTotal, 1)}) over ${roundTo(input.completedPoints, 1)} completed points.`,
    },
    {
      key: 'output',
      label: 'Output consistency',
      value: outputVal,
      weight: input.weights.output,
      explanation:
        outputVal === null
          ? 'No completed output in this period or the previous 4 periods.'
          : `${roundTo(input.completedPoints, 1)} points completed vs ${roundTo(input.prev4PeriodAvgPoints, 1)} avg over the prior 4 periods.`,
    },
    {
      key: 'overdueControl',
      label: 'Overdue control',
      value: overdueVal,
      weight: input.weights.overdueControl,
      explanation:
        overdueVal === null
          ? 'No open Tasks or Bugs with due dates.'
          : `${roundTo(input.overdueOpenPoints, 1)} overdue points out of ${roundTo(input.openWithDuePoints, 1)} open due-dated points.`,
    },
  ];

  let weightedSum = 0;
  let activeWeight = 0;
  for (const c of components) {
    if (c.value !== null && c.weight > 0) {
      weightedSum += c.value * c.weight;
      activeWeight += c.weight;
    }
  }

  if (activeWeight <= 0) {
    return { score: null, stage: null, components };
  }

  const score = roundTo(clamp(weightedSum / activeWeight, 0, 100), 1);
  const stage: PerformanceStage =
    score < 30 ? 'low' : score > 65 ? 'high' : 'medium';

  return { score, stage, components };
}

/**
 * Computes sprint burndown daily from startDate to end (completed) or max(end, today) (active).
 */
export function computeSprintBurndown(input: {
  startDate: Date;
  endDate: Date;
  isCompleted: boolean;
  items: ReadonlyArray<{
    id: string;
    points: number;
    currentStatusId: string;
    transitions: ReadonlyArray<{
      fromStatusId: string | null;
      toStatusId: string;
      changedAt: Date;
    }>;
  }>;
  doneStatusIds: Set<string>;
  now?: Date;
}): SprintBurndownPointDto[] {
  const now = input.now ?? new Date();
  const startDay = new Date(
    Date.UTC(
      input.startDate.getUTCFullYear(),
      input.startDate.getUTCMonth(),
      input.startDate.getUTCDate(),
    ),
  );
  const endBound = input.isCompleted
    ? input.endDate
    : new Date(Math.max(input.endDate.getTime(), now.getTime()));
  const endDay = new Date(
    Date.UTC(
      endBound.getUTCFullYear(),
      endBound.getUTCMonth(),
      endBound.getUTCDate(),
    ),
  );

  const totalPoints = input.items.reduce((sum, i) => sum + i.points, 0);
  const days: Date[] = [];
  const cursor = new Date(startDay.getTime());
  while (cursor.getTime() <= endDay.getTime() && days.length < 90) {
    days.push(new Date(cursor.getTime()));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  if (days.length === 0) days.push(startDay);

  const totalSteps = Math.max(1, days.length - 1);

  return days.map((day, idx) => {
    const nextDayMs = day.getTime() + 86_400_000;
    let remaining = 0;

    for (const item of input.items) {
      const sorted = [...item.transitions].sort(
        (a, b) => a.changedAt.getTime() - b.changedAt.getTime(),
      );
      let statusOnDay: string | null = null;
      for (const tr of sorted) {
        if (tr.changedAt.getTime() < nextDayMs) {
          statusOnDay = tr.toStatusId;
        }
      }
      if (!statusOnDay) {
        statusOnDay =
          sorted.length > 0 && sorted[0].fromStatusId
            ? sorted[0].fromStatusId
            : item.currentStatusId;
      }
      if (!input.doneStatusIds.has(statusOnDay)) {
        remaining += item.points;
      }
    }

    const ideal = Math.max(0, totalPoints * (1 - idx / totalSteps));
    return {
      date: day.toISOString().slice(0, 10),
      idealRemaining: roundTo(ideal, 1),
      actualRemaining: roundTo(remaining, 1),
    };
  });
}
