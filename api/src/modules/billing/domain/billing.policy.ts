import { randomBytes } from 'node:crypto';
import type {
  BillingInterval,
  InvoiceKind,
  PaidBillingInterval,
  PlanEntitlements,
  PlanFamily,
  PricingModel,
  SubscriptionStatus,
} from '@ktask/contracts';

export const PROTECTED_PLAN_CODES = new Set([
  'free',
  'business-2026',
  'enterprise',
]);

export const TRIAL_PLAN_CODE = 'business-2026';
export const FREE_PLAN_CODE = 'free';
export const TRIAL_DAYS = 14;
export const TRIAL_SEATS = 10;
export const GRACE_DAYS = 7;
export const STANDARD_INVOICE_EXPIRY_HOURS = 48;

export const STALE_VERSION_MESSAGE =
  'Send the version you read, so a change made since then is not overwritten.';
export const PLATFORM_ADMIN_ONLY_MESSAGE =
  'Only platform administrators can manage subscriptions.';

export interface SeedPlanDefinition {
  readonly code: string;
  readonly name: string;
  readonly family: PlanFamily;
  readonly pricingModel: PricingModel;
  readonly seatPriceMonthly: number;
  readonly seatPriceYearly: number;
  readonly minSeats: number;
  readonly isPublic: boolean;
  readonly sortOrder: number;
  readonly entitlements: PlanEntitlements;
}

export const SEED_PLANS: readonly SeedPlanDefinition[] = [
  {
    code: 'free',
    name: 'Free',
    family: 'Free',
    pricingModel: 'Free',
    seatPriceMonthly: 0,
    seatPriceYearly: 0,
    minSeats: 1,
    isPublic: true,
    sortOrder: 10,
    entitlements: {
      limits: {
        Seats: 5,
        Stakeholders: 2,
        Projects: 3,
        StorageMb: 500,
        AiRequests: 50,
        AuditLogDays: 7,
      },
      perSeat: {},
      features: [],
    },
  },
  {
    code: 'team-2026',
    name: 'Team',
    family: 'Team',
    pricingModel: 'PerSeat',
    seatPriceMonthly: 150_000,
    seatPriceYearly: 1_500_000,
    minSeats: 2,
    isPublic: true,
    sortOrder: 20,
    entitlements: {
      limits: {
        Stakeholders: 10,
        Projects: 20,
        AuditLogDays: 90,
      },
      perSeat: {
        StorageMb: 2048,
        AiRequests: 200,
      },
      features: [
        'Webhooks',
        'Integrations',
        'Mcp',
        'Automation',
        'Testing',
      ],
    },
  },
  {
    code: 'business-2026',
    name: 'Business',
    family: 'Business',
    pricingModel: 'PerSeat',
    seatPriceMonthly: 300_000,
    seatPriceYearly: 3_000_000,
    minSeats: 2,
    isPublic: true,
    sortOrder: 30,
    entitlements: {
      limits: {
        Stakeholders: 50,
        Projects: null,
        AuditLogDays: 365,
      },
      perSeat: {
        StorageMb: 10240,
        AiRequests: 1000,
      },
      features: [
        'Webhooks',
        'Integrations',
        'Mcp',
        'Automation',
        'Testing',
        'PerformanceKpis',
      ],
    },
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    family: 'Enterprise',
    pricingModel: 'Custom',
    seatPriceMonthly: 0,
    seatPriceYearly: 0,
    minSeats: 1,
    isPublic: false,
    sortOrder: 40,
    entitlements: {
      limits: {
        Seats: null,
        Stakeholders: null,
        Projects: null,
        StorageMb: null,
        AiRequests: null,
        AuditLogDays: null,
      },
      perSeat: {},
      features: [
        'Webhooks',
        'Integrations',
        'Mcp',
        'Automation',
        'Testing',
        'PerformanceKpis',
      ],
    },
  },
];

export const FEATURE_REQUIRED_FAMILY: Record<string, string> = {
  Webhooks: 'Team',
  Integrations: 'Team',
  Mcp: 'Team',
  Automation: 'Team',
  Testing: 'Team',
  PerformanceKpis: 'Business',
};

export function normalizeLimitKey(key: string): string {
  if (key === 'AiRequestsPerMonth') return 'AiRequests';
  return key;
}

export function isPaidStatusActive(status: SubscriptionStatus): boolean {
  return status === 'Trialing' || status === 'Active' || status === 'PastDue';
}

export interface ComputedEntitlements {
  readonly effectivePlanCode: string;
  readonly limits: Record<string, number | null>;
  readonly features: ReadonlySet<string>;
}

/**
 * Computes effective limits & features for a workspace:
 * - Trialing / Active / PastDue use the subscription's plan + perSeat * seats + overrides.
 * - Expired / Canceled / missing subscription fall back to Free plan entitlements.
 */
export function computeEffectiveEntitlements(input: {
  subscription: {
    status: SubscriptionStatus;
    seats: number;
    entitlementOverrides: PlanEntitlements | null;
  } | null;
  plan: {
    code: string;
    pricingModel: PricingModel;
    entitlements: PlanEntitlements;
  } | null;
  freePlan: {
    code: string;
    pricingModel: PricingModel;
    entitlements: PlanEntitlements;
  };
}): ComputedEntitlements {
  const useSubscribed =
    input.subscription !== null &&
    input.plan !== null &&
    isPaidStatusActive(input.subscription.status);

  const activePlan = useSubscribed ? input.plan! : input.freePlan;
  const seats = useSubscribed ? Math.max(1, input.subscription!.seats) : 1;
  const overrides = useSubscribed
    ? input.subscription!.entitlementOverrides
    : null;

  const limits: Record<string, number | null> = {};
  const allKeys = new Set<string>([
    ...Object.keys(activePlan.entitlements.limits),
    ...Object.keys(activePlan.entitlements.perSeat),
    ...(overrides ? Object.keys(overrides.limits) : []),
    ...(overrides ? Object.keys(overrides.perSeat) : []),
  ]);

  if (activePlan.pricingModel === 'PerSeat') {
    allKeys.add('Seats');
  }

  for (const rawKey of allKeys) {
    const key = normalizeLimitKey(rawKey);
    if (overrides && Object.prototype.hasOwnProperty.call(overrides.limits, rawKey)) {
      limits[key] = overrides.limits[rawKey] ?? null;
      continue;
    }
    if (key === 'Seats' && activePlan.pricingModel === 'PerSeat') {
      limits[key] = seats;
      continue;
    }
    const base = activePlan.entitlements.limits[rawKey];
    if (base === null) {
      limits[key] = null;
      continue;
    }
    const perSeatVal =
      (overrides?.perSeat[rawKey] ?? activePlan.entitlements.perSeat[rawKey]) ??
      0;
    const computed = (base ?? 0) + perSeatVal * seats;
    limits[key] = computed;
  }

  const features = new Set<string>(activePlan.entitlements.features);
  if (overrides?.features) {
    for (const f of overrides.features) features.add(f);
  }

  return {
    effectivePlanCode: activePlan.code,
    limits,
    features,
  };
}

/** Add N calendar months (clamping end-of-month, e.g. Jan 31 + 1m -> Feb 28/29). */
export function addCalendarMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const maxDayInMonth = new Date(
    Date.UTC(targetYear, normalizedMonth + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(day, maxDayInMonth);
  return new Date(
    Date.UTC(
      targetYear,
      normalizedMonth,
      clampedDay,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
}

export function computePeriodEnd(
  start: Date,
  interval: PaidBillingInterval,
): Date {
  return interval === 'Year'
    ? addCalendarMonths(start, 12)
    : addCalendarMonths(start, 1);
}

export function roundUpToThousandVnd(amount: number): number {
  if (amount <= 0) return 0;
  return Math.ceil(amount / 1000) * 1000;
}

export interface QuoteCalculation {
  readonly kind: InvoiceKind;
  readonly unitPrice: number;
  readonly amount: number;
  readonly periodStart: Date;
  readonly periodEnd: Date;
  readonly prorated: boolean;
}

/**
 * Pure server-side pricing & proration calculator (F16).
 */
export function calculateBillingQuote(input: {
  now: Date;
  current: {
    status: SubscriptionStatus;
    planCode: string;
    planSortOrder: number;
    interval: BillingInterval;
    seats: number;
    unitPriceMonthly: number;
    unitPriceYearly: number;
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
  } | null;
  targetPlan: {
    code: string;
    sortOrder: number;
    pricingModel: PricingModel;
    seatPriceMonthly: number;
    seatPriceYearly: number;
    minSeats: number;
  };
  targetInterval: PaidBillingInterval;
  targetSeats: number;
  usedSeats: number;
}): { ok: true; quote: QuoteCalculation } | { ok: false; error: string } {
  if (input.targetPlan.pricingModel !== 'PerSeat') {
    return { ok: false, error: 'Selected plan cannot be self-purchased.' };
  }
  if (input.targetSeats < input.targetPlan.minSeats) {
    return {
      ok: false,
      error: `Minimum seats for ${input.targetPlan.code} is ${input.targetPlan.minSeats}.`,
    };
  }
  if (input.targetSeats < input.usedSeats) {
    return {
      ok: false,
      error: `Seats cannot be below the ${input.usedSeats} seats currently in use.`,
    };
  }

  const unitPrice =
    input.targetInterval === 'Year'
      ? input.targetPlan.seatPriceYearly
      : input.targetPlan.seatPriceMonthly;
  const fullTotal = unitPrice * input.targetSeats;

  const cur = input.current;
  const isActivePaid =
    cur !== null &&
    (cur.status === 'Active' || cur.status === 'PastDue') &&
    cur.currentPeriodStart !== null &&
    cur.currentPeriodEnd !== null;

  // Buy from Trialing, Free, Expired, or Canceled -> New full period starting now
  if (!isActivePaid || !cur) {
    const start = input.now;
    const end = computePeriodEnd(start, input.targetInterval);
    return {
      ok: true,
      quote: {
        kind: 'New',
        unitPrice,
        amount: fullTotal,
        periodStart: start,
        periodEnd: end,
        prorated: false,
      },
    };
  }

  const curStart = cur.currentPeriodStart!;
  const curEnd = cur.currentPeriodEnd!;
  const isSamePlan = cur.planCode === input.targetPlan.code;
  const isUpgrade = input.targetPlan.sortOrder > cur.planSortOrder;
  const isSeatAdd = isSamePlan && input.targetSeats > cur.seats && cur.interval === input.targetInterval;

  // Mid-period upgrade or seat addition while Active and period hasn't ended
  if (
    cur.status === 'Active' &&
    curEnd.getTime() > input.now.getTime() &&
    (isUpgrade || isSeatAdd)
  ) {
    const oldUnit =
      cur.interval === 'Year' ? cur.unitPriceYearly : cur.unitPriceMonthly;
    const oldTotal = oldUnit * cur.seats;
    const totalMs = Math.max(1, curEnd.getTime() - curStart.getTime());
    const remainingMs = Math.max(0, curEnd.getTime() - input.now.getTime());
    const remainingDays = remainingMs / 86_400_000;
    const periodDays = totalMs / 86_400_000;
    const delta = Math.max(0, fullTotal - oldTotal);
    const proratedAmount = roundUpToThousandVnd(
      (delta * remainingDays) / periodDays,
    );
    return {
      ok: true,
      quote: {
        kind: isUpgrade ? 'Upgrade' : 'SeatAdd',
        unitPrice,
        amount: proratedAmount,
        periodStart: input.now,
        periodEnd: curEnd,
        prorated: true,
      },
    };
  }

  // Renewal: starts at old period end (or now if already past end / PastDue past end)
  const renewStart =
    curEnd.getTime() > input.now.getTime() ? curEnd : input.now;
  const renewEnd = computePeriodEnd(renewStart, input.targetInterval);
  return {
    ok: true,
    quote: {
      kind: 'Renewal',
      unitPrice,
      amount: fullTotal,
      periodStart: renewStart,
      periodEnd: renewEnd,
      prorated: false,
    },
  };
}

export interface LifecycleTransitionResult {
  readonly changed: boolean;
  readonly nextStatus: SubscriptionStatus;
  readonly nextGraceEndsAt: Date | null;
  readonly eventType: string | null;
}

/** Pure subscription lifecycle transition evaluator taking `now` from Clock. */
export function evaluateLifecycleTransition(
  sub: {
    status: SubscriptionStatus;
    trialEndsAt: Date | null;
    currentPeriodEnd: Date | null;
    graceEndsAt: Date | null;
    cancelAtPeriodEnd: boolean;
  },
  now: Date,
): LifecycleTransitionResult {
  const nowMs = now.getTime();
  if (
    sub.status === 'Trialing' &&
    sub.trialEndsAt !== null &&
    nowMs >= sub.trialEndsAt.getTime()
  ) {
    return {
      changed: true,
      nextStatus: 'Expired',
      nextGraceEndsAt: null,
      eventType: 'TrialExpired',
    };
  }

  if (
    sub.status === 'Active' &&
    sub.currentPeriodEnd !== null &&
    nowMs >= sub.currentPeriodEnd.getTime()
  ) {
    if (sub.cancelAtPeriodEnd) {
      return {
        changed: true,
        nextStatus: 'Canceled',
        nextGraceEndsAt: null,
        eventType: 'SubscriptionCanceledAtPeriodEnd',
      };
    }
    return {
      changed: true,
      nextStatus: 'PastDue',
      nextGraceEndsAt: new Date(
        sub.currentPeriodEnd.getTime() + GRACE_DAYS * 86_400_000,
      ),
      eventType: 'SubscriptionEnteredPastDue',
    };
  }

  if (
    sub.status === 'PastDue' &&
    sub.graceEndsAt !== null &&
    nowMs >= sub.graceEndsAt.getTime()
  ) {
    return {
      changed: true,
      nextStatus: 'Expired',
      nextGraceEndsAt: sub.graceEndsAt,
      eventType: 'SubscriptionExpiredAfterGrace',
    };
  }

  return {
    changed: false,
    nextStatus: sub.status,
    nextGraceEndsAt: sub.graceEndsAt,
    eventType: null,
  };
}

const PAYMENT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generates `KT` + 8 non-ambiguous characters per F17. */
export function generatePaymentCode(): string {
  const bytes = randomBytes(8);
  let suffix = '';
  for (let i = 0; i < 8; i += 1) {
    suffix += PAYMENT_CODE_ALPHABET[bytes[i] % PAYMENT_CODE_ALPHABET.length];
  }
  return `KT${suffix}`;
}

export function extractPaymentCode(
  explicitCode: string | null | undefined,
  content: string,
): string | null {
  if (explicitCode && /^KT[A-Z0-9]{8}$/i.test(explicitCode.trim())) {
    return explicitCode.trim().toUpperCase();
  }
  const match = content.match(/\b(KT[A-Z0-9]{8})\b/i);
  return match ? match[1].toUpperCase() : null;
}

/** SePay only sees VietinBank transfers whose description starts with SEVQR. */
export function buildTransferContent(
  bankName: string,
  paymentCode: string,
): string {
  return /vietin|^icb$/i.test(bankName.trim())
    ? `SEVQR ${paymentCode}`
    : paymentCode;
}

export function buildVietQrUrl(params: {
  accountNumber: string;
  bankName: string;
  amount: number;
  code: string;
}): string {
  const q = new URLSearchParams({
    acc: params.accountNumber,
    bank: params.bankName,
    amount: String(Math.max(0, Math.round(params.amount))),
    des: params.code,
  });
  return `https://vietqr.app/img?${q.toString()}`;
}

export function getMonthPeriodStartUtc(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
}
