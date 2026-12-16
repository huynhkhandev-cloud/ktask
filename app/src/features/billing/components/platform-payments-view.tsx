import { PAYMENT_TRANSACTION_STATUSES, type PaymentTransactionDto, type PaymentTransactionStatus } from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { Layers, RefreshCw, Search } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { Input } from '../../../shared/ui/form-controls'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { billingApi, billingKeys } from '../api/billing-api'
import { PaymentInspector } from './payment-inspector'
import { OPEN_STATUSES, PAYMENT_STYLE } from './payment-status'

export function PlatformPaymentsView() {
  const { t } = useTranslation('billing')
  const { formatDateTime, formatVnd } = useFormatters()
  const [statusFilter, setStatusFilter] = useState<PaymentTransactionStatus | ''>('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<PaymentTransactionDto | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const paymentsQuery = useQuery({
    queryKey: billingKeys.platformPayments(''),
    queryFn: () => billingApi.platformListPayments(undefined),
  })

  const all = paymentsQuery.data ?? []
  const needle = search.trim().toLowerCase()
  const shown = all.filter(
    (tx) => (!statusFilter || tx.status === statusFilter) && (!needle || `${tx.content} ${tx.paymentCode ?? ''}`.toLowerCase().includes(needle)),
  )
  const statusName = (status: PaymentTransactionStatus) => t(`enums.paymentStatuses.${status}`, { defaultValue: status })
  const filters = [
    { id: '' as const, label: t('platform.payments.all'), icon: Layers, count: all.length },
    ...PAYMENT_TRANSACTION_STATUSES.map((status) => ({
      id: status,
      label: statusName(status),
      icon: PAYMENT_STYLE[status].icon,
      count: all.filter((tx) => tx.status === status).length,
    })),
  ]
  const stats = [
    [t('platform.payments.statsCount'), String(all.length)],
    [t('platform.payments.statsAmount'), formatVnd(all.reduce((sum, tx) => sum + tx.amount, 0))],
    [t('platform.payments.statsAttention'), String(all.filter((tx) => OPEN_STATUSES.includes(tx.status)).length)],
  ]

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[15rem_1fr]">
      <div className="flex min-w-0 flex-col gap-3 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-xl font-extrabold tracking-tight">{t('platform.payments.pageTitle')}</h1>
        <div role="group" aria-label={t('platform.payments.filterAria')} className="flex gap-1 overflow-x-auto lg:grid">
          {filters.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id || 'all'}
              type="button"
              aria-pressed={statusFilter === id}
              onClick={() => setStatusFilter(id)}
              className={`relative isolate flex shrink-0 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs font-bold ${statusFilter === id ? '' : 'hover:bg-surface'}`}
            >
              {statusFilter === id && (
                <motion.span layoutId="platform-payments-filter" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 -z-10 rounded-xl bg-accent-soft" />
              )}
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{label}</span>
              <span className="ml-auto pr-1 text-text-muted tabular-nums">{count}</span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('platform.payments.pageDescription')}</p>
        <Button type="button" size="sm" variant="secondary" className="max-lg:self-start" onClick={() => void paymentsQuery.refetch()}>
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {t('platform.common.refresh')}
        </Button>
      </div>

      <div className="flex min-w-0 flex-col gap-3 p-4 sm:p-5">
        {notice && <Banner tone="success">{notice}</Banner>}

        <dl className="grid grid-cols-3 gap-2">
          {stats.map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-2xl border border-line bg-surface px-3 py-2">
              <dt className="truncate text-[11px] text-text-muted">{label}</dt>
              <dd className="truncate text-lg font-extrabold tracking-tight tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        <label className="relative justify-self-start">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          <Input type="search" aria-label={t('platform.payments.search')} placeholder={t('platform.payments.search')} value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 w-72 !rounded-full !pl-10" />
        </label>

        {paymentsQuery.isPending ? (
          <p className="text-sm text-text-muted">{t('platform.payments.loading')}</p>
        ) : paymentsQuery.isError ? (
          <Banner tone="error">{t('platform.payments.loadError')}</Banner>
        ) : shown.length === 0 ? (
          <p className="rounded-2xl bg-surface-muted px-4 py-8 text-center text-sm text-text-muted">{t('platform.payments.empty')}</p>
        ) : (
          <ul className="grid gap-1.5">
            {shown.map((tx) => {
              const { color, icon: Icon } = PAYMENT_STYLE[tx.status]
              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null)
                      setSelected(tx)
                    }}
                    className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2 text-left hover:border-accent"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: `${color}22`, color }}>
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate text-sm font-bold">{tx.content}</span>
                      <span className="truncate text-[11px] text-text-muted">
                        {formatDateTime(tx.transactionAt)} · {t(`enums.paymentSources.${tx.source}`, { defaultValue: tx.source })}
                        {tx.paymentCode ? ` · ${tx.paymentCode}` : ''}
                      </span>
                    </span>
                    <span className="grid shrink-0 justify-items-end">
                      <span className="text-sm font-extrabold tabular-nums">{formatVnd(tx.amount)}</span>
                      <span className="text-[11px] font-bold" style={{ color }}>{statusName(tx.status)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Dialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        maxWidth="2xl"
        title={selected ? t('platform.payments.inspectorHeading', { id: selected.providerTransactionId, status: statusName(selected.status) }) : ''}
      >
        {selected && (
          <PaymentInspector
            key={selected.id}
            tx={selected}
            onDone={(message) => {
              setSelected(null)
              setNotice(message)
            }}
          />
        )}
      </Dialog>
    </div>
  )
}
