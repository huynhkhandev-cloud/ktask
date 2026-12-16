import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import {
  bypassWorkspaceIsolation,
  runInWorkspace,
} from '../../../../core/context/request-context';
import type {
  BillingInterval,
  BillingProvider,
  InvoiceKind,
  PaidBillingInterval,
  PaymentSource,
  PaymentTransactionStatus,
  PlanEntitlements,
  PlanFamily,
  PricingModel,
  SubscriptionStatus,
} from '@ktask/contracts';
import type {
  BillingRepository,
  InvoiceEntity,
  PaymentTransactionEntity,
  PlanEntity,
  SubscriptionEntity,
} from '../../application/ports/billing.repository';
import {
  INVOICE_MODEL_NAME,
  type InvoiceDocument,
  PAYMENT_TX_MODEL_NAME,
  type PaymentTransactionDocument,
  PLAN_MODEL_NAME,
  type PlanDocument,
  SUBSCRIPTION_EVENT_MODEL_NAME,
  SUBSCRIPTION_MODEL_NAME,
  type SubscriptionDocument,
  type SubscriptionEventDocument,
  USAGE_COUNTER_MODEL_NAME,
  type UsageCounterDocument,
} from './billing.schemas';

function toPlan(d: PlanDocument): PlanEntity {
  return {
    id: d._id,
    code: d.code,
    name: d.name,
    family: d.family,
    pricingModel: d.pricing_model,
    seatPriceMonthly: d.seat_price_monthly ?? 0,
    seatPriceYearly: d.seat_price_yearly ?? 0,
    currency: 'VND',
    minSeats: d.min_seats ?? 1,
    isPublic: d.is_public,
    isArchived: d.is_archived,
    sortOrder: d.sort_order ?? 100,
    entitlements: {
      limits: d.entitlements?.limits ?? {},
      perSeat: d.entitlements?.perSeat ?? {},
      features: d.entitlements?.features ?? [],
    },
    version: d.version ?? 1,
  };
}

function toSubscription(d: SubscriptionDocument): SubscriptionEntity {
  return {
    id: d._id,
    workspaceId: d.workspace_id,
    planId: d.plan_id,
    status: d.status,
    interval: d.interval,
    seats: d.seats,
    trialEndsAt: d.trial_ends_at ?? null,
    currentPeriodStart: d.current_period_start ?? null,
    currentPeriodEnd: d.current_period_end ?? null,
    graceEndsAt: d.grace_ends_at ?? null,
    cancelAtPeriodEnd: d.cancel_at_period_end ?? false,
    pendingChange: d.pending_change
      ? {
          planId: d.pending_change.plan_id,
          seats: d.pending_change.seats,
          interval: d.pending_change.interval,
        }
      : null,
    entitlementOverrides: d.entitlement_overrides ?? null,
    provider: d.provider ?? 'None',
    notes: d.notes ?? null,
    remindersSent: d.reminders_sent ?? [],
    version: d.version ?? 1,
  };
}

function toInvoice(d: InvoiceDocument): InvoiceEntity {
  return {
    id: d._id,
    workspaceId: d.workspace_id,
    number: d.number,
    paymentCode: d.payment_code,
    kind: d.kind,
    planId: d.plan_id,
    planSnapshot: {
      code: d.plan_snapshot.code,
      name: d.plan_snapshot.name,
      unitPrice: d.plan_snapshot.unit_price,
    },
    interval: d.interval,
    seats: d.seats,
    periodStart: d.period_start,
    periodEnd: d.period_end,
    amount: d.amount,
    amountPaid: d.amount_paid ?? 0,
    status: d.status,
    expiresAt: d.expires_at,
    paidAt: d.paid_at ?? null,
    createdBy: d.created_by ?? null,
    version: d.version ?? 1,
    createdAt: d.created_at,
  };
}

function toPaymentTx(d: PaymentTransactionDocument): PaymentTransactionEntity {
  return {
    id: d._id,
    provider: 'sepay',
    providerTransactionId: d.provider_transaction_id,
    source: d.source,
    bankName: d.bank_name,
    accountNumber: d.account_number,
    direction: d.direction,
    amount: d.amount,
    content: d.content ?? '',
    paymentCode: d.payment_code ?? null,
    referenceCode: d.reference_code ?? null,
    transactionAt: d.transaction_at,
    status: d.status,
    invoiceId: d.invoice_id ?? null,
    workspaceId: d.workspace_id ?? null,
    adminNote: d.admin_note ?? null,
    rawPayload: d.raw_payload ?? {},
    createdAt: d.created_at,
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

@Injectable()
export class MongoBillingRepository implements BillingRepository {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(PLAN_MODEL_NAME) private readonly plans: Model<PlanDocument>,
    @InjectModel(SUBSCRIPTION_MODEL_NAME)
    private readonly subscriptions: Model<SubscriptionDocument>,
    @InjectModel(INVOICE_MODEL_NAME)
    private readonly invoices: Model<InvoiceDocument>,
    @InjectModel(SUBSCRIPTION_EVENT_MODEL_NAME)
    private readonly events: Model<SubscriptionEventDocument>,
    @InjectModel(USAGE_COUNTER_MODEL_NAME)
    private readonly usage: Model<UsageCounterDocument>,
    @InjectModel(PAYMENT_TX_MODEL_NAME)
    private readonly payments: Model<PaymentTransactionDocument>,
  ) {}

  async listPlans(options?: { publicOnly?: boolean }): Promise<PlanEntity[]> {
    const filter: Record<string, unknown> = {};
    if (options?.publicOnly) {
      filter.is_public = true;
      filter.is_archived = false;
    }
    const docs = await this.plans.find(filter).sort({ sort_order: 1 }).lean();
    return docs.map(toPlan);
  }

  async findPlanById(id: string): Promise<PlanEntity | null> {
    const doc = await this.plans.findOne({ _id: id }).lean();
    return doc ? toPlan(doc) : null;
  }

  async findPlanByCode(code: string): Promise<PlanEntity | null> {
    const doc = await this.plans
      .findOne({ code: code.trim().toLowerCase() })
      .lean();
    return doc ? toPlan(doc) : null;
  }

  async countSubscribersForPlan(planId: string): Promise<number> {
    return bypassWorkspaceIsolation(() =>
      this.subscriptions.countDocuments({ plan_id: planId }),
    );
  }

  async seedPlanIfAbsent(input: {
    id: string;
    code: string;
    name: string;
    family: PlanFamily;
    pricingModel: PricingModel;
    seatPriceMonthly: number;
    seatPriceYearly: number;
    minSeats: number;
    isPublic: boolean;
    sortOrder: number;
    entitlements: PlanEntitlements;
  }): Promise<void> {
    await this.plans.updateOne(
      { code: input.code },
      {
        $setOnInsert: {
          _id: input.id,
          code: input.code,
          name: input.name,
          family: input.family,
          pricing_model: input.pricingModel,
          seat_price_monthly: input.seatPriceMonthly,
          seat_price_yearly: input.seatPriceYearly,
          currency: 'VND',
          min_seats: input.minSeats,
          is_public: input.isPublic,
          is_archived: false,
          sort_order: input.sortOrder,
          entitlements: input.entitlements,
          version: 1,
        },
      },
      { upsert: true },
    );
  }

  async createPlan(input: {
    id: string;
    code: string;
    name: string;
    family: PlanFamily;
    pricingModel: PricingModel;
    seatPriceMonthly: number;
    seatPriceYearly: number;
    minSeats: number;
    isPublic: boolean;
    sortOrder: number;
    entitlements: PlanEntitlements;
  }): Promise<PlanEntity> {
    const doc = await this.plans.create({
      _id: input.id,
      code: input.code,
      name: input.name,
      family: input.family,
      pricing_model: input.pricingModel,
      seat_price_monthly: input.seatPriceMonthly,
      seat_price_yearly: input.seatPriceYearly,
      currency: 'VND',
      min_seats: input.minSeats,
      is_public: input.isPublic,
      is_archived: false,
      sort_order: input.sortOrder,
      entitlements: input.entitlements,
      version: 1,
    });
    return toPlan(doc.toObject());
  }

  async updatePlanOptimistic(
    code: string,
    expectedVersion: number,
    patch: Partial<{
      name: string;
      family: PlanFamily;
      pricingModel: PricingModel;
      seatPriceMonthly: number;
      seatPriceYearly: number;
      minSeats: number;
      isPublic: boolean;
      isArchived: boolean;
      sortOrder: number;
      entitlements: PlanEntitlements;
    }>,
  ): Promise<PlanEntity | null> {
    const $set: Record<string, unknown> = {};
    if (patch.name !== undefined) $set.name = patch.name;
    if (patch.family !== undefined) $set.family = patch.family;
    if (patch.pricingModel !== undefined) $set.pricing_model = patch.pricingModel;
    if (patch.seatPriceMonthly !== undefined)
      $set.seat_price_monthly = patch.seatPriceMonthly;
    if (patch.seatPriceYearly !== undefined)
      $set.seat_price_yearly = patch.seatPriceYearly;
    if (patch.minSeats !== undefined) $set.min_seats = patch.minSeats;
    if (patch.isPublic !== undefined) $set.is_public = patch.isPublic;
    if (patch.isArchived !== undefined) $set.is_archived = patch.isArchived;
    if (patch.sortOrder !== undefined) $set.sort_order = patch.sortOrder;
    if (patch.entitlements !== undefined) $set.entitlements = patch.entitlements;

    const doc = await this.plans
      .findOneAndUpdate(
        { code: code.trim().toLowerCase(), version: expectedVersion },
        { $set, $inc: { version: 1 } },
        { returnDocument: 'after' },
      )
      .lean();
    return doc ? toPlan(doc) : null;
  }

  async deleteOrArchivePlan(
    code: string,
    archiveOnly: boolean,
  ): Promise<boolean> {
    const norm = code.trim().toLowerCase();
    if (archiveOnly) {
      const res = await this.plans.updateOne(
        { code: norm },
        { $set: { is_archived: true, is_public: false }, $inc: { version: 1 } },
      );
      return res.modifiedCount > 0;
    }
    const res = await this.plans.deleteOne({ code: norm });
    return res.deletedCount > 0;
  }

  async findSubscriptionByWorkspace(
    workspaceId: string,
  ): Promise<SubscriptionEntity | null> {
    const doc = await runInWorkspace(workspaceId, () =>
      this.subscriptions.findOne({}).lean(),
    );
    return doc ? toSubscription(doc) : null;
  }

  async listSubscriptions(filter?: {
    status?: SubscriptionStatus;
    planId?: string;
    provider?: BillingProvider;
  }): Promise<SubscriptionEntity[]> {
    const query: Record<string, unknown> = {};
    if (filter?.status) query.status = filter.status;
    if (filter?.planId) query.plan_id = filter.planId;
    if (filter?.provider) query.provider = filter.provider;
    const docs = await bypassWorkspaceIsolation(() =>
      this.subscriptions.find(query).sort({ created_at: -1 }).lean(),
    );
    return docs.map(toSubscription);
  }

  async createSubscription(input: {
    id: string;
    workspaceId: string;
    planId: string;
    status: SubscriptionStatus;
    interval: BillingInterval;
    seats: number;
    trialEndsAt: Date | null;
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
    provider: BillingProvider;
  }): Promise<SubscriptionEntity> {
    try {
      const doc = await runInWorkspace(input.workspaceId, () =>
        this.subscriptions.create({
          _id: input.id,
          plan_id: input.planId,
          status: input.status,
          interval: input.interval,
          seats: input.seats,
          trial_ends_at: input.trialEndsAt,
          current_period_start: input.currentPeriodStart,
          current_period_end: input.currentPeriodEnd,
          grace_ends_at: null,
          cancel_at_period_end: false,
          pending_change: null,
          entitlement_overrides: null,
          provider: input.provider,
          notes: null,
          reminders_sent: [],
          version: 1,
        }),
      );
      return toSubscription(doc.toObject());
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        const existing = await this.findSubscriptionByWorkspace(
          input.workspaceId,
        );
        if (existing) return existing;
      }
      throw err;
    }
  }

  async updateSubscriptionOptimistic(
    workspaceId: string,
    expectedVersion: number,
    patch: Partial<{
      planId: string;
      status: SubscriptionStatus;
      interval: BillingInterval;
      seats: number;
      trialEndsAt: Date | null;
      currentPeriodStart: Date | null;
      currentPeriodEnd: Date | null;
      graceEndsAt: Date | null;
      cancelAtPeriodEnd: boolean;
      pendingChange: {
        planId: string;
        seats: number;
        interval: BillingInterval;
      } | null;
      entitlementOverrides: PlanEntitlements | null;
      provider: BillingProvider;
      notes: string | null;
      addReminder: string;
    }>,
  ): Promise<SubscriptionEntity | null> {
    const $set: Record<string, unknown> = {};
    if (patch.planId !== undefined) $set.plan_id = patch.planId;
    if (patch.status !== undefined) $set.status = patch.status;
    if (patch.interval !== undefined) $set.interval = patch.interval;
    if (patch.seats !== undefined) $set.seats = patch.seats;
    if (patch.trialEndsAt !== undefined) $set.trial_ends_at = patch.trialEndsAt;
    if (patch.currentPeriodStart !== undefined)
      $set.current_period_start = patch.currentPeriodStart;
    if (patch.currentPeriodEnd !== undefined)
      $set.current_period_end = patch.currentPeriodEnd;
    if (patch.graceEndsAt !== undefined) $set.grace_ends_at = patch.graceEndsAt;
    if (patch.cancelAtPeriodEnd !== undefined)
      $set.cancel_at_period_end = patch.cancelAtPeriodEnd;
    if (patch.pendingChange !== undefined) {
      $set.pending_change = patch.pendingChange
        ? {
            plan_id: patch.pendingChange.planId,
            seats: patch.pendingChange.seats,
            interval: patch.pendingChange.interval,
          }
        : null;
    }
    if (patch.entitlementOverrides !== undefined)
      $set.entitlement_overrides = patch.entitlementOverrides;
    if (patch.provider !== undefined) $set.provider = patch.provider;
    if (patch.notes !== undefined) $set.notes = patch.notes;

    const update: Record<string, unknown> = { $set, $inc: { version: 1 } };
    if (patch.addReminder) {
      update.$addToSet = { reminders_sent: patch.addReminder };
    }

    const doc = await runInWorkspace(workspaceId, () =>
      this.subscriptions
        .findOneAndUpdate(
          { version: expectedVersion },
          update,
          { returnDocument: 'after' },
        )
        .lean(),
    );
    return doc ? toSubscription(doc) : null;
  }

  async listInvoices(workspaceId: string): Promise<InvoiceEntity[]> {
    const docs = await runInWorkspace(workspaceId, () =>
      this.invoices.find({}).sort({ created_at: -1 }).lean(),
    );
    return docs.map(toInvoice);
  }

  async findInvoiceById(id: string): Promise<InvoiceEntity | null> {
    const doc = await bypassWorkspaceIsolation(() =>
      this.invoices.findOne({ _id: id }).lean(),
    );
    return doc ? toInvoice(doc) : null;
  }

  async findInvoiceByPaymentCode(code: string): Promise<InvoiceEntity | null> {
    const doc = await bypassWorkspaceIsolation(() =>
      this.invoices
        .findOne({ payment_code: code.trim().toUpperCase() })
        .lean(),
    );
    return doc ? toInvoice(doc) : null;
  }

  async findOpenInvoice(workspaceId: string): Promise<InvoiceEntity | null> {
    const doc = await runInWorkspace(workspaceId, () =>
      this.invoices.findOne({ status: 'Open' }).lean(),
    );
    return doc ? toInvoice(doc) : null;
  }

  async voidOpenInvoices(workspaceId: string): Promise<number> {
    const res = await runInWorkspace(workspaceId, () =>
      this.invoices.updateMany(
        { status: 'Open' },
        { $set: { status: 'Void' }, $inc: { version: 1 } },
      ),
    );
    return res.modifiedCount;
  }

  async createInvoice(input: {
    id: string;
    workspaceId: string;
    number: string;
    paymentCode: string;
    kind: InvoiceKind;
    planId: string;
    planSnapshot: { code: string; name: string; unitPrice: number };
    interval: PaidBillingInterval;
    seats: number;
    periodStart: Date;
    periodEnd: Date;
    amount: number;
    expiresAt: Date;
    createdBy: string | null;
  }): Promise<InvoiceEntity> {
    const doc = await runInWorkspace(input.workspaceId, () =>
      this.invoices.create({
        _id: input.id,
        number: input.number,
        payment_code: input.paymentCode,
        kind: input.kind,
        plan_id: input.planId,
        plan_snapshot: {
          code: input.planSnapshot.code,
          name: input.planSnapshot.name,
          unit_price: input.planSnapshot.unitPrice,
        },
        interval: input.interval,
        seats: input.seats,
        period_start: input.periodStart,
        period_end: input.periodEnd,
        amount: input.amount,
        amount_paid: 0,
        status: 'Open',
        expires_at: input.expiresAt,
        paid_at: null,
        created_by: input.createdBy,
        version: 1,
      }),
    );
    return toInvoice(doc.toObject());
  }

  async voidInvoice(
    workspaceId: string,
    invoiceId: string,
  ): Promise<InvoiceEntity | null> {
    const doc = await runInWorkspace(workspaceId, () =>
      this.invoices
        .findOneAndUpdate(
          { _id: invoiceId, status: 'Open' },
          { $set: { status: 'Void' }, $inc: { version: 1 } },
          { returnDocument: 'after' },
        )
        .lean(),
    );
    return doc ? toInvoice(doc) : null;
  }

  async expireOverdueInvoices(now: Date): Promise<number> {
    const res = await bypassWorkspaceIsolation(() =>
      this.invoices.updateMany(
        { status: 'Open', expires_at: { $lte: now } },
        { $set: { status: 'Expired' }, $inc: { version: 1 } },
      ),
    );
    return res.modifiedCount;
  }

  async recordEvent(input: {
    id: string;
    workspaceId: string;
    type: string;
    actorId: string | null;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    invoiceId?: string | null;
  }): Promise<void> {
    await runInWorkspace(input.workspaceId, () =>
      this.events.create({
        _id: input.id,
        type: input.type,
        actor_id: input.actorId,
        before: input.before,
        after: input.after,
        invoice_id: input.invoiceId ?? null,
        created_at: new Date(),
      }),
    );
  }

  async getMeterValue(
    workspaceId: string,
    metric: string,
    periodStart: Date,
  ): Promise<number> {
    const doc = await runInWorkspace(workspaceId, () =>
      this.usage
        .findOne({
          metric,
          period_start: periodStart,
        })
        .lean(),
    );
    return doc?.value ?? 0;
  }

  async consumeMeterAtomic(
    workspaceId: string,
    metric: string,
    periodStart: Date,
    amount: number,
    max: number | null,
    newId: string,
  ): Promise<{ ok: true; used: number } | { ok: false; used: number }> {
    return runInWorkspace(workspaceId, async () => {
      const key = {
        metric,
        period_start: periodStart,
      };

      if (max === null) {
        const updated = await this.usage
          .findOneAndUpdate(
            key,
            { $inc: { value: amount }, $setOnInsert: { _id: newId } },
            { upsert: true, returnDocument: 'after' },
          )
          .lean();
        return { ok: true, used: updated.value };
      }

      if (amount > max) {
        const existing = await this.getMeterValue(
          workspaceId,
          metric,
          periodStart,
        );
        return { ok: false, used: existing };
      }

      // First try atomic conditional increment on existing row
      const incExisting = await this.usage
        .findOneAndUpdate(
          { ...key, value: { $lte: max - amount } },
          { $inc: { value: amount } },
          { returnDocument: 'after' },
        )
        .lean();
      if (incExisting) {
        return { ok: true, used: incExisting.value };
      }

      // Row might not exist yet -> insert atomically
      try {
        const created = await this.usage.create({
          _id: newId,
          ...key,
          value: amount,
        });
        return { ok: true, used: created.value };
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          // Race: row now exists; retry conditional increment once
          const retry = await this.usage
            .findOneAndUpdate(
              { ...key, value: { $lte: max - amount } },
              { $inc: { value: amount } },
              { returnDocument: 'after' },
            )
            .lean();
          if (retry) return { ok: true, used: retry.value };
          const used = await this.getMeterValue(
            workspaceId,
            metric,
            periodStart,
          );
          return { ok: false, used };
        }
        throw err;
      }
    });
  }

  // ---- Payment Transactions (F17) ----

  async insertPaymentOrFindExisting(input: {
    id: string;
    provider: 'sepay';
    providerTransactionId: string;
    source: PaymentSource;
    bankName: string;
    accountNumber: string;
    direction: string;
    amount: number;
    content: string;
    paymentCode: string | null;
    referenceCode: string | null;
    transactionAt: Date;
    rawPayload: Record<string, unknown>;
  }): Promise<{ inserted: boolean; tx: PaymentTransactionEntity }> {
    try {
      const doc = await this.payments.create({
        _id: input.id,
        provider: input.provider,
        provider_transaction_id: input.providerTransactionId,
        source: input.source,
        bank_name: input.bankName,
        account_number: input.accountNumber,
        direction: input.direction,
        amount: input.amount,
        content: input.content,
        payment_code: input.paymentCode,
        reference_code: input.referenceCode,
        transaction_at: input.transactionAt,
        status: 'Received',
        invoice_id: null,
        workspace_id: null,
        admin_note: null,
        raw_payload: input.rawPayload,
        created_at: new Date(),
      });
      return { inserted: true, tx: toPaymentTx(doc.toObject()) };
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        const bySourceId = await this.payments
          .findOne({
            provider: input.provider,
            source: input.source,
            provider_transaction_id: input.providerTransactionId,
          })
          .lean();
        if (bySourceId) {
          return { inserted: false, tx: toPaymentTx(bySourceId) };
        }
        if (input.referenceCode) {
          const byRef = await this.payments
            .findOne({
              account_number: input.accountNumber,
              reference_code: input.referenceCode,
              amount: input.amount,
            })
            .lean();
          if (byRef) {
            return { inserted: false, tx: toPaymentTx(byRef) };
          }
        }
      }
      throw err;
    }
  }

  async findPaymentById(id: string): Promise<PaymentTransactionEntity | null> {
    const doc = await this.payments.findOne({ _id: id }).lean();
    return doc ? toPaymentTx(doc) : null;
  }

  async listPayments(filter?: {
    status?: PaymentTransactionStatus;
    from?: Date;
    to?: Date;
  }): Promise<PaymentTransactionEntity[]> {
    const query: Record<string, unknown> = {};
    if (filter?.status) query.status = filter.status;
    if (filter?.from || filter?.to) {
      const range: Record<string, Date> = {};
      if (filter.from) range.$gte = filter.from;
      if (filter.to) range.$lte = filter.to;
      query.transaction_at = range;
    }
    const docs = await this.payments
      .find(query)
      .sort({ transaction_at: -1 })
      .limit(200)
      .lean();
    return docs.map(toPaymentTx);
  }

  async listPendingReceivedPayments(): Promise<PaymentTransactionEntity[]> {
    const docs = await this.payments
      .find({ status: 'Received' })
      .sort({ created_at: 1 })
      .limit(100)
      .lean();
    return docs.map(toPaymentTx);
  }

  async updatePaymentStatus(
    id: string,
    patch: {
      status: PaymentTransactionStatus;
      invoiceId?: string | null;
      workspaceId?: string | null;
      adminNote?: string | null;
    },
  ): Promise<PaymentTransactionEntity | null> {
    const $set: Record<string, unknown> = { status: patch.status };
    if (patch.invoiceId !== undefined) $set.invoice_id = patch.invoiceId;
    if (patch.workspaceId !== undefined) $set.workspace_id = patch.workspaceId;
    if (patch.adminNote !== undefined) $set.admin_note = patch.adminNote;

    const doc = await this.payments
      .findOneAndUpdate({ _id: id }, { $set }, { returnDocument: 'after' })
      .lean();
    return doc ? toPaymentTx(doc) : null;
  }

  async applyPaymentToInvoiceTransaction(input: {
    paymentId: string;
    invoiceId: string;
    amount: number;
    now: Date;
    actorId: string | null;
    adminNote?: string | null;
    eventId: string;
  }): Promise<{
    txStatus: PaymentTransactionStatus;
    invoicePaidNow: boolean;
    workspaceId: string;
    invoice: InvoiceEntity;
  }> {
    return bypassWorkspaceIsolation(async () => {
      const session = await this.connection.startSession();
      try {
        let outcome!: {
          txStatus: PaymentTransactionStatus;
          invoicePaidNow: boolean;
          workspaceId: string;
          invoice: InvoiceEntity;
        };

        await session.withTransaction(async () => {
          const inv = await this.invoices
            .findOne({ _id: input.invoiceId })
            .session(session)
            .lean();
          if (!inv) {
            throw new Error('Invoice not found during payment application.');
          }

          if (inv.status !== 'Open') {
            const txStatus: PaymentTransactionStatus =
              inv.status === 'Paid' ? 'Overpaid' : 'Late';
            await this.payments.updateOne(
              { _id: input.paymentId },
              {
                $set: {
                  status: txStatus,
                  invoice_id: inv._id,
                  workspace_id: inv.workspace_id,
                  ...(input.adminNote ? { admin_note: input.adminNote } : {}),
                },
              },
              { session },
            );
            outcome = {
              txStatus,
              invoicePaidNow: false,
              workspaceId: inv.workspace_id,
              invoice: toInvoice(inv),
            };
            return;
          }

          const newPaid = (inv.amount_paid ?? 0) + input.amount;
          const fullyPaid = newPaid >= inv.amount;
          const txStatus: PaymentTransactionStatus = !fullyPaid
            ? 'Partial'
            : newPaid > inv.amount
              ? 'Overpaid'
              : 'Matched';

          const updatedInv = await this.invoices
            .findOneAndUpdate(
              { _id: inv._id, status: 'Open', version: inv.version },
              {
                $set: {
                  amount_paid: newPaid,
                  ...(fullyPaid
                    ? { status: 'Paid', paid_at: input.now }
                    : {}),
                },
                $inc: { version: 1 },
              },
              { session, returnDocument: 'after' },
            )
            .lean();

          if (!updatedInv) {
            throw new Error('Concurrent invoice update detected.');
          }

          if (fullyPaid) {
            const existingSub = await this.subscriptions
              .findOne({ workspace_id: inv.workspace_id })
              .session(session)
              .lean();

            const subSet: Record<string, unknown> = {
              plan_id: inv.plan_id,
              status: 'Active',
              interval: inv.interval,
              seats: inv.seats,
              grace_ends_at: null,
              cancel_at_period_end: false,
              pending_change: null,
              provider: 'SePay',
            };
            if (inv.kind === 'New' || inv.kind === 'Renewal') {
              subSet.current_period_start = inv.period_start;
              subSet.current_period_end = inv.period_end;
            } else if (existingSub) {
              subSet.current_period_start =
                existingSub.current_period_start ?? inv.period_start;
              subSet.current_period_end =
                existingSub.current_period_end ?? inv.period_end;
            } else {
              subSet.current_period_start = inv.period_start;
              subSet.current_period_end = inv.period_end;
            }

            if (existingSub) {
              await this.subscriptions.updateOne(
                { _id: existingSub._id },
                { $set: subSet, $inc: { version: 1 } },
                { session },
              );
            } else {
              await this.subscriptions.create(
                [
                  {
                    _id: input.eventId,
                    workspace_id: inv.workspace_id,
                    ...subSet,
                    trial_ends_at: null,
                    entitlement_overrides: null,
                    notes: null,
                    reminders_sent: [],
                    version: 1,
                  },
                ],
                { session },
              );
            }

            await this.events.create(
              [
                {
                  _id: input.eventId,
                  workspace_id: inv.workspace_id,
                  type: 'InvoicePaid',
                  actor_id: input.actorId,
                  before: existingSub
                    ? {
                        status: existingSub.status,
                        planId: existingSub.plan_id,
                        seats: existingSub.seats,
                      }
                    : null,
                  after: {
                    status: 'Active',
                    planId: inv.plan_id,
                    seats: inv.seats,
                    interval: inv.interval,
                  },
                  invoice_id: inv._id,
                  created_at: input.now,
                },
              ],
              { session },
            );
          }

          await this.payments.updateOne(
            { _id: input.paymentId },
            {
              $set: {
                status: txStatus,
                invoice_id: inv._id,
                workspace_id: inv.workspace_id,
                ...(input.adminNote ? { admin_note: input.adminNote } : {}),
              },
            },
            { session },
          );

          outcome = {
            txStatus,
            invoicePaidNow: fullyPaid,
            workspaceId: inv.workspace_id,
            invoice: toInvoice(updatedInv),
          };
        });

        return outcome;
      } finally {
        await session.endSession();
      }
    });
  }
}
