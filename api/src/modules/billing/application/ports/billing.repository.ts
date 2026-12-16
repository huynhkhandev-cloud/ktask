import type {
  BillingInterval,
  BillingProvider,
  InvoiceKind,
  InvoiceStatus,
  PaidBillingInterval,
  PaymentSource,
  PaymentTransactionStatus,
  PlanEntitlements,
  PlanFamily,
  PricingModel,
  SubscriptionStatus,
} from '@ktask/contracts';

export const BILLING_REPOSITORY = Symbol('BillingRepository');

export interface PlanEntity {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly family: PlanFamily;
  readonly pricingModel: PricingModel;
  readonly seatPriceMonthly: number;
  readonly seatPriceYearly: number;
  readonly currency: 'VND';
  readonly minSeats: number;
  readonly isPublic: boolean;
  readonly isArchived: boolean;
  readonly sortOrder: number;
  readonly entitlements: PlanEntitlements;
  readonly version: number;
}

export interface SubscriptionEntity {
  readonly id: string;
  readonly workspaceId: string;
  readonly planId: string;
  readonly status: SubscriptionStatus;
  readonly interval: BillingInterval;
  readonly seats: number;
  readonly trialEndsAt: Date | null;
  readonly currentPeriodStart: Date | null;
  readonly currentPeriodEnd: Date | null;
  readonly graceEndsAt: Date | null;
  readonly cancelAtPeriodEnd: boolean;
  readonly pendingChange: {
    planId: string;
    seats: number;
    interval: BillingInterval;
  } | null;
  readonly entitlementOverrides: PlanEntitlements | null;
  readonly provider: BillingProvider;
  readonly notes: string | null;
  readonly remindersSent: readonly string[];
  readonly version: number;
}

export interface InvoiceEntity {
  readonly id: string;
  readonly workspaceId: string;
  readonly number: string;
  readonly paymentCode: string;
  readonly kind: InvoiceKind;
  readonly planId: string;
  readonly planSnapshot: { code: string; name: string; unitPrice: number };
  readonly interval: PaidBillingInterval;
  readonly seats: number;
  readonly periodStart: Date;
  readonly periodEnd: Date;
  readonly amount: number;
  readonly amountPaid: number;
  readonly status: InvoiceStatus;
  readonly expiresAt: Date;
  readonly paidAt: Date | null;
  readonly createdBy: string | null;
  readonly version: number;
  readonly createdAt: Date;
}

export interface PaymentTransactionEntity {
  readonly id: string;
  readonly provider: 'sepay';
  readonly providerTransactionId: string;
  readonly source: PaymentSource;
  readonly bankName: string;
  readonly accountNumber: string;
  readonly direction: string;
  readonly amount: number;
  readonly content: string;
  readonly paymentCode: string | null;
  readonly referenceCode: string | null;
  readonly transactionAt: Date;
  readonly status: PaymentTransactionStatus;
  readonly invoiceId: string | null;
  readonly workspaceId: string | null;
  readonly adminNote: string | null;
  readonly rawPayload: Record<string, unknown>;
  readonly createdAt: Date;
}

export interface BillingRepository {
  // Plans
  listPlans(options?: { publicOnly?: boolean }): Promise<PlanEntity[]>;
  findPlanById(id: string): Promise<PlanEntity | null>;
  findPlanByCode(code: string): Promise<PlanEntity | null>;
  countSubscribersForPlan(planId: string): Promise<number>;
  seedPlanIfAbsent(input: {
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
  }): Promise<void>;
  createPlan(input: {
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
  }): Promise<PlanEntity>;
  updatePlanOptimistic(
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
  ): Promise<PlanEntity | null>;
  deleteOrArchivePlan(code: string, archiveOnly: boolean): Promise<boolean>;

  // Subscriptions
  findSubscriptionByWorkspace(workspaceId: string): Promise<SubscriptionEntity | null>;
  listSubscriptions(filter?: {
    status?: SubscriptionStatus;
    planId?: string;
    provider?: BillingProvider;
  }): Promise<SubscriptionEntity[]>;
  createSubscription(input: {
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
  }): Promise<SubscriptionEntity>;
  updateSubscriptionOptimistic(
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
  ): Promise<SubscriptionEntity | null>;

  // Invoices
  listInvoices(workspaceId: string): Promise<InvoiceEntity[]>;
  findInvoiceById(id: string): Promise<InvoiceEntity | null>;
  findInvoiceByPaymentCode(code: string): Promise<InvoiceEntity | null>;
  findOpenInvoice(workspaceId: string): Promise<InvoiceEntity | null>;
  voidOpenInvoices(workspaceId: string): Promise<number>;
  createInvoice(input: {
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
  }): Promise<InvoiceEntity>;
  voidInvoice(workspaceId: string, invoiceId: string): Promise<InvoiceEntity | null>;
  expireOverdueInvoices(now: Date): Promise<number>;

  // Subscription Events
  recordEvent(input: {
    id: string;
    workspaceId: string;
    type: string;
    actorId: string | null;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    invoiceId?: string | null;
  }): Promise<void>;

  // Usage Counters
  getMeterValue(workspaceId: string, metric: string, periodStart: Date): Promise<number>;
  consumeMeterAtomic(
    workspaceId: string,
    metric: string,
    periodStart: Date,
    amount: number,
    max: number | null,
    newId: string,
  ): Promise<{ ok: true; used: number } | { ok: false; used: number }>;

  // Payment Transactions (F17)
  insertPaymentOrFindExisting(input: {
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
  }): Promise<{ inserted: boolean; tx: PaymentTransactionEntity }>;
  findPaymentById(id: string): Promise<PaymentTransactionEntity | null>;
  listPayments(filter?: {
    status?: PaymentTransactionStatus;
    from?: Date;
    to?: Date;
  }): Promise<PaymentTransactionEntity[]>;
  listPendingReceivedPayments(): Promise<PaymentTransactionEntity[]>;
  updatePaymentStatus(
    id: string,
    patch: {
      status: PaymentTransactionStatus;
      invoiceId?: string | null;
      workspaceId?: string | null;
      adminNote?: string | null;
    },
  ): Promise<PaymentTransactionEntity | null>;

  /**
   * Executes atomic payment application inside a MongoDB transaction:
   * adds `amount` to `invoice.amount_paid`, transitions Open -> Paid if paid in full,
   * updates subscription, inserts subscription event, and updates payment status.
   */
  applyPaymentToInvoiceTransaction(input: {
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
  }>;
}
