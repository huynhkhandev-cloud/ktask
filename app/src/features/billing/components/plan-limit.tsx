import type { PlanEntitlements } from '@ktask/contracts'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'

/** A limit in words: unlimited, a fixed amount, an amount per user, or both. */
export function PlanLimit({ entitlements, limit }: { entitlements: PlanEntitlements; limit: string }) {
  const { t } = useTranslation('billing')
  const { formatNumber } = useFormatters()
  const base = entitlements.limits[limit]
  const perUser = entitlements.perSeat[limit]

  if (base === null) return t('platform.plans.unlimited')
  const parts = [
    base === undefined ? null : formatNumber(base),
    perUser === undefined ? null : t('platform.plans.each', { value: formatNumber(perUser) }),
  ].filter(Boolean)
  return parts.length ? parts.join(' + ') : '—'
}
