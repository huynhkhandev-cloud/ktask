import type { InvoiceDto, InvoiceStatus } from '@ktask/contracts'
import { ArrowRight, Ban, CircleCheck, Clock, Copy, Hourglass, type LucideIcon, QrCode, Receipt, Rocket, Sparkles } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { formatDate, formatVnd } from '../../../shared/lib/i18n/formatters'
import { Button } from '../../../shared/ui/button'

const STYLE: Record<InvoiceStatus, { color: string; icon: LucideIcon }> = {
  Open: { color: '#d97706', icon: Hourglass },
  Paid: { color: '#15915f', icon: CircleCheck },
  Expired: { color: '#dc2626', icon: Clock },
  Void: { color: '#64748b', icon: Ban },
}

const STEPS = [
  { key: 'stepPick', icon: Rocket },
  { key: 'stepPay', icon: QrCode },
  { key: 'stepDone', icon: Sparkles },
] as const

function EmptyInvoices({ onBrowse }: { onBrowse: () => void }) {
  const { t } = useTranslation('billing')
  const reduce = useReducedMotion()

  return (
    <div className="grid justify-items-center gap-4 rounded-3xl border border-line bg-surface px-4 py-10 text-center">
      <motion.span
        animate={reduce ? undefined : { y: [0, -8, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        className="grid size-20 -rotate-6 place-items-center rounded-3xl bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white shadow-xl"
      >
        <Receipt className="size-10" aria-hidden="true" />
      </motion.span>
      <div className="grid gap-1">
        <p className="text-lg font-extrabold tracking-tight">{t('workspace.invoices.emptyTitle')}</p>
        <p className="max-w-[42ch] text-sm text-text-muted">{t('workspace.invoices.emptyHint')}</p>
      </div>
      <ol className="flex flex-wrap items-center justify-center gap-2">
        {STEPS.map(({ key, icon: Icon }, index) => (
          <li key={key} className="flex items-center gap-2">
            <span className="flex items-center gap-2 rounded-full bg-surface-muted px-3 py-1.5 text-xs font-bold">
              <Icon className="size-3.5 text-accent" aria-hidden="true" />
              {t(`workspace.invoices.${key}`)}
            </span>
            {index < STEPS.length - 1 && <ArrowRight className="size-3.5 text-text-muted" aria-hidden="true" />}
          </li>
        ))}
      </ol>
      <Button type="button" onClick={onBrowse}>
        {t('workspace.invoices.browse')}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Button>
    </div>
  )
}

/** Invoice history: totals on top, one receipt per invoice below. */
export function BillingInvoices({
  invoices,
  onPay,
  onCopy,
  onBrowse,
}: {
  invoices: readonly InvoiceDto[]
  onPay: (id: string) => void
  onCopy: (value: string, label: string) => void
  onBrowse: () => void
}) {
  const { t, i18n } = useTranslation('billing')
  const locale = i18n.language

  if (invoices.length === 0) return <EmptyInvoices onBrowse={onBrowse} />

  const sum = (status: InvoiceStatus) => invoices.filter((inv) => inv.status === status).reduce((total, inv) => total + inv.amount, 0)
  const stats = [
    { label: t('workspace.invoices.paidTotal'), value: formatVnd(sum('Paid'), locale), color: STYLE.Paid.color, icon: STYLE.Paid.icon },
    { label: t('workspace.invoices.waiting'), value: formatVnd(sum('Open'), locale), color: STYLE.Open.color, icon: STYLE.Open.icon },
    { label: t('workspace.invoices.count'), value: String(invoices.length), color: '#2a78d6', icon: Receipt },
  ]

  return (
    <>
      <dl className="grid gap-2 sm:grid-cols-3">
        {stats.map(({ label, value, color, icon: Icon }) => (
          <div key={label} className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `${color}22`, color }}>
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="grid min-w-0">
              <dt className="text-[11px] text-text-muted">{label}</dt>
              <dd className="truncate text-base font-extrabold tabular-nums">{value}</dd>
            </div>
          </div>
        ))}
      </dl>

      <ul className="grid gap-2">
        {invoices.map((inv) => {
          const { color, icon: Icon } = STYLE[inv.status]
          return (
            <li key={inv.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line border-l-4 bg-surface p-3" style={{ borderLeftColor: color }}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `${color}22`, color }}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="grid min-w-44 flex-1 gap-0.5">
                <p className="text-sm font-extrabold">
                  {inv.planSnapshot.name} · {t('workspace.tabs.perUser', { count: inv.seats })} · {t(`enums.intervals.${inv.interval}`, { defaultValue: inv.interval })}
                </p>
                <p className="text-[11px] text-text-muted">
                  <span className="font-mono">{inv.number}</span> · {formatDate(inv.createdAt, locale)}
                </p>
                <button
                  type="button"
                  aria-label={t('workspace.invoices.copyCode', { code: inv.paymentCode })}
                  onClick={() => onCopy(inv.paymentCode, t('workspace.invoices.code'))}
                  className="flex items-center gap-1 justify-self-start font-mono text-[11px] font-bold text-text-muted hover:text-accent"
                >
                  {inv.paymentCode}
                  <Copy className="size-3" aria-hidden="true" />
                </button>
              </div>
              <div className="ml-auto grid justify-items-end gap-0.5">
                <span className="text-base font-extrabold tabular-nums">{formatVnd(inv.amount, locale)}</span>
                <span className="text-[11px] font-bold" style={{ color }}>{t(`enums.invoiceStatuses.${inv.status}`, { defaultValue: inv.status })}</span>
              </div>
              {inv.status === 'Open' && (
                <Button type="button" size="sm" onClick={() => onPay(inv.id)}>
                  <QrCode className="size-3.5" aria-hidden="true" />
                  {t('workspace.invoices.payNow')}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
