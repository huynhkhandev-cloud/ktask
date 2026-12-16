import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { uuidv7 } from 'uuidv7';
import type {
  AssignPaymentInput,
  BillingProvider,
  BillingQuoteDto,
  CancelOrResumeSubscriptionInput,
  CreatePlatformPlanInput,
  IgnorePaymentInput,
  InvoiceDto,
  NextChangeInput,
  PaymentTransactionDto,
  PaymentTransactionStatus,
  PlanDto,
  PlatformUpdateSubscriptionInput,
  QuoteRequestInput,
  SubscriptionStatus,
  SubscriptionViewDto,
  UpdatePlatformPlanInput,
  UsageMeterDto,
} from '@ktask/contracts';
import {
  getWorkspaceId,
  getWorkspaceRole,
  runInWorkspace,
} from '../../../../core/context/request-context';
import {
  BadRequestError,
  ConflictError,
  FeatureNotInPlanError,
  ForbiddenError,
  NotFoundError,
  QuotaExceededError,
} from '../../../../core/errors/app-error';
import { CLOCK, type Clock } from '../../../../core/ports/clock';
import {
  DISTRIBUTED_LOCK,
  type DistributedLock,
} from '../../../../core/ports/distributed-lock';
import { UsageProviderRegistry } from '../../../../core/ports/usage-providers';
import { IdentityFacade } from '../../../identity';
import { NotificationsFacade } from '../../../notifications';
import {
  WORKSPACE_EVENTS,
  type WorkspaceCreatedEvent,
} from '../../../workspaces';
import {
  calculateBillingQuote,
  type ComputedEntitlements,
  computeEffectiveEntitlements,
  computePeriodEnd,
  evaluateLifecycleTransition,
  FEATURE_REQUIRED_FAMILY,
  FREE_PLAN_CODE,
  generatePaymentCode,
  getMonthPeriodStartUtc,
  GRACE_DAYS,
  normalizeLimitKey,
  PLATFORM_ADMIN_ONLY_MESSAGE,
  PROTECTED_PLAN_CODES,
  SEED_PLANS,
  STALE_VERSION_MESSAGE,
  STANDARD_INVOICE_EXPIRY_HOURS,
  TRIAL_DAYS,
  TRIAL_PLAN_CODE,
  TRIAL_SEATS,
} from '../../domain/billing.policy';
import {
  BILLING_REPOSITORY,
  type BillingRepository,
  type InvoiceEntity,
  type PaymentTransactionEntity,
  type PlanEntity,
  type SubscriptionEntity,
} from '../ports/billing.repository';
import {
  type IncomingPayment,
  PAYMENT_PROVIDER,
  type PaymentProvider,
} from '../ports/payment-provider.port';

const CACHE_TTL_MS = 60_000;

@Injectable()
export class BillingUseCase implements OnModuleInit {
  private readonly logger = new Logger(BillingUseCase.name);
  private readonly entitlementCache = new Map<
    string,
    { expiresAt: number; value: ComputedEntitlements }
  >();

  constructor(
    @Inject(BILLING_REPOSITORY) private readonly repo: BillingRepository,
    @Inject(PAYMENT_PROVIDER) private readonly payments: PaymentProvider,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DISTRIBUTED_LOCK) private readonly lock: DistributedLock,
    private readonly usage: UsageProviderRegistry,
    private readonly identity: IdentityFacade,
    private readonly notifications: NotificationsFacade,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.ensureSeedPlans();
  }

  /** Idempotent seeding — also runs lazily if DB was cleared between tests. */
  async ensureSeedPlans(): Promise<void> {
    const existing = await this.repo.listPlans();
    const existingCodes = new Set(existing.map((p) => p.code));
    for (const seed of SEED_PLANS) {
      if (!existingCodes.has(seed.code)) {
        await this.repo.seedPlanIfAbsent({
          id: uuidv7(),
          ...seed,
        });
      }
    }
  }

  invalidateCache(workspaceId?: string): void {
    if (workspaceId) {
      this.entitlementCache.delete(workspaceId);
    } else {
      this.entitlementCache.clear();
    }
  }

  // ---- Subscription Initialization on Workspace Creation (F16 + F19) ----

  @OnEvent(WORKSPACE_EVENTS.workspaceCreated)
  async onWorkspaceCreated(event: WorkspaceCreatedEvent): Promise<void> {
    await this.ensureSeedPlans();
    const existing = await this.repo.findSubscriptionByWorkspace(
      event.workspaceId,
    );
    if (existing) return;

    if (!event.grantTrial) {
      const freePlan = await this.repo.findPlanByCode(FREE_PLAN_CODE);
      if (!freePlan) return;
      const freeSeats = freePlan.entitlements.limits.Seats ?? 5;
      await this.repo.createSubscription({
        id: uuidv7(),
        workspaceId: event.workspaceId,
        planId: freePlan.id,
        status: 'Active',
        interval: 'None',
        seats: freeSeats,
        trialEndsAt: null,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        provider: 'None',
      });
      await this.repo.recordEvent({
        id: uuidv7(),
        workspaceId: event.workspaceId,
        type: 'FreePlanStarted',
        actorId: event.ownerUserId,
        before: null,
        after: {
          planCode: freePlan.code,
          status: 'Active',
          seats: freeSeats,
        },
      });
      this.invalidateCache(event.workspaceId);
      return;
    }

    const trialPlan = await this.repo.findPlanByCode(TRIAL_PLAN_CODE);
    if (!trialPlan) return;

    const now = this.clock.now();
    const trialEndsAt = new Date(now.getTime() + TRIAL_DAYS * 86_400_000);
    await this.repo.createSubscription({
      id: uuidv7(),
      workspaceId: event.workspaceId,
      planId: trialPlan.id,
      status: 'Trialing',
      interval: 'None',
      seats: TRIAL_SEATS,
      trialEndsAt,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      provider: 'None',
    });
    await this.repo.recordEvent({
      id: uuidv7(),
      workspaceId: event.workspaceId,
      type: 'TrialStarted',
      actorId: event.ownerUserId,
      before: null,
      after: {
        planCode: trialPlan.code,
        status: 'Trialing',
        seats: TRIAL_SEATS,
        trialEndsAt: trialEndsAt.toISOString(),
      },
    });
    this.invalidateCache(event.workspaceId);
  }

  // ---- Entitlements Implementation (cached 60s) ----

  async getEffectiveEntitlements(
    workspaceId: string,
  ): Promise<ComputedEntitlements> {
    const nowMs = this.clock.now().getTime();
    const cached = this.entitlementCache.get(workspaceId);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }

    await this.ensureSeedPlans();
    const freePlan = await this.repo.findPlanByCode(FREE_PLAN_CODE);
    if (!freePlan) {
      throw new Error('Free plan seed missing.');
    }

    const sub = await this.repo.findSubscriptionByWorkspace(workspaceId);
    const plan = sub ? await this.repo.findPlanById(sub.planId) : null;
    const computed = computeEffectiveEntitlements({
      subscription: sub
        ? {
            status: sub.status,
            seats: sub.seats,
            entitlementOverrides: sub.entitlementOverrides,
          }
        : null,
      plan,
      freePlan,
    });

    this.entitlementCache.set(workspaceId, {
      expiresAt: nowMs + CACHE_TTL_MS,
      value: computed,
    });
    return computed;
  }

  async ensureFeature(feature: string): Promise<void> {
    const wsId = getWorkspaceId();
    if (!wsId) return;
    const ent = await this.getEffectiveEntitlements(wsId);
    if (!ent.features.has(feature)) {
      throw new FeatureNotInPlanError(
        feature,
        FEATURE_REQUIRED_FAMILY[feature] ?? 'Team',
      );
    }
  }

  async hasFeature(feature: string): Promise<boolean> {
    const wsId = getWorkspaceId();
    if (!wsId) return false;
    const ent = await this.getEffectiveEntitlements(wsId);
    return ent.features.has(feature);
  }

  async getLimit(limit: string): Promise<number | null> {
    const wsId = getWorkspaceId();
    if (!wsId) return null;
    const ent = await this.getEffectiveEntitlements(wsId);
    const key = normalizeLimitKey(limit);
    return Object.prototype.hasOwnProperty.call(ent.limits, key)
      ? ent.limits[key]
      : null;
  }

  async ensureCanAdd(limit: string, count: number): Promise<void> {
    const wsId = getWorkspaceId();
    if (!wsId) return;
    const key = normalizeLimitKey(limit);
    const max = await this.getLimit(key);
    if (max === null) return;

    const used = await this.measureLiveUsage(wsId, key);
    if (used + count > max) {
      throw new QuotaExceededError(key, used, max);
    }
  }

  async consumeMeter(meter: string, amount = 1): Promise<void> {
    const wsId = getWorkspaceId();
    if (!wsId) return;
    const key = normalizeLimitKey(meter);
    const max = await this.getLimit(key);
    const periodStart = getMonthPeriodStartUtc(this.clock.now());
    const result = await this.repo.consumeMeterAtomic(
      wsId,
      key,
      periodStart,
      amount,
      max,
      uuidv7(),
    );
    if (!result.ok) {
      throw new QuotaExceededError(key, result.used, max ?? 0);
    }
  }

  private async measureLiveUsage(
    workspaceId: string,
    limitKey: string,
  ): Promise<number> {
    const now = this.clock.now();
    if (limitKey === 'Seats') {
      const { seats } = await this.usage.getLiveSeatUsage(workspaceId, now);
      return seats;
    }
    if (limitKey === 'Stakeholders') {
      const { stakeholders } = await this.usage.getLiveSeatUsage(
        workspaceId,
        now,
      );
      return stakeholders;
    }
    if (limitKey === 'Projects') {
      return runInWorkspace(workspaceId, () =>
        this.usage.getProjectCountInCurrentWorkspace(),
      );
    }
    if (limitKey === 'StorageMb') {
      const bytes = await runInWorkspace(workspaceId, () =>
        this.usage.getStorageBytesInCurrentWorkspace(),
      );
      return Math.ceil(bytes / (1024 * 1024));
    }
    if (limitKey === 'AiRequests') {
      return this.repo.getMeterValue(
        workspaceId,
        'AiRequests',
        getMonthPeriodStartUtc(now),
      );
    }
    return 0;
  }

  // ---- Workspace Billing Endpoints (Owner / Admin) ----

  async getWorkspaceSubscription(): Promise<SubscriptionViewDto> {
    this.requireAdminOrOwner();
    const workspaceId = getWorkspaceId()!;
    const ent = await this.getEffectiveEntitlements(workspaceId);
    const sub = await this.repo.findSubscriptionByWorkspace(workspaceId);
    const plan =
      (sub ? await this.repo.findPlanById(sub.planId) : null) ??
      (await this.repo.findPlanByCode(FREE_PLAN_CODE))!;
    const ws = await this.usage.getWorkspaceById(workspaceId);
    return this.buildSubscriptionView(workspaceId, sub, plan, ent, ws?.name);
  }

  async listPublicPlans(): Promise<PlanDto[]> {
    this.requireAdminOrOwner();
    await this.ensureSeedPlans();
    const plans = await this.repo.listPlans({ publicOnly: true });
    return Promise.all(plans.map((p) => this.toPlanDto(p)));
  }

  async quoteChange(input: QuoteRequestInput): Promise<BillingQuoteDto> {
    this.requireOwner();
    const workspaceId = getWorkspaceId()!;
    const computed = await this.computeServerQuote(workspaceId, input);
    return {
      kind: computed.quote.kind,
      planCode: computed.targetPlan.code,
      planName: computed.targetPlan.name,
      interval: input.interval,
      seats: input.seats,
      unitPrice: computed.quote.unitPrice,
      amount: computed.quote.amount,
      currency: 'VND',
      periodStart: computed.quote.periodStart.toISOString(),
      periodEnd: computed.quote.periodEnd.toISOString(),
      prorated: computed.quote.prorated,
    };
  }

  async createInvoice(
    actorId: string,
    input: QuoteRequestInput,
  ): Promise<InvoiceDto> {
    this.requireOwner();
    const workspaceId = getWorkspaceId()!;
    const { targetPlan, quote } = await this.computeServerQuote(
      workspaceId,
      input,
    );
    if (quote.amount <= 0) {
      throw new BadRequestError(
        'No immediate payment is due for this change. Use next-change to schedule a downgrade or reduction.',
      );
    }

    // At most one Open invoice per workspace: void any prior Open invoice
    await this.repo.voidOpenInvoices(workspaceId);

    const now = this.clock.now();
    const expiresAt = new Date(
      now.getTime() + STANDARD_INVOICE_EXPIRY_HOURS * 3_600_000,
    );
    const invNumber = `INV-${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}-${uuidv7().slice(-6).toUpperCase()}`;

    const invoice = await this.repo.createInvoice({
      id: uuidv7(),
      workspaceId,
      number: invNumber,
      paymentCode: generatePaymentCode(),
      kind: quote.kind,
      planId: targetPlan.id,
      planSnapshot: {
        code: targetPlan.code,
        name: targetPlan.name,
        unitPrice: quote.unitPrice,
      },
      interval: input.interval,
      seats: input.seats,
      periodStart: quote.periodStart,
      periodEnd: quote.periodEnd,
      amount: quote.amount,
      expiresAt,
      createdBy: actorId,
    });

    await this.repo.recordEvent({
      id: uuidv7(),
      workspaceId,
      type: 'InvoiceCreated',
      actorId,
      before: null,
      after: {
        invoiceNumber: invoice.number,
        planCode: targetPlan.code,
        seats: input.seats,
        interval: input.interval,
        amount: quote.amount,
      },
      invoiceId: invoice.id,
    });

    return this.toInvoiceDto(invoice);
  }

  async listInvoices(): Promise<InvoiceDto[]> {
    this.requireAdminOrOwner();
    const workspaceId = getWorkspaceId()!;
    const list = await this.repo.listInvoices(workspaceId);
    return list.map((inv) => this.toInvoiceDto(inv));
  }

  async getInvoice(id: string): Promise<InvoiceDto> {
    this.requireAdminOrOwner();
    const workspaceId = getWorkspaceId()!;
    const inv = await this.repo.findInvoiceById(id);
    if (!inv || inv.workspaceId !== workspaceId) {
      throw new NotFoundError('Invoice not found.');
    }
    return this.toInvoiceDto(inv);
  }

  async voidInvoice(actorId: string, invoiceId: string): Promise<InvoiceDto> {
    this.requireOwner();
    const workspaceId = getWorkspaceId()!;
    const voided = await this.repo.voidInvoice(workspaceId, invoiceId);
    if (!voided) {
      throw new NotFoundError('Open invoice not found.');
    }
    await this.repo.recordEvent({
      id: uuidv7(),
      workspaceId,
      type: 'InvoiceVoided',
      actorId,
      before: { status: 'Open' },
      after: { status: 'Void' },
      invoiceId: voided.id,
    });
    return this.toInvoiceDto(voided);
  }

  async cancelSubscription(
    actorId: string,
    input: CancelOrResumeSubscriptionInput,
  ): Promise<SubscriptionViewDto> {
    this.requireOwner();
    const workspaceId = getWorkspaceId()!;
    const existing = await this.repo.findSubscriptionByWorkspace(workspaceId);
    if (!existing) throw new NotFoundError('Subscription not found.');
    const updated = await this.repo.updateSubscriptionOptimistic(
      workspaceId,
      input.version,
      { cancelAtPeriodEnd: true },
    );
    if (!updated) throw new ConflictError(STALE_VERSION_MESSAGE);

    await this.repo.recordEvent({
      id: uuidv7(),
      workspaceId,
      type: 'CancelScheduled',
      actorId,
      before: { cancelAtPeriodEnd: existing.cancelAtPeriodEnd },
      after: { cancelAtPeriodEnd: true },
    });
    this.invalidateCache(workspaceId);
    return this.getWorkspaceSubscription();
  }

  async resumeSubscription(
    actorId: string,
    input: CancelOrResumeSubscriptionInput,
  ): Promise<SubscriptionViewDto> {
    this.requireOwner();
    const workspaceId = getWorkspaceId()!;
    const existing = await this.repo.findSubscriptionByWorkspace(workspaceId);
    if (!existing) throw new NotFoundError('Subscription not found.');
    const updated = await this.repo.updateSubscriptionOptimistic(
      workspaceId,
      input.version,
      { cancelAtPeriodEnd: false },
    );
    if (!updated) throw new ConflictError(STALE_VERSION_MESSAGE);

    await this.repo.recordEvent({
      id: uuidv7(),
      workspaceId,
      type: 'CancelUndone',
      actorId,
      before: { cancelAtPeriodEnd: existing.cancelAtPeriodEnd },
      after: { cancelAtPeriodEnd: false },
    });
    this.invalidateCache(workspaceId);
    return this.getWorkspaceSubscription();
  }

  async setNextChange(
    actorId: string,
    input: NextChangeInput,
  ): Promise<SubscriptionViewDto> {
    this.requireOwner();
    const workspaceId = getWorkspaceId()!;
    await this.ensureSeedPlans();
    const targetPlan = await this.repo.findPlanByCode(input.planCode);
    if (!targetPlan || targetPlan.isArchived) {
      throw new NotFoundError('Target plan not found.');
    }
    const { seats: usedSeats } = await this.usage.getLiveSeatUsage(
      workspaceId,
      this.clock.now(),
    );
    if (input.seats < targetPlan.minSeats) {
      throw new BadRequestError(
        `Minimum seats for ${targetPlan.code} is ${targetPlan.minSeats}.`,
      );
    }
    if (input.seats < usedSeats) {
      throw new BadRequestError(
        `Seats cannot be below the ${usedSeats} seats currently in use.`,
      );
    }
    const existing = await this.repo.findSubscriptionByWorkspace(workspaceId);
    if (!existing) throw new NotFoundError('Subscription not found.');

    const updated = await this.repo.updateSubscriptionOptimistic(
      workspaceId,
      input.version,
      {
        pendingChange: {
          planId: targetPlan.id,
          seats: input.seats,
          interval: input.interval,
        },
      },
    );
    if (!updated) throw new ConflictError(STALE_VERSION_MESSAGE);

    await this.repo.recordEvent({
      id: uuidv7(),
      workspaceId,
      type: 'NextChangeScheduled',
      actorId,
      before: existing.pendingChange
        ? { ...existing.pendingChange }
        : null,
      after: {
        planCode: targetPlan.code,
        seats: input.seats,
        interval: input.interval,
      },
    });
    this.invalidateCache(workspaceId);
    return this.getWorkspaceSubscription();
  }

  // ---- Platform Administration (F16 + F17) ----

  async assertPlatformAdmin(userId: string): Promise<void> {
    const user = await this.identity.findUserById(userId);
    if (!user || !this.identity.isPlatformAdmin(user)) {
      throw new ForbiddenError(PLATFORM_ADMIN_ONLY_MESSAGE);
    }
  }

  async platformListSubscriptions(
    actorId: string,
    filter: {
      status?: SubscriptionStatus;
      plan?: string;
      provider?: BillingProvider;
    },
  ): Promise<SubscriptionViewDto[]> {
    await this.assertPlatformAdmin(actorId);
    await this.ensureSeedPlans();

    let planId: string | undefined;
    if (filter.plan) {
      const p = await this.repo.findPlanByCode(filter.plan);
      if (!p) return [];
      planId = p.id;
    }

    const [subs, allPlans, allWorkspaces] = await Promise.all([
      this.repo.listSubscriptions({
        status: filter.status,
        planId,
        provider: filter.provider,
      }),
      this.repo.listPlans(),
      this.usage.listAllActiveWorkspaces(),
    ]);
    const planById = new Map(allPlans.map((p) => [p.id, p]));
    const freePlan = allPlans.find((p) => p.code === FREE_PLAN_CODE)!;
    const wsNameById = new Map(allWorkspaces.map((w) => [w.id, w.name]));

    const out: SubscriptionViewDto[] = [];
    for (const sub of subs) {
      const plan = planById.get(sub.planId) ?? freePlan;
      const ent = computeEffectiveEntitlements({
        subscription: {
          status: sub.status,
          seats: sub.seats,
          entitlementOverrides: sub.entitlementOverrides,
        },
        plan,
        freePlan,
      });
      out.push(
        await this.buildSubscriptionView(
          sub.workspaceId,
          sub,
          plan,
          ent,
          wsNameById.get(sub.workspaceId),
        ),
      );
    }
    return out;
  }

  async platformUpdateSubscription(
    actorId: string,
    workspaceId: string,
    input: PlatformUpdateSubscriptionInput,
  ): Promise<SubscriptionViewDto> {
    await this.assertPlatformAdmin(actorId);
    await this.ensureSeedPlans();

    const targetPlan = await this.repo.findPlanByCode(input.planCode);
    if (!targetPlan) throw new NotFoundError('Plan not found.');

    const existing = await this.repo.findSubscriptionByWorkspace(workspaceId);
    if (!existing) throw new NotFoundError('Subscription not found.');

    const now = this.clock.now();
    const updated = await this.repo.updateSubscriptionOptimistic(
      workspaceId,
      input.version,
      {
        planId: targetPlan.id,
        status: input.status,
        interval: input.interval,
        seats: input.seats,
        currentPeriodStart:
          input.status === 'Active'
            ? (existing.currentPeriodStart ?? now)
            : existing.currentPeriodStart,
        currentPeriodEnd:
          input.currentPeriodEnd !== undefined
            ? input.currentPeriodEnd
              ? new Date(input.currentPeriodEnd)
              : null
            : existing.currentPeriodEnd,
        trialEndsAt:
          input.trialEndsAt !== undefined
            ? input.trialEndsAt
              ? new Date(input.trialEndsAt)
              : null
            : existing.trialEndsAt,
        entitlementOverrides:
          input.entitlementOverrides !== undefined
            ? input.entitlementOverrides
            : existing.entitlementOverrides,
        provider: 'Manual',
        notes: input.notes,
      },
    );
    if (!updated) throw new ConflictError(STALE_VERSION_MESSAGE);

    await this.repo.recordEvent({
      id: uuidv7(),
      workspaceId,
      type: 'PlatformManualUpdate',
      actorId,
      before: {
        planId: existing.planId,
        status: existing.status,
        seats: existing.seats,
      },
      after: {
        planCode: targetPlan.code,
        status: updated.status,
        seats: updated.seats,
        notes: input.notes,
      },
    });
    this.invalidateCache(workspaceId);

    const ent = await this.getEffectiveEntitlements(workspaceId);
    const ws = await this.usage.getWorkspaceById(workspaceId);
    return this.buildSubscriptionView(workspaceId, updated, targetPlan, ent, ws?.name);
  }

  async platformListPlans(actorId: string): Promise<PlanDto[]> {
    await this.assertPlatformAdmin(actorId);
    await this.ensureSeedPlans();
    const plans = await this.repo.listPlans();
    return Promise.all(plans.map((p) => this.toPlanDto(p)));
  }

  async platformCreatePlan(
    actorId: string,
    input: CreatePlatformPlanInput,
  ): Promise<PlanDto> {
    await this.assertPlatformAdmin(actorId);
    await this.ensureSeedPlans();
    const exists = await this.repo.findPlanByCode(input.code);
    if (exists) throw new ConflictError(`Plan '${input.code}' already exists.`);
    const created = await this.repo.createPlan({
      id: uuidv7(),
      ...input,
    });
    this.invalidateCache();
    return this.toPlanDto(created);
  }

  async platformUpdatePlan(
    actorId: string,
    code: string,
    input: UpdatePlatformPlanInput,
  ): Promise<PlanDto> {
    await this.assertPlatformAdmin(actorId);
    await this.ensureSeedPlans();
    const existing = await this.repo.findPlanByCode(code);
    if (!existing) throw new NotFoundError('Plan not found.');

    const subscribers = await this.repo.countSubscribersForPlan(existing.id);
    if (subscribers > 0) {
      const pricingChanged =
        (input.pricingModel !== undefined &&
          input.pricingModel !== existing.pricingModel) ||
        (input.seatPriceMonthly !== undefined &&
          input.seatPriceMonthly !== existing.seatPriceMonthly) ||
        (input.seatPriceYearly !== undefined &&
          input.seatPriceYearly !== existing.seatPriceYearly) ||
        (input.minSeats !== undefined && input.minSeats !== existing.minSeats);
      if (pricingChanged) {
        throw new ConflictError(
          'Pricing fields are locked while workspaces subscribe to this plan.',
        );
      }
    }

    const updated = await this.repo.updatePlanOptimistic(code, input.version, {
      name: input.name,
      family: input.family,
      pricingModel: input.pricingModel,
      seatPriceMonthly: input.seatPriceMonthly,
      seatPriceYearly: input.seatPriceYearly,
      minSeats: input.minSeats,
      isPublic: input.isPublic,
      isArchived: input.isArchived,
      sortOrder: input.sortOrder,
      entitlements: input.entitlements,
    });
    if (!updated) throw new ConflictError(STALE_VERSION_MESSAGE);
    this.invalidateCache();
    return this.toPlanDto(updated);
  }

  async platformDeletePlan(actorId: string, code: string): Promise<void> {
    await this.assertPlatformAdmin(actorId);
    await this.ensureSeedPlans();
    const norm = code.trim().toLowerCase();
    if (PROTECTED_PLAN_CODES.has(norm)) {
      throw new ConflictError(`Protected plan '${norm}' cannot be deleted.`);
    }
    const existing = await this.repo.findPlanByCode(norm);
    if (!existing) throw new NotFoundError('Plan not found.');
    const subscribers = await this.repo.countSubscribersForPlan(existing.id);
    const isBuiltIn = SEED_PLANS.some((s) => s.code === norm);
    await this.repo.deleteOrArchivePlan(norm, isBuiltIn || subscribers > 0);
    this.invalidateCache();
  }

  // ---- F17 SePay Webhook, Payment Application & Reconciliation ----

  async handleSePayWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<{ success: true }> {
    const incoming = this.payments.verifyWebhook(
      rawBody,
      headers,
      this.clock.now(),
    );
    await this.applyIncomingPayment(incoming);
    return { success: true };
  }

  async applyIncomingPayment(
    incoming: IncomingPayment,
  ): Promise<PaymentTransactionStatus> {
    const { inserted, tx } = await this.repo.insertPaymentOrFindExisting({
      id: uuidv7(),
      ...incoming,
    });
    if (!inserted && tx.status !== 'Received') {
      return tx.status;
    }

    const configuredAccount = this.payments.getConfiguredAccountNumber();
    if (
      tx.direction.toLowerCase() !== 'in' ||
      (configuredAccount &&
        tx.accountNumber.trim() !== configuredAccount.trim())
    ) {
      await this.repo.updatePaymentStatus(tx.id, { status: 'Ignored' });
      return 'Ignored';
    }

    if (!tx.paymentCode) {
      await this.repo.updatePaymentStatus(tx.id, { status: 'Unmatched' });
      this.logger.warn(`Unmatched payment transaction ${tx.id}: missing KT code.`);
      return 'Unmatched';
    }

    const invoice = await this.repo.findInvoiceByPaymentCode(tx.paymentCode);
    if (!invoice) {
      await this.repo.updatePaymentStatus(tx.id, { status: 'Unmatched' });
      this.logger.warn(
        `Unmatched payment transaction ${tx.id}: unknown code ${tx.paymentCode}.`,
      );
      return 'Unmatched';
    }

    const outcome = await this.repo.applyPaymentToInvoiceTransaction({
      paymentId: tx.id,
      invoiceId: invoice.id,
      amount: tx.amount,
      now: this.clock.now(),
      actorId: null,
      eventId: uuidv7(),
    });

    this.invalidateCache(outcome.workspaceId);
    if (outcome.invoicePaidNow) {
      await this.notifyOwnerBillingEvent(
        outcome.workspaceId,
        `Payment received for invoice ${outcome.invoice.number}`,
        `Your subscription is now active (${outcome.invoice.planSnapshot.name}, ${outcome.invoice.seats} seats).`,
      );
    }
    return outcome.txStatus;
  }

  async platformListPayments(
    actorId: string,
    filter: {
      status?: PaymentTransactionStatus;
      from?: string;
      to?: string;
    },
  ): Promise<PaymentTransactionDto[]> {
    await this.assertPlatformAdmin(actorId);
    const list = await this.repo.listPayments({
      status: filter.status,
      from: filter.from ? new Date(filter.from) : undefined,
      to: filter.to ? new Date(filter.to) : undefined,
    });
    return list.map((t) => this.toPaymentDto(t));
  }

  async platformAssignPayment(
    actorId: string,
    paymentId: string,
    input: AssignPaymentInput,
  ): Promise<PaymentTransactionDto> {
    await this.assertPlatformAdmin(actorId);
    const tx = await this.repo.findPaymentById(paymentId);
    if (!tx) throw new NotFoundError('Payment transaction not found.');
    if (tx.status !== 'Unmatched' && tx.status !== 'Late' && tx.status !== 'Received') {
      throw new ConflictError(
        `Payment transaction in status '${tx.status}' cannot be reassigned.`,
      );
    }
    const invoice = await this.repo.findInvoiceById(input.invoiceId);
    if (!invoice) throw new NotFoundError('Invoice not found.');

    const outcome = await this.repo.applyPaymentToInvoiceTransaction({
      paymentId: tx.id,
      invoiceId: invoice.id,
      amount: tx.amount,
      now: this.clock.now(),
      actorId,
      adminNote: input.reason,
      eventId: uuidv7(),
    });
    this.invalidateCache(outcome.workspaceId);
    const reloaded = await this.repo.findPaymentById(tx.id);
    return this.toPaymentDto(reloaded ?? tx);
  }

  async platformIgnorePayment(
    actorId: string,
    paymentId: string,
    input: IgnorePaymentInput,
  ): Promise<PaymentTransactionDto> {
    await this.assertPlatformAdmin(actorId);
    const tx = await this.repo.findPaymentById(paymentId);
    if (!tx) throw new NotFoundError('Payment transaction not found.');
    const updated = await this.repo.updatePaymentStatus(paymentId, {
      status: 'Ignored',
      adminNote: input.reason,
    });
    return this.toPaymentDto(updated ?? tx);
  }

  // ---- Scheduled Jobs (Hourly Lifecycle & Expiry, 15-min SePay Reconcile) ----

  @Cron(CronExpression.EVERY_HOUR)
  async runHourlyLifecycleAndExpiry(): Promise<{
    expiredInvoices: number;
    transitionedSubscriptions: number;
  }> {
    const locked = await this.lock.withLock(
      'job:billing-lifecycle',
      15 * 60_000,
      () => this.executeHourlyLifecycleAndExpiry(),
    );
    return locked.acquired
      ? locked.value
      : { expiredInvoices: 0, transitionedSubscriptions: 0 };
  }

  private async executeHourlyLifecycleAndExpiry(): Promise<{
    expiredInvoices: number;
    transitionedSubscriptions: number;
  }> {
    await this.ensureSeedPlans();
    const now = this.clock.now();
    const expiredInvoices = await this.repo.expireOverdueInvoices(now);
    const subs = await this.repo.listSubscriptions();
    let transitionedSubscriptions = 0;

    for (const sub of subs) {
      const transition = evaluateLifecycleTransition(sub, now);
      if (transition.changed) {
        const updated = await this.repo.updateSubscriptionOptimistic(
          sub.workspaceId,
          sub.version,
          {
            status: transition.nextStatus,
            graceEndsAt: transition.nextGraceEndsAt,
          },
        );
        if (updated) {
          transitionedSubscriptions += 1;
          this.invalidateCache(sub.workspaceId);
          await this.repo.recordEvent({
            id: uuidv7(),
            workspaceId: sub.workspaceId,
            type: transition.eventType ?? 'LifecycleTransition',
            actorId: null,
            before: { status: sub.status },
            after: { status: transition.nextStatus },
          });
          await this.notifyOwnerBillingEvent(
            sub.workspaceId,
            `Subscription status changed to ${transition.nextStatus}`,
            `Your workspace subscription transitioned from ${sub.status} to ${transition.nextStatus}.`,
          );
        }
        continue;
      }

      // Create renewal invoice 7 days before Active period end if none open and not canceling
      if (
        sub.status === 'Active' &&
        !sub.cancelAtPeriodEnd &&
        sub.currentPeriodEnd &&
        (sub.interval === 'Month' || sub.interval === 'Year')
      ) {
        const msUntilEnd = sub.currentPeriodEnd.getTime() - now.getTime();
        if (msUntilEnd > 0 && msUntilEnd <= 7 * 86_400_000) {
          const openInv = await this.repo.findOpenInvoice(sub.workspaceId);
          if (!openInv) {
            const targetPlanId = sub.pendingChange?.planId ?? sub.planId;
            const targetSeats = sub.pendingChange?.seats ?? sub.seats;
            const targetInterval =
              sub.pendingChange?.interval === 'Year' ||
              sub.pendingChange?.interval === 'Month'
                ? sub.pendingChange.interval
                : sub.interval;
            const plan = await this.repo.findPlanById(targetPlanId);
            if (plan && plan.pricingModel === 'PerSeat') {
              const unitPrice =
                targetInterval === 'Year'
                  ? plan.seatPriceYearly
                  : plan.seatPriceMonthly;
              const start = sub.currentPeriodEnd;
              const end = computePeriodEnd(start, targetInterval);
              const graceEnd = new Date(
                sub.currentPeriodEnd.getTime() + GRACE_DAYS * 86_400_000,
              );
              await this.repo.createInvoice({
                id: uuidv7(),
                workspaceId: sub.workspaceId,
                number: `INV-${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}-${uuidv7().slice(-6).toUpperCase()}`,
                paymentCode: generatePaymentCode(),
                kind: 'Renewal',
                planId: plan.id,
                planSnapshot: {
                  code: plan.code,
                  name: plan.name,
                  unitPrice,
                },
                interval: targetInterval,
                seats: targetSeats,
                periodStart: start,
                periodEnd: end,
                amount: unitPrice * targetSeats,
                expiresAt: graceEnd,
                createdBy: null,
              });
            }
          }
        }
      }
    }

    return { expiredInvoices, transitionedSubscriptions };
  }

  @Cron('*/15 * * * *')
  async runSePayReconciliation(): Promise<number> {
    if (!this.payments.isEnabled()) return 0;
    const locked = await this.lock.withLock(
      'job:sepay-reconcile',
      10 * 60_000,
      () => this.executeSePayReconciliation(),
    );
    return locked.acquired ? locked.value : 0;
  }

  private async executeSePayReconciliation(): Promise<number> {
    const now = this.clock.now();
    const from = new Date(now.getTime() - 24 * 3_600_000);
    let processed = 0;

    // 1. Retry any previously crashed Received transactions
    const pending = await this.repo.listPendingReceivedPayments();
    for (const tx of pending) {
      await this.applyIncomingPayment({
        provider: tx.provider,
        providerTransactionId: tx.providerTransactionId,
        source: tx.source,
        bankName: tx.bankName,
        accountNumber: tx.accountNumber,
        direction: tx.direction,
        amount: tx.amount,
        content: tx.content,
        paymentCode: tx.paymentCode,
        referenceCode: tx.referenceCode,
        transactionAt: tx.transactionAt,
        rawPayload: tx.rawPayload,
      });
      processed += 1;
    }

    // 2. Fetch recent transactions from SePay API
    const external = await this.payments.listTransactions(from, now);
    for (const item of external) {
      await this.applyIncomingPayment(item);
      processed += 1;
    }
    return processed;
  }

  // ---- Helpers ----

  private async computeServerQuote(
    workspaceId: string,
    input: QuoteRequestInput,
  ) {
    await this.ensureSeedPlans();
    const targetPlan = await this.repo.findPlanByCode(input.planCode);
    if (!targetPlan || targetPlan.isArchived) {
      throw new NotFoundError('Plan not found.');
    }
    const [sub, seatUsage] = await Promise.all([
      this.repo.findSubscriptionByWorkspace(workspaceId),
      this.usage.getLiveSeatUsage(workspaceId, this.clock.now()),
    ]);
    const currentPlan = sub ? await this.repo.findPlanById(sub.planId) : null;

    const res = calculateBillingQuote({
      now: this.clock.now(),
      current:
        sub && currentPlan
          ? {
              status: sub.status,
              planCode: currentPlan.code,
              planSortOrder: currentPlan.sortOrder,
              interval: sub.interval,
              seats: sub.seats,
              unitPriceMonthly: currentPlan.seatPriceMonthly,
              unitPriceYearly: currentPlan.seatPriceYearly,
              currentPeriodStart: sub.currentPeriodStart,
              currentPeriodEnd: sub.currentPeriodEnd,
            }
          : null,
      targetPlan,
      targetInterval: input.interval,
      targetSeats: input.seats,
      usedSeats: seatUsage.seats,
    });
    if (!res.ok) throw new BadRequestError(res.error);
    return { targetPlan, quote: res.quote };
  }

  private async notifyOwnerBillingEvent(
    workspaceId: string,
    title: string,
    message: string,
  ): Promise<void> {
    try {
      const ownerId = await this.usage.getWorkspaceOwnerId(workspaceId);
      if (!ownerId) return;
      await this.notifications.dispatch({
        workspaceId,
        recipientUserIds: [ownerId],
        eventType: 'PerformanceAlert',
        title,
        message,
        resourceType: 'Billing',
        resourceId: workspaceId,
        linkPath: '/billing',
      });
    } catch (err) {
      this.logger.warn(
        `Billing owner notification skipped: ${err instanceof Error ? err.message : 'error'}`,
      );
    }
  }

  private requireOwner(): void {
    if (getWorkspaceRole() !== 'WorkspaceOwner') {
      throw new ForbiddenError('Only the workspace owner can manage billing.');
    }
  }

  private requireAdminOrOwner(): void {
    const role = getWorkspaceRole();
    if (role !== 'WorkspaceOwner' && role !== 'WorkspaceAdmin') {
      throw new ForbiddenError('Workspace admin or owner access required.');
    }
  }

  private async buildSubscriptionView(
    workspaceId: string,
    sub: SubscriptionEntity | null,
    plan: PlanEntity,
    ent: ComputedEntitlements,
    workspaceName?: string,
  ): Promise<SubscriptionViewDto> {
    const limitKeys = [
      'Seats',
      'Stakeholders',
      'Projects',
      'StorageMb',
      'AiRequests',
    ];
    const usage: UsageMeterDto[] = [];
    for (const key of limitKeys) {
      const used = await this.measureLiveUsage(workspaceId, key);
      const max = Object.prototype.hasOwnProperty.call(ent.limits, key)
        ? ent.limits[key]
        : null;
      usage.push({ limit: key, used, max });
    }

    let pendingChangeDto: SubscriptionViewDto['pendingChange'] = null;
    if (sub?.pendingChange) {
      const pPlan = await this.repo.findPlanById(sub.pendingChange.planId);
      pendingChangeDto = {
        planId: sub.pendingChange.planId,
        planCode: pPlan?.code ?? sub.pendingChange.planId,
        seats: sub.pendingChange.seats,
        interval: sub.pendingChange.interval,
      };
    }

    return {
      id: sub?.id ?? workspaceId,
      workspaceId,
      workspaceName,
      plan: await this.toPlanDto(plan),
      effectivePlanCode: ent.effectivePlanCode,
      status: sub?.status ?? 'Active',
      interval: sub?.interval ?? 'None',
      seats: sub?.seats ?? plan.entitlements.limits.Seats ?? 5,
      trialEndsAt: sub?.trialEndsAt?.toISOString() ?? null,
      currentPeriodStart: sub?.currentPeriodStart?.toISOString() ?? null,
      currentPeriodEnd: sub?.currentPeriodEnd?.toISOString() ?? null,
      graceEndsAt: sub?.graceEndsAt?.toISOString() ?? null,
      cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
      pendingChange: pendingChangeDto,
      entitlementOverrides: sub?.entitlementOverrides ?? null,
      provider: sub?.provider ?? 'None',
      notes: sub?.notes ?? null,
      version: sub?.version ?? 1,
      sepayEnabled: this.payments.isEnabled(),
      usage,
      effectiveFeatures: Array.from(ent.features),
    };
  }

  private async toPlanDto(p: PlanEntity): Promise<PlanDto> {
    const subs = await this.repo.countSubscribersForPlan(p.id);
    return {
      id: p.id,
      code: p.code,
      name: p.name,
      family: p.family,
      pricingModel: p.pricingModel,
      seatPriceMonthly: p.seatPriceMonthly,
      seatPriceYearly: p.seatPriceYearly,
      currency: p.currency,
      minSeats: p.minSeats,
      isPublic: p.isPublic,
      isArchived: p.isArchived,
      isProtected: PROTECTED_PLAN_CODES.has(p.code),
      hasSubscribers: subs > 0,
      sortOrder: p.sortOrder,
      entitlements: p.entitlements,
      version: p.version,
    };
  }

  private toInvoiceDto(inv: InvoiceEntity): InvoiceDto {
    return {
      id: inv.id,
      workspaceId: inv.workspaceId,
      number: inv.number,
      paymentCode: inv.paymentCode,
      kind: inv.kind,
      planId: inv.planId,
      planSnapshot: { ...inv.planSnapshot },
      interval: inv.interval,
      seats: inv.seats,
      periodStart: inv.periodStart.toISOString(),
      periodEnd: inv.periodEnd.toISOString(),
      amount: inv.amount,
      amountPaid: inv.amountPaid,
      remainingAmount: Math.max(0, inv.amount - inv.amountPaid),
      currency: 'VND',
      status: inv.status,
      expiresAt: inv.expiresAt.toISOString(),
      paidAt: inv.paidAt?.toISOString() ?? null,
      createdAt: inv.createdAt.toISOString(),
      version: inv.version,
      paymentInstructions:
        inv.status === 'Open'
          ? this.payments.paymentInstructions({
              amount: inv.amount,
              amountPaid: inv.amountPaid,
              paymentCode: inv.paymentCode,
            })
          : null,
    };
  }

  private toPaymentDto(tx: PaymentTransactionEntity): PaymentTransactionDto {
    return {
      id: tx.id,
      provider: tx.provider,
      providerTransactionId: tx.providerTransactionId,
      source: tx.source,
      bankName: tx.bankName,
      accountNumber: tx.accountNumber,
      direction: tx.direction,
      amount: tx.amount,
      content: tx.content,
      paymentCode: tx.paymentCode,
      referenceCode: tx.referenceCode,
      transactionAt: tx.transactionAt.toISOString(),
      status: tx.status,
      invoiceId: tx.invoiceId,
      workspaceId: tx.workspaceId,
      adminNote: tx.adminNote,
      rawPayload: tx.rawPayload,
      createdAt: tx.createdAt.toISOString(),
    };
  }
}
