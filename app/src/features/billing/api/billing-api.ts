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
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const billingKeys = {
  subscription: (wsId: string | null) => ['billing-subscription', wsId] as const,
  publicPlans: (wsId: string | null) => ['billing-plans', wsId] as const,
  invoices: (wsId: string | null) => ['billing-invoices', wsId] as const,
  invoice: (id: string) => ['billing-invoice', id] as const,
  platformSubs: (filters: string) => ['platform-subscriptions', filters] as const,
  platformPlans: () => ['platform-plans'] as const,
  platformPayments: (status: string) => ['platform-payments', status] as const,
}

export const billingApi = {
  getSubscription(): Promise<SubscriptionViewDto> {
    return apiFetch('/billing/subscription')
  },
  listPublicPlans(): Promise<PlanDto[]> {
    return apiFetch('/billing/plans')
  },
  quote(input: QuoteRequestInput): Promise<BillingQuoteDto> {
    return apiFetch('/billing/quote', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  createInvoice(input: QuoteRequestInput): Promise<InvoiceDto> {
    return apiFetch('/billing/invoices', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  listInvoices(): Promise<InvoiceDto[]> {
    return apiFetch('/billing/invoices')
  },
  getInvoice(id: string): Promise<InvoiceDto> {
    return apiFetch(`/billing/invoices/${id}`)
  },
  voidInvoice(id: string): Promise<InvoiceDto> {
    return apiFetch(`/billing/invoices/${id}/void`, { method: 'POST' })
  },
  cancelSubscription(
    input: CancelOrResumeSubscriptionInput,
  ): Promise<SubscriptionViewDto> {
    return apiFetch('/billing/subscription/cancel', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  resumeSubscription(
    input: CancelOrResumeSubscriptionInput,
  ): Promise<SubscriptionViewDto> {
    return apiFetch('/billing/subscription/resume', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  setNextChange(input: NextChangeInput): Promise<SubscriptionViewDto> {
    return apiFetch('/billing/subscription/next-change', {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  },

  // Platform admin
  platformListSubscriptions(params?: {
    status?: SubscriptionStatus
    plan?: string
    provider?: BillingProvider
  }): Promise<SubscriptionViewDto[]> {
    const qs = new URLSearchParams()
    if (params?.status) qs.set('status', params.status)
    if (params?.plan) qs.set('plan', params.plan)
    if (params?.provider) qs.set('provider', params.provider)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return apiFetch(`/platform/subscriptions${suffix}`)
  },
  platformUpdateSubscription(
    workspaceId: string,
    input: PlatformUpdateSubscriptionInput,
  ): Promise<SubscriptionViewDto> {
    return apiFetch(`/platform/subscriptions/${workspaceId}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  },
  platformListPlans(): Promise<PlanDto[]> {
    return apiFetch('/platform/plans')
  },
  platformCreatePlan(input: CreatePlatformPlanInput): Promise<PlanDto> {
    return apiFetch('/platform/plans', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  platformUpdatePlan(
    code: string,
    input: UpdatePlatformPlanInput,
  ): Promise<PlanDto> {
    return apiFetch(`/platform/plans/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  },
  platformDeletePlan(code: string): Promise<void> {
    return apiFetch(`/platform/plans/${encodeURIComponent(code)}`, {
      method: 'DELETE',
    })
  },
  platformListPayments(params?: {
    status?: PaymentTransactionStatus
  }): Promise<PaymentTransactionDto[]> {
    const qs = new URLSearchParams()
    if (params?.status) qs.set('status', params.status)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return apiFetch(`/platform/payments${suffix}`)
  },
  platformAssignPayment(
    id: string,
    input: AssignPaymentInput,
  ): Promise<PaymentTransactionDto> {
    return apiFetch(`/platform/payments/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  platformIgnorePayment(
    id: string,
    input: IgnorePaymentInput,
  ): Promise<PaymentTransactionDto> {
    return apiFetch(`/platform/payments/${id}/ignore`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
}
