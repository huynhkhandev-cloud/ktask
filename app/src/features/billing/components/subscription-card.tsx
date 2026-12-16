import type { SubscriptionViewDto } from '@ktask/contracts'
import { Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Badge } from '../../../shared/ui/display'
import { STATUS_STYLE } from './subscription-status'

export function SubscriptionCard({ sub, onEdit }: { sub: SubscriptionViewDto; onEdit: () => void }) {
  const { t } = useTranslation('billing')
  const { formatDate } = useFormatters()
  const { color, icon: Icon } = STATUS_STYLE[sub.status]
  const name = sub.workspaceName ?? sub.workspaceId
  const status = t(`enums.subscriptionStatuses.${sub.status}`, { defaultValue: sub.status })
  const period =
    sub.status === 'Trialing' && sub.trialEndsAt
      ? t('platform.subscriptions.trialEnd', { date: formatDate(sub.trialEndsAt) })
      : sub.currentPeriodEnd
        ? t('platform.subscriptions.periodEnd', { date: formatDate(sub.currentPeriodEnd) })
        : t('platform.subscriptions.noPeriod')

  return (
    <li className="grid content-start gap-4 rounded-3xl border border-line bg-surface p-5 transition-transform hover:-translate-y-0.5">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${color}22`, color }}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="grid min-w-0 flex-1">
          <p className="truncate text-base font-extrabold">{name}</p>
          <p className="text-xs font-bold" style={{ color }}>{status}</p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${t('platform.common.edit')} ${name}`}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted text-text-muted hover:bg-[#d63a00] hover:text-white"
        >
          <Pencil className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="accent">{sub.plan.code}</Badge>
        <Badge>{t(`enums.intervals.${sub.interval}`, { defaultValue: sub.interval })}</Badge>
        <Badge>{t(`enums.providers.${sub.provider}`, { defaultValue: sub.provider })}</Badge>
        {sub.cancelAtPeriodEnd && <Badge tone="danger">{t('platform.subscriptions.cancelling')}</Badge>}
      </div>

      {sub.usage.length > 0 && (
        <ul className="grid gap-2">
          {sub.usage.map((meter) => (
            <li key={meter.limit} className="grid gap-1">
              <span className="flex justify-between gap-2 text-xs">
                <span className="text-text-muted">{t(`enums.limits.${meter.limit}`, { defaultValue: meter.limit })}</span>
                <span className="font-bold tabular-nums">{meter.used} / {meter.max ?? '∞'}</span>
              </span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${meter.max ? Math.min(100, (meter.used / meter.max) * 100) : 0}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-xs text-text-muted">
        <span>{period}</span>
        <span className="font-bold tabular-nums">{t('platform.subscriptions.seats', { count: sub.seats })}</span>
      </p>
    </li>
  )
}
