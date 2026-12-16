import { Schema } from 'mongoose';
import { workspacePlugin } from '../../../../core/database/workspace.plugin';
import {
  BILLING_INTERVALS,
  BILLING_PROVIDERS,
  INVOICE_KINDS,
  INVOICE_STATUSES,
  PAID_BILLING_INTERVALS,
  PAYMENT_SOURCES,
  PAYMENT_TRANSACTION_STATUSES,
  PLAN_FAMILIES,
  PRICING_MODELS,
  SUBSCRIPTION_STATUSES,
  type BillingInterval,
  type BillingProvider,
  type InvoiceKind,
  type InvoiceStatus,
  type PaidBillingInterval,
  type PaymentSource,
  type PaymentTransactionStatus,
  type PlanEntitlements,
  type PlanFamily,
  type PricingModel,
  type SubscriptionStatus,
} from '@ktask/contracts';

export const PLAN_MODEL_NAME = 'Plan';
export const SUBSCRIPTION_MODEL_NAME = 'Subscription';
export const INVOICE_MODEL_NAME = 'Invoice';
export const SUBSCRIPTION_EVENT_MODEL_NAME = 'SubscriptionEvent';
export const USAGE_COUNTER_MODEL_NAME = 'UsageCounter';
export const PAYMENT_TX_MODEL_NAME = 'PaymentTransaction';

export interface PlanDocument {
  _id: string;
  code: string;
  name: string;
  family: PlanFamily;
  pricing_model: PricingModel;
  seat_price_monthly: number;
  seat_price_yearly: number;
  currency: 'VND';
  min_seats: number;
  is_public: boolean;
  is_archived: boolean;
  sort_order: number;
  entitlements: PlanEntitlements;
  version: number;
  created_at: Date;
  updated_at: Date;
}

export const PlanSchema = new Schema<PlanDocument>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    family: { type: String, enum: [...PLAN_FAMILIES], required: true },
    pricing_model: { type: String, enum: [...PRICING_MODELS], required: true },
    seat_price_monthly: { type: Number, default: 0 },
    seat_price_yearly: { type: Number, default: 0 },
    currency: { type: String, default: 'VND' },
    min_seats: { type: Number, default: 1 },
    is_public: { type: Boolean, default: true },
    is_archived: { type: Boolean, default: false },
    sort_order: { type: Number, default: 100 },
    entitlements: { type: Schema.Types.Mixed, required: true },
    version: { type: Number, default: 1 },
  },
  {
    collection: 'plans',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
PlanSchema.index({ code: 1 }, { unique: true, name: 'uq_plans_code' });

export interface SubscriptionDocument {
  _id: string;
  workspace_id: string;
  plan_id: string;
  status: SubscriptionStatus;
  interval: BillingInterval;
  seats: number;
  trial_ends_at: Date | null;
  current_period_start: Date | null;
  current_period_end: Date | null;
  grace_ends_at: Date | null;
  cancel_at_period_end: boolean;
  pending_change: {
    plan_id: string;
    seats: number;
    interval: BillingInterval;
  } | null;
  entitlement_overrides: PlanEntitlements | null;
  provider: BillingProvider;
  notes: string | null;
  reminders_sent: string[];
  version: number;
  created_at: Date;
  updated_at: Date;
}

export const SubscriptionSchema = new Schema<SubscriptionDocument>(
  {
    _id: { type: String, required: true },
    plan_id: { type: String, required: true },
    status: { type: String, enum: [...SUBSCRIPTION_STATUSES], required: true },
    interval: { type: String, enum: [...BILLING_INTERVALS], default: 'None' },
    seats: { type: Number, default: 5 },
    trial_ends_at: { type: Date, default: null },
    current_period_start: { type: Date, default: null },
    current_period_end: { type: Date, default: null },
    grace_ends_at: { type: Date, default: null },
    cancel_at_period_end: { type: Boolean, default: false },
    pending_change: { type: Schema.Types.Mixed, default: null },
    entitlement_overrides: { type: Schema.Types.Mixed, default: null },
    provider: { type: String, enum: [...BILLING_PROVIDERS], default: 'None' },
    notes: { type: String, default: null },
    reminders_sent: { type: [String], default: [] },
    version: { type: Number, default: 1 },
  },
  {
    collection: 'subscriptions',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
SubscriptionSchema.plugin(workspacePlugin);
SubscriptionSchema.index(
  { workspace_id: 1 },
  { unique: true, name: 'uq_subscriptions_workspace_id' },
);
SubscriptionSchema.index(
  { status: 1, current_period_end: 1 },
  { name: 'idx_subscriptions_status_period_end' },
);

export interface InvoiceDocument {
  _id: string;
  workspace_id: string;
  number: string;
  payment_code: string;
  kind: InvoiceKind;
  plan_id: string;
  plan_snapshot: { code: string; name: string; unit_price: number };
  interval: PaidBillingInterval;
  seats: number;
  period_start: Date;
  period_end: Date;
  amount: number;
  amount_paid: number;
  status: InvoiceStatus;
  expires_at: Date;
  paid_at: Date | null;
  created_by: string | null;
  version: number;
  created_at: Date;
  updated_at: Date;
}

export const InvoiceSchema = new Schema<InvoiceDocument>(
  {
    _id: { type: String, required: true },
    number: { type: String, required: true },
    payment_code: { type: String, required: true },
    kind: { type: String, enum: [...INVOICE_KINDS], required: true },
    plan_id: { type: String, required: true },
    plan_snapshot: { type: Schema.Types.Mixed, required: true },
    interval: { type: String, enum: [...PAID_BILLING_INTERVALS], required: true },
    seats: { type: Number, required: true },
    period_start: { type: Date, required: true },
    period_end: { type: Date, required: true },
    amount: { type: Number, required: true },
    amount_paid: { type: Number, default: 0 },
    status: { type: String, enum: [...INVOICE_STATUSES], default: 'Open' },
    expires_at: { type: Date, required: true },
    paid_at: { type: Date, default: null },
    created_by: { type: String, default: null },
    version: { type: Number, default: 1 },
  },
  {
    collection: 'invoices',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);
InvoiceSchema.plugin(workspacePlugin);
InvoiceSchema.index({ number: 1 }, { unique: true, name: 'uq_invoices_number' });
InvoiceSchema.index(
  { payment_code: 1 },
  { unique: true, name: 'uq_invoices_payment_code' },
);
InvoiceSchema.index(
  { workspace_id: 1, status: 1 },
  { name: 'idx_invoices_workspace_status' },
);

export interface SubscriptionEventDocument {
  _id: string;
  workspace_id: string;
  type: string;
  actor_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  invoice_id: string | null;
  created_at: Date;
}

export const SubscriptionEventSchema = new Schema<SubscriptionEventDocument>(
  {
    _id: { type: String, required: true },
    type: { type: String, required: true },
    actor_id: { type: String, default: null },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    invoice_id: { type: String, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'subscription_events', versionKey: false },
);
SubscriptionEventSchema.plugin(workspacePlugin);
SubscriptionEventSchema.index(
  { workspace_id: 1, created_at: -1 },
  { name: 'idx_subscription_events_workspace_created' },
);

export interface UsageCounterDocument {
  _id: string;
  workspace_id: string;
  metric: string;
  period_start: Date;
  value: number;
}

export const UsageCounterSchema = new Schema<UsageCounterDocument>(
  {
    _id: { type: String, required: true },
    metric: { type: String, required: true },
    period_start: { type: Date, required: true },
    value: { type: Number, default: 0 },
  },
  { collection: 'usage_counters', versionKey: false },
);
UsageCounterSchema.plugin(workspacePlugin);
UsageCounterSchema.index(
  { workspace_id: 1, metric: 1, period_start: 1 },
  { unique: true, name: 'uq_usage_counters_workspace_metric_period' },
);

export interface PaymentTransactionDocument {
  _id: string;
  provider: 'sepay';
  provider_transaction_id: string;
  source: PaymentSource;
  bank_name: string;
  account_number: string;
  direction: string;
  amount: number;
  content: string;
  payment_code: string | null;
  reference_code: string | null;
  transaction_at: Date;
  status: PaymentTransactionStatus;
  invoice_id: string | null;
  workspace_id: string | null;
  admin_note: string | null;
  raw_payload: Record<string, unknown>;
  created_at: Date;
}

export const PaymentTransactionSchema = new Schema<PaymentTransactionDocument>(
  {
    _id: { type: String, required: true },
    provider: { type: String, default: 'sepay' },
    provider_transaction_id: { type: String, required: true },
    source: { type: String, enum: [...PAYMENT_SOURCES], required: true },
    bank_name: { type: String, required: true },
    account_number: { type: String, required: true },
    direction: { type: String, required: true },
    amount: { type: Number, required: true },
    content: { type: String, default: '' },
    payment_code: { type: String, default: null },
    reference_code: { type: String, default: null },
    transaction_at: { type: Date, required: true },
    status: {
      type: String,
      enum: [...PAYMENT_TRANSACTION_STATUSES],
      default: 'Received',
    },
    invoice_id: { type: String, default: null },
    workspace_id: { type: String, default: null },
    admin_note: { type: String, default: null },
    raw_payload: { type: Schema.Types.Mixed, default: {} },
    created_at: { type: Date, required: true },
  },
  { collection: 'payment_transactions', versionKey: false },
);
PaymentTransactionSchema.index(
  { provider: 1, source: 1, provider_transaction_id: 1 },
  { unique: true, name: 'uq_payment_tx_provider_source_id' },
);
PaymentTransactionSchema.index(
  { account_number: 1, reference_code: 1, amount: 1 },
  {
    unique: true,
    partialFilterExpression: {
      reference_code: { $type: 'string', $gt: '' },
    },
    name: 'uq_payment_tx_account_ref_amount',
  },
);
