import { z } from 'zod';

export const PLAN_FAMILIES = [
  'Free',
  'Team',
  'Business',
  'Enterprise',
] as const;
export type PlanFamily = (typeof PLAN_FAMILIES)[number];

export const PRICING_MODELS = ['Free', 'PerSeat', 'Custom'] as const;
export type PricingModel = (typeof PRICING_MODELS)[number];

export const BILLING_INTERVALS = ['None', 'Month', 'Year'] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const PAID_BILLING_INTERVALS = ['Month', 'Year'] as const;
export type PaidBillingInterval = (typeof PAID_BILLING_INTERVALS)[number];

export const SUBSCRIPTION_STATUSES = [
  'Trialing',
  'Active',
  'PastDue',
  'Canceled',
  'Expired',
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const BILLING_PROVIDERS = ['None', 'Manual', 'SePay'] as const;
export type BillingProvider = (typeof BILLING_PROVIDERS)[number];

export const INVOICE_KINDS = ['New', 'Renewal', 'Upgrade', 'SeatAdd'] as const;
export type InvoiceKind = (typeof INVOICE_KINDS)[number];

export const INVOICE_STATUSES = ['Open', 'Paid', 'Expired', 'Void'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_TRANSACTION_STATUSES = [
  'Received',
  'Matched',
  'Partial',
  'Overpaid',
  'Late',
  'Unmatched',
  'Ignored',
] as const;
export type PaymentTransactionStatus =
  (typeof PAYMENT_TRANSACTION_STATUSES)[number];

export const PAYMENT_SOURCES = ['Webhook', 'Reconcile', 'Manual'] as const;
export type PaymentSource = (typeof PAYMENT_SOURCES)[number];

export const PLAN_FEATURES = [
  'Webhooks',
  'Integrations',
  'Mcp',
  'Automation',
  'Testing',
  'PerformanceKpis',
] as const;
export type PlanFeature = (typeof PLAN_FEATURES)[number];

export const planEntitlementsSchema = z.object({
  limits: z.record(z.string(), z.number().nullable()).default({}),
  perSeat: z.record(z.string(), z.number()).default({}),
  features: z.array(z.string().trim().min(1)).default([]),
});
export type PlanEntitlements = z.infer<typeof planEntitlementsSchema>;

export const quoteRequestSchema = z.object({
  planCode: z.string().trim().min(1),
  interval: z.enum(PAID_BILLING_INTERVALS),
  seats: z.number().int().min(1).max(10_000),
});
export type QuoteRequestInput = z.infer<typeof quoteRequestSchema>;

export const nextChangeSchema = z.object({
  planCode: z.string().trim().min(1),
  interval: z.enum(PAID_BILLING_INTERVALS),
  seats: z.number().int().min(1).max(10_000),
  version: z.number().int().min(0),
});
export type NextChangeInput = z.infer<typeof nextChangeSchema>;

export const cancelOrResumeSubscriptionSchema = z.object({
  version: z.number().int().min(0),
});
export type CancelOrResumeSubscriptionInput = z.infer<
  typeof cancelOrResumeSubscriptionSchema
>;

export const platformUpdateSubscriptionSchema = z.object({
  planCode: z.string().trim().min(1),
  status: z.enum(SUBSCRIPTION_STATUSES),
  interval: z.enum(BILLING_INTERVALS).default('Month'),
  seats: z.number().int().min(1).max(100_000),
  currentPeriodEnd: z.string().datetime({ offset: true }).nullable().optional(),
  trialEndsAt: z.string().datetime({ offset: true }).nullable().optional(),
  entitlementOverrides: planEntitlementsSchema.nullable().optional(),
  notes: z.string().trim().min(1, 'Notes are required for manual edits.').max(2000),
  version: z.number().int().min(0),
});
export type PlatformUpdateSubscriptionInput = z.infer<
  typeof platformUpdateSubscriptionSchema
>;

export const createPlatformPlanSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,48}$/, 'Plan code must be lowercase alphanumeric with hyphens.'),
  name: z.string().trim().min(1).max(120),
  family: z.enum(PLAN_FAMILIES),
  pricingModel: z.enum(PRICING_MODELS),
  seatPriceMonthly: z.number().int().min(0).default(0),
  seatPriceYearly: z.number().int().min(0).default(0),
  minSeats: z.number().int().min(1).default(1),
  isPublic: z.boolean().default(true),
  sortOrder: z.number().int().default(100),
  entitlements: planEntitlementsSchema,
});
export type CreatePlatformPlanInput = z.infer<typeof createPlatformPlanSchema>;

export const updatePlatformPlanSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  family: z.enum(PLAN_FAMILIES).optional(),
  pricingModel: z.enum(PRICING_MODELS).optional(),
  seatPriceMonthly: z.number().int().min(0).optional(),
  seatPriceYearly: z.number().int().min(0).optional(),
  minSeats: z.number().int().min(1).optional(),
  isPublic: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  entitlements: planEntitlementsSchema.optional(),
  version: z.number().int().min(0),
});
export type UpdatePlatformPlanInput = z.infer<typeof updatePlatformPlanSchema>;

export const assignPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1),
  reason: z.string().trim().min(1, 'A reason is required.').max(500),
});
export type AssignPaymentInput = z.infer<typeof assignPaymentSchema>;

export const ignorePaymentSchema = z.object({
  reason: z.string().trim().min(1, 'A reason is required.').max(500),
});
export type IgnorePaymentInput = z.infer<typeof ignorePaymentSchema>;

export interface PlanDto {
  id: string;
  code: string;
  name: string;
  family: PlanFamily;
  pricingModel: PricingModel;
  seatPriceMonthly: number;
  seatPriceYearly: number;
  currency: 'VND';
  minSeats: number;
  isPublic: boolean;
  isArchived: boolean;
  isProtected: boolean;
  hasSubscribers: boolean;
  sortOrder: number;
  entitlements: PlanEntitlements;
  version: number;
}

export interface UsageMeterDto {
  limit: string;
  used: number;
  max: number | null;
}

export interface SubscriptionPendingChangeDto {
  planId: string;
  planCode: string;
  seats: number;
  interval: BillingInterval;
}

export interface SubscriptionViewDto {
  id: string;
  workspaceId: string;
  workspaceName?: string;
  plan: PlanDto;
  effectivePlanCode: string;
  status: SubscriptionStatus;
  interval: BillingInterval;
  seats: number;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  graceEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  pendingChange: SubscriptionPendingChangeDto | null;
  entitlementOverrides: PlanEntitlements | null;
  provider: BillingProvider;
  notes: string | null;
  version: number;
  sepayEnabled: boolean;
  usage: UsageMeterDto[];
  effectiveFeatures: string[];
}

export interface BillingQuoteDto {
  kind: InvoiceKind;
  planCode: string;
  planName: string;
  interval: PaidBillingInterval;
  seats: number;
  unitPrice: number;
  amount: number;
  currency: 'VND';
  periodStart: string;
  periodEnd: string;
  prorated: boolean;
}

export interface PaymentInstructionsDto {
  qrImageUrl: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  remainingAmount: number;
  code: string;
  /** What the payer must put in the transfer description. */
  transferContent: string;
}

export interface InvoiceDto {
  id: string;
  workspaceId: string;
  number: string;
  paymentCode: string;
  kind: InvoiceKind;
  planId: string;
  planSnapshot: {
    code: string;
    name: string;
    unitPrice: number;
  };
  interval: PaidBillingInterval;
  seats: number;
  periodStart: string;
  periodEnd: string;
  amount: number;
  amountPaid: number;
  remainingAmount: number;
  currency: 'VND';
  status: InvoiceStatus;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  version: number;
  paymentInstructions: PaymentInstructionsDto | null;
}

export interface PaymentTransactionDto {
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
  transactionAt: string;
  status: PaymentTransactionStatus;
  invoiceId: string | null;
  workspaceId: string | null;
  adminNote: string | null;
  rawPayload: Record<string, unknown>;
  createdAt: string;
}
