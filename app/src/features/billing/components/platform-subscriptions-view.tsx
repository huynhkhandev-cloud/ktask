import {
  BILLING_INTERVALS,
  type BillingInterval,
  SUBSCRIPTION_STATUSES,
  type SubscriptionStatus,
  type SubscriptionViewDto,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, CreditCard, Layers, Minus, Plus, RefreshCw, Save, Search, Sparkles, Users } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { Dialog } from '../../../shared/ui/dialog'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { FormField, Input, Select, Textarea } from '../../../shared/ui/form-controls'
import { billingApi, billingKeys } from '../api/billing-api'
import { SubscriptionCard } from './subscription-card'
import { STATUS_STYLE } from './subscription-status'

const STEP = 'grid size-10 shrink-0 place-items-center rounded-full bg-surface-muted text-text-muted hover:text-text disabled:opacity-40'

export function PlatformSubscriptionsView() {
  const { t } = useTranslation('billing')
  const queryClient = useQueryClient()
  const reduce = useReducedMotion()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [editing, setEditing] = useState<SubscriptionViewDto | null>(null)
  const [planCode, setPlanCode] = useState('business-2026')
  const [status, setStatus] = useState<SubscriptionStatus>('Active')
  const [interval, setInterval] = useState<BillingInterval>('Month')
  const [seats, setSeats] = useState(10)
  const [notes, setNotes] = useState('')
  const [overridesJson, setOverridesJson] = useState('')
  const [staleError, setStaleError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const subsQuery = useQuery({
    queryKey: billingKeys.platformSubs(''),
    queryFn: () => billingApi.platformListSubscriptions(undefined),
  })

  const plansQuery = useQuery({
    queryKey: billingKeys.platformPlans(),
    queryFn: () => billingApi.platformListPlans(),
  })

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!editing) throw new Error(t('platform.subscriptions.errors.noneSelected'))
      let overrides = null
      if (overridesJson.trim()) {
        overrides = JSON.parse(overridesJson)
      }
      return billingApi.platformUpdateSubscription(editing.workspaceId, {
        planCode,
        status,
        interval,
        seats,
        entitlementOverrides: overrides,
        notes: notes.trim(),
        version: editing.version,
      })
    },
    onSuccess: () => {
      setEditing(null)
      setStaleError(null)
      setNotice({
        tone: 'success',
        text: t('platform.subscriptions.notices.updated'),
      })
      void queryClient.invalidateQueries({
        queryKey: billingKeys.platformSubs(''),
      })
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        setStaleError(translateApiError(err, t))
      } else {
        setNotice({
          tone: 'error',
          text:
            err instanceof ApiError
              ? translateApiError(err, t)
              : err instanceof Error
                ? err.message
                : t('platform.subscriptions.errors.updateFailed'),
        })
      }
    },
  })

  const startEdit = (sub: SubscriptionViewDto) => {
    setEditing(sub)
    setPlanCode(sub.plan.code)
    setStatus(sub.status)
    setInterval(sub.interval)
    setSeats(sub.seats)
    setNotes(sub.notes ?? '')
    setOverridesJson(
      sub.entitlementOverrides
        ? JSON.stringify(sub.entitlementOverrides, null, 2)
        : '',
    )
    setStaleError(null)
    setNotice(null)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!notes.trim()) return
    saveMutation.mutate()
  }

  const all = subsQuery.data ?? []
  const needle = search.trim().toLowerCase()
  const shown = all.filter(
    (sub) => (!statusFilter || sub.status === statusFilter) && (!needle || (sub.workspaceName ?? sub.workspaceId).toLowerCase().includes(needle)),
  )
  const stats = [
    { label: t('platform.subscriptions.statsTotal'), value: all.length, icon: CreditCard, color: '#d63a00' },
    { label: t('platform.subscriptions.statsActive'), value: all.filter((sub) => sub.status === 'Active').length, icon: CircleCheck, color: '#15915f' },
    { label: t('platform.subscriptions.statsTrial'), value: all.filter((sub) => sub.status === 'Trialing').length, icon: Sparkles, color: '#7c3aed' },
    { label: t('platform.subscriptions.statsSeats'), value: all.reduce((sum, sub) => sum + sub.seats, 0), icon: Users, color: '#2a78d6' },
  ]
  const filters = [
    { id: '', label: t('platform.subscriptions.all'), icon: Layers, count: all.length },
    ...SUBSCRIPTION_STATUSES.map((value) => ({
      id: value as string,
      label: t(`enums.subscriptionStatuses.${value}`, { defaultValue: value }),
      icon: STATUS_STYLE[value].icon,
      count: all.filter((sub) => sub.status === value).length,
    })),
  ]

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
      <div className="flex min-w-0 flex-col gap-4 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-2xl font-extrabold tracking-tight">{t('platform.subscriptions.pageTitle')}</h1>
        <div role="group" aria-label={t('platform.subscriptions.filterAria')} className="flex gap-1 overflow-x-auto lg:grid">
          {filters.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id || 'all'}
              type="button"
              aria-pressed={statusFilter === id}
              onClick={() => setStatusFilter(id)}
              className={`relative isolate flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm font-bold ${statusFilter === id ? '' : 'hover:bg-surface'}`}
            >
              {statusFilter === id && (
                <motion.span layoutId="platform-subs-filter" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 -z-10 rounded-2xl bg-accent-soft" />
              )}
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{label}</span>
              <span className="ml-auto pr-1 text-xs text-text-muted tabular-nums">{count}</span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('platform.subscriptions.pageDescription')}</p>
        <Button type="button" size="sm" variant="secondary" className="max-lg:self-start" onClick={() => void subsQuery.refetch()}>
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {t('platform.common.refresh')}
        </Button>
      </div>

      <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-7">
        {notice?.tone === 'success' && <Banner tone="success">{notice.text}</Banner>}

        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${color}22`, color }}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="grid">
                <dd className="text-3xl font-extrabold tracking-tighter tabular-nums">{value}</dd>
                <dt className="text-xs text-text-muted">{label}</dt>
              </div>
            </div>
          ))}
        </dl>

        <label className="relative justify-self-start">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          <Input type="search" aria-label={t('platform.subscriptions.search')} placeholder={t('platform.subscriptions.search')} value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 w-72 !rounded-full !pl-10" />
        </label>

        {subsQuery.isPending ? (
          <p className="text-sm text-text-muted">{t('platform.subscriptions.loading')}</p>
        ) : subsQuery.isError ? (
          <Banner tone="error">{t('platform.subscriptions.loadError')}</Banner>
        ) : shown.length === 0 ? (
          <p className="rounded-3xl bg-surface-muted px-4 py-10 text-center text-sm text-text-muted">{t('platform.subscriptions.empty')}</p>
        ) : (
          <motion.ul
            key={statusFilter}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3"
          >
            {shown.map((sub) => (
              <SubscriptionCard key={sub.id} sub={sub} onEdit={() => startEdit(sub)} />
            ))}
          </motion.ul>
        )}
      </div>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        maxWidth="2xl"
        title={editing ? t('platform.subscriptions.editHeading', { workspace: editing.workspaceName ?? editing.workspaceId, version: editing.version }) : ''}
      >
        {editing && (
        <form
          onSubmit={handleSubmit}
          className="grid gap-4"
        >
          {notice?.tone === 'error' && <Banner tone="error">{notice.text}</Banner>}

          {staleError && (
            <Banner tone="error">
              <div>{staleError}</div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-2"
                onClick={async () => {
                  const res = await subsQuery.refetch()
                  const fresh = (res.data ?? []).find(
                    (s) => s.workspaceId === editing.workspaceId,
                  )
                  if (fresh) startEdit(fresh)
                }}
              >
                {t('platform.subscriptions.reloadLatest')}
              </Button>
            </Banner>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="plat-sub-plan" label={t('platform.subscriptions.form.planLabel')}>
              <Select id="plat-sub-plan" value={planCode} onChange={(e) => setPlanCode(e.target.value)}>
                {(plansQuery.data ?? []).map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="plat-sub-interval" label={t('platform.subscriptions.form.intervalLabel')}>
              <Select id="plat-sub-interval" value={interval} onChange={(e) => setInterval(e.target.value as BillingInterval)}>
                {BILLING_INTERVALS.map((iv) => (
                  <option key={iv} value={iv}>
                    {t(`enums.intervals.${iv}`, { defaultValue: iv })}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-bold">{t('platform.subscriptions.form.statusLabel')}</legend>
            <div className="flex flex-wrap gap-2">
              {SUBSCRIPTION_STATUSES.map((value) => {
                const { color, icon: Icon } = STATUS_STYLE[value]
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={status === value}
                    onClick={() => setStatus(value)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-bold"
                    style={status === value ? { backgroundColor: color, borderColor: color, color: '#fff' } : { color }}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    {t(`enums.subscriptionStatuses.${value}`, { defaultValue: value })}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <FormField id="plat-sub-seats" label={t('platform.subscriptions.form.seatsLabel')}>
            <div className="flex items-center gap-2">
              <button type="button" className={STEP} aria-label={t('platform.subscriptions.fewer')} disabled={seats <= 1} onClick={() => setSeats((n) => Math.max(1, n - 1))}>
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <Input id="plat-sub-seats" type="number" min={1} value={seats} onChange={(e) => setSeats(Number(e.target.value) || 1)} className="!w-24 text-center" />
              <button type="button" className={STEP} aria-label={t('platform.subscriptions.more')} onClick={() => setSeats((n) => n + 1)}>
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-text-muted">{t('seatsHint')}</p>
          </FormField>

          <FormField
            id="plat-sub-notes"
            label={t('platform.subscriptions.form.notesLabel')}
          >
            <Input
              id="plat-sub-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('platform.subscriptions.form.notesPlaceholder')}
              required
            />
          </FormField>

          <details className="rounded-2xl bg-surface-muted px-4 py-3">
            <summary className="cursor-pointer text-sm font-bold">{t('platform.subscriptions.advanced')}</summary>
            <div className="pt-3">
              <FormField
                id="plat-sub-overrides"
                label={t('platform.subscriptions.form.overridesLabel')}
              >
                <Textarea
                  id="plat-sub-overrides"
                  rows={4}
                  value={overridesJson}
                  onChange={(e) => setOverridesJson(e.target.value)}
                  placeholder={t('platform.subscriptions.form.overridesPlaceholder')}
                />
              </FormField>
            </div>
          </details>

          <div>
            <Button type="submit" disabled={saveMutation.isPending}>
              <Save className="mr-1.5 h-4 w-4" />
              {t('platform.subscriptions.form.saveButton')}
            </Button>
          </div>
        </form>
        )}
      </Dialog>
    </div>
  )
}
