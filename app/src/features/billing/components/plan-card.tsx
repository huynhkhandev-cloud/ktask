import { PLAN_FEATURES, type PlanDto } from '@ktask/contracts'
import { Check, Lock, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Badge } from '../../../shared/ui/display'
import { PlanLimit } from './plan-limit'
import { FAMILY_STYLE, limitKeysOf } from './plan-meta'

const ACTION = 'grid size-7 shrink-0 place-items-center rounded-full text-text-muted hover:bg-surface hover:text-text'

export function PlanCard({ plan, yearly, onEdit, onDelete }: { plan: PlanDto; yearly: boolean; onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation('billing')
  const { formatVnd } = useFormatters()
  const { color, icon: Icon } = FAMILY_STYLE[plan.family]
  const paid = plan.pricingModel === 'PerSeat'
  const saving = plan.seatPriceMonthly ? Math.round((1 - plan.seatPriceYearly / (plan.seatPriceMonthly * 12)) * 100) : 0

  return (
    <li className={`relative isolate grid content-start gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-3.5 transition-transform hover:-translate-y-0.5 ${plan.isArchived ? 'opacity-60' : ''}`}>
      <span aria-hidden="true" className="absolute -top-12 -right-12 -z-10 size-32 rounded-full blur-2xl" style={{ backgroundColor: `${color}40` }} />

      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: color }}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="grid min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-extrabold">
            <span className="truncate">{plan.name}</span>
            {plan.hasSubscribers && <Lock className="size-3 shrink-0 text-amber-600" role="img" aria-label={t('platform.plans.pricingLocked')} />}
          </p>
          <p className="truncate text-[11px] text-text-muted">
            {plan.code} · v{plan.version}
          </p>
        </div>
        <button type="button" className={ACTION} aria-label={`${t('platform.plans.edit')} ${plan.code}`} onClick={onEdit}>
          <Pencil className="size-3.5" aria-hidden="true" />
        </button>
        {!plan.isProtected && (
          <button type="button" className={`${ACTION} hover:!text-red-600`} aria-label={t('platform.plans.deleteAria', { code: plan.code })} onClick={onDelete}>
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid gap-0.5">
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-2xl font-extrabold tracking-tighter tabular-nums">
            {paid ? formatVnd(yearly ? plan.seatPriceYearly : plan.seatPriceMonthly) : t(plan.pricingModel === 'Free' ? 'platform.plans.free' : 'platform.plans.custom')}
          </span>
          {paid && <span className="text-[11px] text-text-muted">{t(yearly ? 'platform.plans.perYear' : 'platform.plans.perMonth')}</span>}
        </p>
        <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-text-muted">
          {t('platform.plans.minUsers', { count: plan.minSeats })}
          {paid && yearly && saving > 0 && <Badge tone="success">{t('platform.plans.save', { percent: saving })}</Badge>}
          {plan.isProtected && <Badge tone="accent">{t('platform.plans.badges.protected')}</Badge>}
          {plan.isArchived && <Badge tone="danger">{t('platform.plans.badges.archived')}</Badge>}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-1.5">
        {limitKeysOf([plan]).map((limit) => (
          <div key={limit} className="flex flex-col-reverse justify-end rounded-xl bg-surface-muted px-2 py-1.5">
            <dt className="text-[10px] leading-tight text-text-muted">{t(`enums.limits.${limit}`, { defaultValue: limit })}</dt>
            <dd className="text-xs font-extrabold break-words tabular-nums">
              <PlanLimit entitlements={plan.entitlements} limit={limit} />
            </dd>
          </div>
        ))}
      </dl>

      <ul className="flex flex-wrap gap-1">
        {PLAN_FEATURES.map((feature) => {
          const on = plan.entitlements.features.includes(feature)
          return (
            <li
              key={feature}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${on ? '' : 'text-text-muted line-through opacity-50'}`}
              style={on ? { backgroundColor: `${color}1f`, color } : undefined}
            >
              {on && <Check className="size-3" aria-hidden="true" />}
              {t(`enums.features.${feature}`, { defaultValue: feature })}
            </li>
          )
        })}
      </ul>
    </li>
  )
}
