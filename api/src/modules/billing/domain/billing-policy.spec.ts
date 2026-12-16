import {
  addCalendarMonths,
  calculateBillingQuote,
  computeEffectiveEntitlements,
  evaluateLifecycleTransition,
  extractPaymentCode,
  generatePaymentCode,
  roundUpToThousandVnd,
  SEED_PLANS,
} from './billing.policy';

const freePlan = SEED_PLANS.find((p) => p.code === 'free')!;
const teamPlan = SEED_PLANS.find((p) => p.code === 'team-2026')!;
const businessPlan = SEED_PLANS.find((p) => p.code === 'business-2026')!;
const enterprisePlan = SEED_PLANS.find((p) => p.code === 'enterprise')!;

describe('billing.policy (F16 + F17)', () => {
  it('merges base limits, per-seat limits, overrides, and free fallback on Expired/Canceled', () => {
    const teamActive = computeEffectiveEntitlements({
      subscription: { status: 'Active', seats: 5, entitlementOverrides: null },
      plan: teamPlan,
      freePlan,
    });
    expect(teamActive.effectivePlanCode).toBe('team-2026');
    expect(teamActive.limits.Seats).toBe(5);
    expect(teamActive.limits.StorageMb).toBe(5 * 2048);
    expect(teamActive.limits.AiRequests).toBe(5 * 200);
    expect(teamActive.limits.Projects).toBe(20);
    expect(teamActive.features.has('Mcp')).toBe(true);
    expect(teamActive.features.has('PerformanceKpis')).toBe(false);

    // Expired falls back to free
    const expired = computeEffectiveEntitlements({
      subscription: { status: 'Expired', seats: 10, entitlementOverrides: null },
      plan: businessPlan,
      freePlan,
    });
    expect(expired.effectivePlanCode).toBe('free');
    expect(expired.limits.Seats).toBe(5);
    expect(expired.limits.Projects).toBe(3);
    expect(expired.features.size).toBe(0);

    // Enterprise unlimited (null)
    const ent = computeEffectiveEntitlements({
      subscription: { status: 'Active', seats: 50, entitlementOverrides: null },
      plan: enterprisePlan,
      freePlan,
    });
    expect(ent.limits.Projects).toBeNull();
    expect(ent.limits.Seats).toBeNull();
    expect(ent.features.has('PerformanceKpis')).toBe(true);
  });

  it('handles calendar month lengths accurately', () => {
    const jan31 = new Date('2026-01-31T10:00:00Z');
    expect(addCalendarMonths(jan31, 1).toISOString()).toBe('2026-02-28T10:00:00.000Z');
    const leapJan31 = new Date('2028-01-31T10:00:00Z');
    expect(addCalendarMonths(leapJan31, 1).toISOString()).toBe('2028-02-29T10:00:00.000Z');
  });

  it('computes new, upgrade proration rounded up to 1,000 VND, and seat minimums', () => {
    expect(roundUpToThousandVnd(123_001)).toBe(124_000);
    expect(roundUpToThousandVnd(123_000)).toBe(123_000);

    const now = new Date('2026-03-16T00:00:00Z');
    // Below minSeats rejected
    const tooFew = calculateBillingQuote({
      now,
      current: null,
      targetPlan: teamPlan,
      targetInterval: 'Month',
      targetSeats: 1,
      usedSeats: 1,
    });
    expect(tooFew.ok).toBe(false);

    // Mid-period upgrade Team(2 seats = 300k) -> Business(2 seats = 600k), half period left -> ~150k
    const upgrade = calculateBillingQuote({
      now: new Date('2026-03-16T00:00:00Z'),
      current: {
        status: 'Active',
        planCode: 'team-2026',
        planSortOrder: 20,
        interval: 'Month',
        seats: 2,
        unitPriceMonthly: 150_000,
        unitPriceYearly: 1_500_000,
        currentPeriodStart: new Date('2026-03-01T00:00:00Z'),
        currentPeriodEnd: new Date('2026-03-31T00:00:00Z'),
      },
      targetPlan: businessPlan,
      targetInterval: 'Month',
      targetSeats: 2,
      usedSeats: 2,
    });
    expect(upgrade.ok).toBe(true);
    if (upgrade.ok) {
      expect(upgrade.quote.kind).toBe('Upgrade');
      expect(upgrade.quote.prorated).toBe(true);
      expect(upgrade.quote.amount).toBe(150_000);
      expect(upgrade.quote.periodEnd.toISOString()).toBe('2026-03-31T00:00:00.000Z');
    }
  });

  it('evaluates lifecycle transitions: Trialing->Expired, Active->PastDue/Canceled, PastDue->Expired', () => {
    const t0 = new Date('2026-04-01T00:00:00Z');
    const t1 = new Date('2026-04-02T00:00:00Z');

    expect(
      evaluateLifecycleTransition(
        {
          status: 'Trialing',
          trialEndsAt: t0,
          currentPeriodEnd: null,
          graceEndsAt: null,
          cancelAtPeriodEnd: false,
        },
        t1,
      ).nextStatus,
    ).toBe('Expired');

    const pastDue = evaluateLifecycleTransition(
      {
        status: 'Active',
        trialEndsAt: null,
        currentPeriodEnd: t0,
        graceEndsAt: null,
        cancelAtPeriodEnd: false,
      },
      t1,
    );
    expect(pastDue.nextStatus).toBe('PastDue');
    expect(pastDue.nextGraceEndsAt?.toISOString()).toBe('2026-04-08T00:00:00.000Z');

    const canceled = evaluateLifecycleTransition(
      {
        status: 'Active',
        trialEndsAt: null,
        currentPeriodEnd: t0,
        graceEndsAt: null,
        cancelAtPeriodEnd: true,
      },
      t1,
    );
    expect(canceled.nextStatus).toBe('Canceled');

    const expiredAfterGrace = evaluateLifecycleTransition(
      {
        status: 'PastDue',
        trialEndsAt: null,
        currentPeriodEnd: t0,
        graceEndsAt: new Date('2026-04-08T00:00:00Z'),
        cancelAtPeriodEnd: false,
      },
      new Date('2026-04-09T00:00:00Z'),
    );
    expect(expiredAfterGrace.nextStatus).toBe('Expired');
  });

  it('generates and extracts KT payment codes cleanly', () => {
    const code = generatePaymentCode();
    expect(code).toMatch(/^KT[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    expect(extractPaymentCode(null, `Thanh toan ${code.toLowerCase()} Ktask`)).toBe(code);
    expect(extractPaymentCode(code, 'ignored')).toBe(code);
    expect(extractPaymentCode(null, 'No payment code here')).toBeNull();
  });
});
