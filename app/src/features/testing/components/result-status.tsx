import { useTranslation } from 'react-i18next'
import { CASE_STATUSES, STATUS_META } from './status-meta'

export function StatusTile({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? STATUS_META.NotRun!
  const Icon = meta.icon
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: meta.color }} aria-hidden="true">
      <Icon className="size-4" />
    </span>
  )
}

export function StatusBar({ counts }: { counts: Partial<Record<string, number>> }) {
  const total = CASE_STATUSES.reduce((sum, status) => sum + (counts[status] ?? 0), 0)
  return (
    <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
      {total > 0 &&
        CASE_STATUSES.map((status) =>
          counts[status] ? (
            <span key={status} style={{ width: `${(counts[status] / total) * 100}%`, backgroundColor: STATUS_META[status]?.color }} />
          ) : null,
        )}
    </div>
  )
}

/** How the latest results are spread; each chip filters the list. */
export function ResultSummary({
  statuses,
  value,
  onChange,
}: {
  statuses: readonly string[]
  value: string
  onChange: (status: string) => void
}) {
  const { t } = useTranslation('testing')
  const counts: Partial<Record<string, number>> = {}
  for (const status of statuses) counts[status] = (counts[status] ?? 0) + 1

  return (
    <section className="grid gap-2.5 rounded-2xl border border-line bg-surface p-4">
      <h2 className="text-sm font-extrabold">{t('summary.title')}</h2>
      <StatusBar counts={counts} />
      <div role="group" aria-label={t('summary.filterAria')} className="flex flex-wrap gap-1.5">
        {CASE_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={value === status}
            onClick={() => onChange(value === status ? '' : status)}
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${value === status ? 'border-accent bg-surface-muted' : 'border-line hover:border-accent'}`}
          >
            <span className="size-2 rounded-full" style={{ backgroundColor: STATUS_META[status]?.color }} />
            {t(`enums.resultStatuses.${status}`, { defaultValue: status })}
            <span className="tabular-nums text-text-muted">{counts[status] ?? 0}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
