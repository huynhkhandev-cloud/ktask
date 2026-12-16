import type { PaidBillingInterval } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, CreditCard, Minus, Plus, Receipt, Rocket } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import {
  formatDate,
  formatNumber,
  formatVnd,
} from '../../../shared/lib/i18n/formatters'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { useSession } from '../../auth'
import { billingApi, billingKeys } from '../api/billing-api'
import { BillingCheckout } from './billing-checkout'
import { BillingInvoices } from './billing-invoices'

const TABS = [
  { id: 'overview', icon: CreditCard },
  { id: 'upgrade', icon: Rocket },
  { id: 'invoices', icon: Receipt },
] as const
const STEP = 'grid size-10 shrink-0 place-items-center rounded-full bg-surface-muted text-text-muted hover:text-text disabled:opacity-40'

export function WorkspaceBillingView() {
  const { t, i18n } = useTranslation('billing')
  const locale = i18n.language
  const { user } = useSession()
  const wsId = user?.currentWorkspaceId ?? null
  const isOwner = user?.workspaceRole === 'WorkspaceOwner'
  const isAdmin = isOwner || user?.workspaceRole === 'WorkspaceAdmin'
  const queryClient = useQueryClient()
  const reduce = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = TABS.find(({ id }) => id === searchParams.get('tab'))?.id ?? 'overview'
  const showTab = (key: string) => setSearchParams(key === 'overview' ? {} : { tab: key }, { replace: true })

  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('team-2026')
  const [interval, setInterval] = useState<PaidBillingInterval>('Month')
  const [seats, setSeats] = useState<number>(3)
  const [activeInvoiceId, setActiveInvoiceId] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const subQuery = useQuery({
    queryKey: billingKeys.subscription(wsId),
    queryFn: () => billingApi.getSubscription(),
    enabled: Boolean(wsId && isAdmin),
  })

  const plansQuery = useQuery({
    queryKey: billingKeys.publicPlans(wsId),
    queryFn: () => billingApi.listPublicPlans(),
    enabled: Boolean(wsId && isAdmin),
  })

  const invoicesQuery = useQuery({
    queryKey: billingKeys.invoices(wsId),
    queryFn: () => billingApi.listInvoices(),
    enabled: Boolean(wsId && isAdmin),
  })

  const openInvoiceFromList =
    (invoicesQuery.data ?? []).find((inv) => inv.status === 'Open') ?? null
  const pollingInvoiceId = activeInvoiceId ?? openInvoiceFromList?.id ?? null

  // Poll open invoice every 5 seconds while page is visible; stops automatically once Paid/Expired/Void
  const checkoutInvoiceQuery = useQuery({
    queryKey: billingKeys.invoice(pollingInvoiceId ?? 'none'),
    queryFn: () => billingApi.getInvoice(pollingInvoiceId!),
    enabled: Boolean(pollingInvoiceId && isAdmin),
    refetchInterval: (query) => {
      const inv = query.state.data
      if (!inv || inv.status !== 'Open') return false
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return false
      }
      return 5000
    },
  })

  const quoteQuery = useQuery({
    queryKey: ['billing-quote', wsId, selectedPlanCode, interval, seats],
    queryFn: () =>
      billingApi.quote({ planCode: selectedPlanCode, interval, seats }),
    enabled: Boolean(wsId && isOwner && selectedPlanCode !== 'free'),
    retry: false,
  })

  const createInvoiceMutation = useMutation({
    mutationFn: () =>
      billingApi.createInvoice({ planCode: selectedPlanCode, interval, seats }),
    onSuccess: (created) => {
      setActiveInvoiceId(created.id)
      setNotice({
        tone: 'success',
        text: t('workspace.notices.invoiceCreated', {
          number: created.number,
          paymentCode: created.paymentCode,
        }),
      })
      void queryClient.invalidateQueries({ queryKey: billingKeys.invoices(wsId) })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('workspace.errors.createInvoiceFailed'),
      }),
  })

  const voidInvoiceMutation = useMutation({
    mutationFn: (id: string) => billingApi.voidInvoice(id),
    onSuccess: () => {
      setActiveInvoiceId(null)
      void queryClient.invalidateQueries({ queryKey: billingKeys.invoices(wsId) })
    },
  })

  const cancelMutation = useMutation({
    mutationFn: () =>
      billingApi.cancelSubscription({ version: subQuery.data?.version ?? 1 }),
    onSuccess: () => {
      setNotice({
        tone: 'success',
        text: t('workspace.notices.canceledAtPeriodEnd'),
      })
      void queryClient.invalidateQueries({
        queryKey: billingKeys.subscription(wsId),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('workspace.errors.cancelFailed'),
      }),
  })

  const resumeMutation = useMutation({
    mutationFn: () =>
      billingApi.resumeSubscription({ version: subQuery.data?.version ?? 1 }),
    onSuccess: () => {
      setNotice({ tone: 'success', text: t('workspace.notices.resumed') })
      void queryClient.invalidateQueries({
        queryKey: billingKeys.subscription(wsId),
      })
    },
  })

  if (!isAdmin) {
    return <Banner tone="info">{t('adminOnly')}</Banner>
  }

  const sub = subQuery.data
  const paidPlans = (plansQuery.data ?? []).filter(
    (p) => p.pricingModel === 'PerSeat',
  )
  const activeInv = checkoutInvoiceQuery.data ?? openInvoiceFromList

  const copy = (value: string, label: string) => {
    void navigator.clipboard?.writeText(value)
    setNotice({ tone: 'success', text: t('workspace.notices.copied', { label }) })
  }

  const showCheckout = activeInv && (activeInv.status === 'Open' || activeInv.id === activeInvoiceId)

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[15rem_1fr]">
      <div className="flex min-w-0 flex-col gap-3 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-xl font-extrabold tracking-tight">{t('title')}</h1>
        <div className="flex gap-1 overflow-x-auto lg:grid">
          {TABS.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => showTab(id)}
              className={`relative isolate flex shrink-0 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs font-bold ${tab === id ? '' : 'hover:bg-surface'}`}
            >
              {tab === id && (
                <motion.span layoutId="workspace-billing-tab" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 -z-10 rounded-xl bg-accent-soft" />
              )}
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{t(`workspace.tabs.${id}`)}</span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('description')}</p>
      </div>

      <motion.div
        key={tab}
        initial={reduce ? false : { opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="flex min-w-0 flex-col gap-4 p-4 sm:p-5"
      >
        {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

        {showCheckout && (
          <BillingCheckout invoice={activeInv} canVoid={isOwner} onCopy={copy} onVoid={() => voidInvoiceMutation.mutate(activeInv.id)} />
        )}

        {tab === 'overview' && (
          <>
          {sub && (
            <section className="grid gap-4 rounded-2xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-accent" />
                  <div>
                    <h2 className="text-base font-semibold text-ink">
                      {t('planHeading', {
                        name: sub.plan.name,
                        seats: sub.seats,
                      })}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      <Trans
                        ns="billing"
                        i18nKey="workspace.effectivePlan"
                        values={{
                          code: sub.effectivePlanCode,
                          interval: t(`enums.intervals.${sub.interval}`, {
                            defaultValue: sub.interval,
                          }),
                        }}
                        components={{ code: <code /> }}
                      />
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      sub.status === 'Active'
                        ? 'success'
                        : sub.status === 'Trialing'
                          ? 'accent'
                          : sub.status === 'PastDue'
                            ? 'warning'
                            : 'danger'
                    }
                  >
                    {t(`enums.subscriptionStatuses.${sub.status}`, {
                      defaultValue: sub.status,
                    })}
                  </Badge>
                  {isOwner &&
                    sub.status === 'Active' &&
                    sub.interval !== 'None' &&
                    sub.plan.pricingModel !== 'Free' &&
                    !sub.cancelAtPeriodEnd && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => cancelMutation.mutate()}
                      >
                        {t('cancelAtPeriodEnd')}
                      </Button>
                    )}
                  {isOwner && sub.cancelAtPeriodEnd && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => resumeMutation.mutate()}
                    >
                      {t('resumeSubscription')}
                    </Button>
                  )}
                </div>
              </div>

              {sub.status === 'Trialing' && sub.trialEndsAt && (
                <Banner tone="info">
                  {t('workspace.banners.trialing', {
                    date: formatDate(sub.trialEndsAt, locale),
                  })}
                </Banner>
              )}
              {sub.status === 'PastDue' && sub.graceEndsAt && (
                <Banner tone="warning">
                  {t('workspace.banners.pastDue', {
                    date: formatDate(sub.graceEndsAt, locale),
                  })}
                </Banner>
              )}
              {(sub.status === 'Expired' || sub.status === 'Canceled') && (
                <Banner tone="error">
                  {sub.status === 'Expired'
                    ? t('workspace.banners.expired')
                    : t('workspace.banners.canceled')}
                </Banner>
              )}

              <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
                {sub.usage.map((u) => {
                  const pct = u.max && u.max > 0 ? Math.min(100, Math.round((u.used / u.max) * 100)) : 0
                  return (
                    <li key={u.limit} className="grid justify-items-center gap-1.5 rounded-2xl bg-surface-muted p-3 text-center">
                      <span className="relative grid size-16 place-items-center">
                        <svg viewBox="0 0 36 36" aria-hidden="true" className="absolute inset-0 -rotate-90">
                          <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-accent/20" />
                          {pct > 0 && (
                            <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 100`} className={pct >= 90 ? 'stroke-red-600' : 'stroke-accent'} />
                          )}
                        </svg>
                        <span className="text-xs font-extrabold tabular-nums">{u.max === null ? '∞' : `${pct}%`}</span>
                      </span>
                      <span className="text-xs font-bold">{t(`enums.limits.${u.limit}`, { defaultValue: u.limit })}</span>
                      <span className="text-[11px] text-text-muted tabular-nums">
                        {formatNumber(u.used, locale)} / {u.max === null ? t('workspace.unlimited') : formatNumber(u.max, locale)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          </>
        )}

        {tab === 'upgrade' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-text-muted">{t('workspace.picker.description')}</p>
              <div className="flex gap-0.5 rounded-full bg-surface p-1">
                {(['Month', 'Year'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={interval === value}
                    onClick={() => setInterval(value)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${interval === value ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'}`}
                  >
                    {t(value === 'Month' ? 'monthly' : 'yearly')}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
              {paidPlans.map((p) => {
                const selected = selectedPlanCode === p.code
                return (
                  <button
                    key={p.code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedPlanCode(p.code)}
                    className={`grid content-start gap-2 rounded-2xl border bg-surface p-3.5 text-left transition-transform hover:-translate-y-0.5 ${selected ? 'border-accent shadow-[0_0_0_2px_var(--color-accent)]' : 'border-line'}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold">{p.name}</span>
                      <span className={`grid size-5 place-items-center rounded-full ${selected ? 'bg-[#d63a00] text-white' : 'border border-line'}`} aria-hidden="true">
                        {selected && <Check className="size-3" />}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-baseline gap-x-1.5">
                      <span className="text-2xl font-extrabold tracking-tighter tabular-nums">{formatVnd(interval === 'Year' ? p.seatPriceYearly : p.seatPriceMonthly, locale)}</span>
                      <span className="text-[11px] text-text-muted">{t(interval === 'Year' ? 'workspace.picker.perSeatPerYear' : 'workspace.picker.perSeatPerMonth')}</span>
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {p.entitlements.features.map((f) => (
                        <Badge key={f}>{t(`enums.features.${f}`, { defaultValue: f })}</Badge>
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="grid items-end gap-4 rounded-2xl border border-line bg-surface p-4 md:grid-cols-[auto_1fr_auto]">
              <FormField id="billing-seats" label={t('seatsLabel')}>
                <div className="flex items-center gap-2">
                  <button type="button" className={STEP} aria-label={t('platform.subscriptions.fewer')} disabled={seats <= 2} onClick={() => setSeats((n) => Math.max(2, n - 1))}>
                    <Minus className="size-4" aria-hidden="true" />
                  </button>
                  <Input id="billing-seats" type="number" min={2} max={1000} value={seats} onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 2))} className="!w-24 text-center" />
                  <button type="button" className={STEP} aria-label={t('platform.subscriptions.more')} onClick={() => setSeats((n) => Math.min(1000, n + 1))}>
                    <Plus className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-text-muted">{t('seatsHint')}</p>
              </FormField>
              <div className="grid md:justify-items-end">
                <span className="text-xs text-text-muted">{t('serverTotal')}</span>
                <span className="text-2xl font-extrabold tracking-tight tabular-nums">
                  {quoteQuery.data ? formatVnd(quoteQuery.data.amount, locale) : quoteQuery.error instanceof ApiError ? translateApiError(quoteQuery.error, t) : '—'}
                </span>
                {quoteQuery.data?.prorated && <span className="text-[11px] text-accent">{t('workspace.picker.prorated')}</span>}
              </div>
              {isOwner ? (
                <Button type="button" disabled={createInvoiceMutation.isPending || !quoteQuery.data || quoteQuery.data.amount <= 0} onClick={() => createInvoiceMutation.mutate()}>
                  {t('createInvoice')}
                </Button>
              ) : (
                <span className="text-xs text-text-muted">{t('askOwner')}</span>
              )}
            </div>
          </>
        )}

        {tab === 'invoices' && (
          <BillingInvoices
            invoices={invoicesQuery.data ?? []}
            onPay={(id) => {
              setActiveInvoiceId(id)
              showTab('overview')
            }}
            onCopy={copy}
            onBrowse={() => showTab('upgrade')}
          />
        )}
      </motion.div>
    </div>
  )
}
