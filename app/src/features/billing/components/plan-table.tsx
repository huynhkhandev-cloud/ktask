import { PLAN_FEATURES, type PlanDto } from '@ktask/contracts'
import { Check, Lock, Minus, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Badge } from '../../../shared/ui/display'
import { PlanLimit } from './plan-limit'
import { FAMILY_STYLE, limitKeysOf } from './plan-meta'

const ACTION = 'grid size-7 place-items-center rounded-full text-text-muted hover:bg-surface-muted hover:text-text'
const ROW_HEAD = 'px-3 py-2 text-left text-xs font-bold text-text-muted'

interface PlanTableProps {
  plans: readonly PlanDto[]
  yearly: boolean
  onEdit: (plan: PlanDto) => void
  onDelete: (plan: PlanDto) => void
}

function PlanHead({ plan, yearly, onEdit, onDelete }: Omit<PlanTableProps, 'plans'> & { plan: PlanDto }) {
  const { t } = useTranslation('billing')
  const { formatVnd } = useFormatters()
  const { color, icon: Icon } = FAMILY_STYLE[plan.family]
  const paid = plan.pricingModel === 'PerSeat'
  const saving = plan.seatPriceMonthly ? Math.round((1 - plan.seatPriceYearly / (plan.seatPriceMonthly * 12)) * 100) : 0

  return (
    <th scope="col" className={`min-w-32 p-3 align-top font-normal ${plan.isArchived ? 'opacity-60' : ''}`} style={{ boxShadow: `inset 0 3px 0 ${color}`, backgroundColor: `${color}12` }}>
      <div className="grid justify-items-center gap-1 text-center">
        <span className="flex items-center gap-1.5 text-sm font-extrabold" style={{ color }}>
          <Icon className="size-4" aria-hidden="true" />
          {plan.name}
          {plan.hasSubscribers && <Lock className="size-3" role="img" aria-label={t('platform.plans.pricingLocked')} />}
        </span>
        <span className="text-xl font-extrabold tracking-tight whitespace-nowrap tabular-nums">
          {paid ? formatVnd(yearly ? plan.seatPriceYearly : plan.seatPriceMonthly) : t(plan.pricingModel === 'Free' ? 'platform.plans.free' : 'platform.plans.custom')}
        </span>
        <span className="min-h-4 text-[11px] text-text-muted">{paid && t(yearly ? 'platform.plans.perYear' : 'platform.plans.perMonth')}</span>
        <span className="text-[11px] font-bold text-text-muted">{t('platform.plans.minUsers', { count: plan.minSeats })}</span>
        <span className="flex min-h-5 flex-wrap justify-center gap-1">
          {paid && yearly && saving > 0 && <Badge tone="success">{t('platform.plans.save', { percent: saving })}</Badge>}
          {plan.isArchived && <Badge tone="danger">{t('platform.plans.badges.archived')}</Badge>}
        </span>
        <span className="flex gap-1">
          <button type="button" className={ACTION} aria-label={`${t('platform.plans.edit')} ${plan.code}`} title={`${plan.code} · v${plan.version}`} onClick={() => onEdit(plan)}>
            <Pencil className="size-3.5" aria-hidden="true" />
          </button>
          {!plan.isProtected && (
            <button type="button" className={`${ACTION} hover:!text-red-600`} aria-label={t('platform.plans.deleteAria', { code: plan.code })} onClick={() => onDelete(plan)}>
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </span>
      </div>
    </th>
  )
}

/** One compact price list: a column per plan, a row per limit and feature. */
export function PlanTable({ plans, ...actions }: PlanTableProps) {
  const { t } = useTranslation('billing')

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={`${ROW_HEAD} align-bottom`}>{t('platform.plans.feature')}</th>
            {plans.map((plan) => (
              <PlanHead key={plan.code} plan={plan} {...actions} />
            ))}
          </tr>
        </thead>
        <tbody>
          {limitKeysOf(plans).map((limit) => (
            <tr key={limit} className="border-t border-line hover:bg-surface-muted">
              <th scope="row" className={ROW_HEAD}>{t(`enums.limits.${limit}`, { defaultValue: limit })}</th>
              {plans.map((plan) => (
                <td key={plan.code} className="px-3 py-2 text-center text-xs font-extrabold tabular-nums">
                  <PlanLimit entitlements={plan.entitlements} limit={limit} />
                </td>
              ))}
            </tr>
          ))}
          {PLAN_FEATURES.map((feature) => (
            <tr key={feature} className="border-t border-line hover:bg-surface-muted">
              <th scope="row" className={ROW_HEAD}>{t(`enums.features.${feature}`, { defaultValue: feature })}</th>
              {plans.map((plan) => {
                const on = plan.entitlements.features.includes(feature)
                return (
                  <td key={plan.code} className="px-3 py-2">
                    <span role="img" aria-label={t(on ? 'platform.plans.included' : 'platform.plans.excluded')} className="flex justify-center">
                      {on ? <Check className="size-4" style={{ color: FAMILY_STYLE[plan.family].color }} /> : <Minus className="size-4 text-text-muted opacity-40" />}
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
