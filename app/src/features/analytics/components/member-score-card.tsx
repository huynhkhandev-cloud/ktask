import type { MemberPerformanceScoreDto } from '@ktask/contracts'
import { useTranslation } from 'react-i18next'
import { Avatar, Badge } from '../../../shared/ui/display'

const STAGE = {
  high: { tone: 'success', color: '#15803d' },
  low: { tone: 'danger', color: '#dc2626' },
  other: { tone: 'warning', color: '#b45309' },
} as const

export function MemberScoreCard({
  row,
  selected,
  onSelect,
}: {
  row: MemberPerformanceScoreDto
  selected: boolean
  onSelect: () => void
}) {
  const { t } = useTranslation('analytics')
  const stage = STAGE[row.stage === 'high' || row.stage === 'low' ? row.stage : 'other']
  const score = row.score ?? 0
  const facts = [
    [t('memberReport.columns.completed'), t('memberReport.completedValue', { items: row.completedItems, points: row.completedPoints })],
    [t('memberReport.columns.reopenPenalty'), String(row.reopenPenalty)],
    [t('memberReport.columns.overdueOpen'), String(row.overdueOpenItems)],
  ] as const

  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={`grid w-full gap-3 rounded-2xl border bg-surface p-4 text-left transition-colors ${selected ? 'border-accent ring-2 ring-accent' : 'border-line hover:border-accent'}`}
      >
        <span className="flex items-center gap-3">
          <Avatar id={row.userId} name={row.displayName} src={row.avatarUrl} size="sm" />
          <span className="grid min-w-0 flex-1 justify-items-start gap-1">
            <span className="max-w-full truncate text-sm font-extrabold">{row.displayName}</span>
            {row.stage ? (
              <Badge tone={stage.tone}>{t(`stages.${row.stage}`, { defaultValue: row.stage })}</Badge>
            ) : (
              <span className="text-xs text-text-muted">{t('memberReport.noScore')}</span>
            )}
          </span>
          {/* Score ring */}
          <span
            className="grid size-14 shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(${stage.color} ${Math.max(0, Math.min(100, score)) * 3.6}deg, var(--surface-muted) 0deg)` }}
          >
            <span className="grid size-11 place-items-center rounded-full bg-white text-sm font-extrabold tabular-nums dark:bg-[#1b2230]">
              {row.score ?? '—'}
            </span>
          </span>
        </span>

        <span className="grid grid-cols-3 gap-2 text-xs">
          {facts.map(([label, value]) => (
            <span key={label} className="grid content-between gap-1 rounded-xl bg-surface-muted px-2.5 py-2">
              <span className="text-text-muted">{label}</span>
              <span className="font-bold tabular-nums">{value}</span>
            </span>
          ))}
        </span>
      </button>
    </li>
  )
}
