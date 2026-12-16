import type { MetricUnit } from '@ktask/contracts'
import type { TFunction } from 'i18next'

export function formatMetricValue(t: TFunction<'metrics'>, value: number | null, unit: MetricUnit): string {
  if (value === null) return '—'
  if (unit === 'Percentage') return `${value}%`
  if (unit === 'Days') return t('units.daysValue', { value })
  if (unit === 'Hours') return t('units.hoursValue', { value })
  if (unit === 'Minutes') return t('units.minutesValue', { value })
  if (unit === 'Points') return t('units.pointsValue', { value })
  return String(value)
}
