import type { KpiDto, KpiStatus } from '@ktask/contracts'
import { Gauge, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../../shared/ui/display'
import { MetricEmpty } from './metric-empty'
import { formatMetricValue } from './metric-format'

const STATUS: Record<KpiStatus, { tone: 'neutral' | 'success' | 'warning' | 'danger'; color: string }> = {
  NoData: { tone: 'neutral', color: '#94a3b8' },
  OnTrack: { tone: 'success', color: '#15803d' },
  AtRisk: { tone: 'warning', color: '#b45309' },
  OffTrack: { tone: 'danger', color: '#dc2626' },
}

export function KpiList({
  kpis,
  canManage,
  onCreate,
  onDelete,
}: {
  kpis: readonly KpiDto[]
  canManage: boolean
  onCreate: () => void
  onDelete: (id: string) => void
}) {
  const { t } = useTranslation('metrics')

  if (kpis.length === 0) {
    return (
      <MetricEmpty
        icon={Gauge}
        title={t('kpis.empty')}
        hint={t('kpis.emptyHint')}
        actionLabel={canManage ? t('kpis.createFirst') : undefined}
        onAction={onCreate}
      />
    )
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {kpis.map((kpi) => (
        <li
          key={kpi.id}
          className="grid content-start gap-3 rounded-2xl border border-line border-t-4 bg-surface p-4"
          style={{ borderTopColor: STATUS[kpi.status].color }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="grid min-w-0">
              <h3 className="truncate text-sm font-extrabold">{kpi.name}</h3>
              <p className="truncate text-xs text-text-muted">{kpi.metricName}</p>
            </div>
            <Badge tone={STATUS[kpi.status].tone}>{t(`enums.kpiStatuses.${kpi.status}`, { defaultValue: kpi.status })}</Badge>
          </div>
          <p className="text-3xl font-extrabold tabular-nums">{formatMetricValue(t, kpi.currentValue, kpi.unit)}</p>
          <p className="rounded-xl bg-surface-muted px-2.5 py-2 text-xs font-bold tabular-nums">
            {t('kpis.target', {
              operator: kpi.direction === 'Increase' ? '≥' : '≤',
              value: formatMetricValue(t, kpi.targetValue, kpi.unit),
            })}
          </p>
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>{t('kpis.sampleSize', { count: kpi.sampleSize })}</span>
            {canManage && (
              <button type="button" aria-label={t('kpis.deleteAria', { name: kpi.name })} onClick={() => onDelete(kpi.id)} className="grid size-7 place-items-center rounded-full hover:bg-surface-muted hover:text-red-600">
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
