import type { ObjectiveDto } from '@ktask/contracts'
import { Plus, Target, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { MetricEmpty } from './metric-empty'
import { formatMetricValue } from './metric-format'

const TRASH = 'grid size-7 shrink-0 place-items-center rounded-full text-text-muted hover:bg-surface-muted hover:text-red-600'

export function ObjectiveList({
  objectives,
  canManage,
  onCreate,
  onAddKeyResult,
  onDelete,
  onDeleteKeyResult,
}: {
  objectives: readonly ObjectiveDto[]
  canManage: boolean
  onCreate: () => void
  onAddKeyResult: (objectiveId: string) => void
  onDelete: (id: string) => void
  onDeleteKeyResult: (id: string) => void
}) {
  const { t } = useTranslation('metrics')
  const { formatDate } = useFormatters()

  if (objectives.length === 0) {
    return (
      <MetricEmpty
        icon={Target}
        title={t('okrs.empty')}
        hint={t('okrs.emptyHint')}
        actionLabel={canManage ? t('okrs.createFirst') : undefined}
        onAction={onCreate}
      />
    )
  }

  return (
    <ul className="grid gap-3">
      {objectives.map((objective) => (
        <li key={objective.id} className="grid gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="grid size-14 shrink-0 place-items-center rounded-full"
              style={{ background: `conic-gradient(#e8590c ${Math.round(objective.progress * 360)}deg, var(--surface-muted) 0deg)` }}
            >
              <span className="grid size-11 place-items-center rounded-full bg-white text-xs font-extrabold tabular-nums dark:bg-[#1b2230]">
                {Math.round(objective.progress * 100)}%
              </span>
            </span>
            <div className="grid min-w-0 flex-1">
              <h3 className="text-sm font-extrabold">{objective.title}</h3>
              <p className="text-xs text-text-muted tabular-nums">
                {formatDate(objective.startDate)} → {formatDate(objective.endDate)}
              </p>
              <span className="sr-only">{t('okrs.progressBadge', { percent: Math.round(objective.progress * 100) })}</span>
            </div>
            {canManage && (
              <>
                <Button variant="secondary" size="sm" onClick={() => onAddKeyResult(objective.id)}>
                  <Plus className="size-3.5" />
                  {t('okrs.addKeyResultButton')}
                </Button>
                <button type="button" className={TRASH} aria-label={t('okrs.deleteObjectiveAria', { title: objective.title })} onClick={() => onDelete(objective.id)}>
                  <Trash2 className="size-3.5" />
                </button>
              </>
            )}
          </div>

          <ul className="grid gap-2 rounded-xl bg-surface-muted p-2 text-xs">
            {objective.keyResults.length === 0 && <li className="px-1.5 py-1 text-text-muted">{t('okrs.noKeyResults')}</li>}
            {objective.keyResults.map((kr) => (
              <li key={kr.id} className="grid gap-2 rounded-lg bg-surface px-3 py-2.5">
                <div className="flex items-center gap-3">
                  <div className="grid min-w-0 flex-1">
                    <p className="text-[13px] font-bold">{kr.title}</p>
                    <p className="text-text-muted">
                      {t('okrs.keyResultSummary', {
                        metric: kr.metricName,
                        current: formatMetricValue(t, kr.currentValue, kr.unit),
                        target: formatMetricValue(t, kr.targetValue, kr.unit),
                      })}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums">{Math.round(kr.progress * 100)}%</span>
                  {canManage && (
                    <button type="button" className={TRASH} aria-label={t('okrs.removeKeyResultAria')} onClick={() => onDeleteKeyResult(kr.id)}>
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                  <div className="h-full rounded-full bg-[#e8590c]" style={{ width: `${Math.round(kr.progress * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
