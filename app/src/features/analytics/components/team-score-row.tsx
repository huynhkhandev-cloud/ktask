import type { MemberPerformanceScoreDto } from '@ktask/contracts'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Avatar, Badge } from '../../../shared/ui/display'
import { PerformanceRing } from './performance-ring'
import './score-details.css'

const PART_SLOTS = {
  onTime: 'score-blue',
  quality: 'score-aqua',
  output: 'score-yellow',
  overdueControl: 'score-violet',
} as const

const STAGE_TONES = { high: 'success', medium: 'warning', low: 'danger' } as const

/** One member: ring, name and a bar per part; opens to show the figures. */
export function TeamScoreRow({ data, rank }: { data: MemberPerformanceScoreDto; rank: number | null }) {
  const { t } = useTranslation('analytics')
  const [open, setOpen] = useState(false)
  const facts = [
    ['done', data.completedItems],
    ['points', data.completedPoints],
    ['open', data.openItems],
    ['overdue', data.overdueOpenItems],
    ['reopen', data.reopenPenalty],
  ] as const

  return (
    <li className="rounded-3xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-4 p-4">
        <span className="w-6 text-center text-sm font-extrabold text-text-muted tabular-nums">{rank ?? '–'}</span>
        <PerformanceRing score={data.score} className="size-14">
          <span className="text-sm font-extrabold tabular-nums">{data.score ?? '—'}</span>
        </PerformanceRing>
        <Link to={`/users/${data.userId}`} className="flex min-w-40 flex-1 items-center gap-3 hover:text-accent">
          <Avatar id={data.userId} name={data.displayName} src={data.avatarUrl} size="sm" />
          <span className="grid min-w-0 justify-items-start gap-1">
            <span className="max-w-full truncate text-sm font-extrabold">{data.displayName}</span>
            {data.stage ? (
              <Badge tone={STAGE_TONES[data.stage as keyof typeof STAGE_TONES] ?? 'warning'}>
                {t(`stages.${data.stage}`, { defaultValue: data.stage })}
              </Badge>
            ) : (
              <Badge>{t('scoreCard.noScore')}</Badge>
            )}
          </span>
        </Link>
        <div className="grid w-full grid-cols-4 gap-2 sm:w-64" aria-hidden="true">
          {data.components.map((c) => (
            <span key={c.key} className={`score-track h-2 overflow-hidden rounded-full ${PART_SLOTS[c.key]}`} title={`${t(`myScore.parts.${c.key}.label`)}: ${c.value ?? '—'}`}>
              <span className="score-fill block h-full rounded-full" style={{ width: `${c.value ?? 0}%` }} />
            </span>
          ))}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-label={data.displayName}
          onClick={() => setOpen((value) => !value)}
          className="ml-auto grid size-9 place-items-center rounded-full text-text-muted hover:bg-surface-muted"
        >
          <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {open && (
        <div className="grid gap-3 border-t border-line p-4">
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {data.components.map((c) => (
              <li key={c.key} className={`flex items-center gap-3 rounded-2xl bg-surface-muted p-3 ${PART_SLOTS[c.key]}`}>
                <span className="score-tile grid size-11 shrink-0 place-items-center rounded-2xl text-sm font-extrabold tabular-nums">{c.value ?? '—'}</span>
                <span className="grid">
                  <span className="text-xs font-extrabold">{t(`myScore.parts.${c.key}.label`)}</span>
                  <span className="text-xs text-text-muted">{t('scoreCard.weight', { weight: c.weight })}</span>
                </span>
              </li>
            ))}
          </ul>
          <dl className="flex flex-wrap gap-x-6 gap-y-1">
            {facts.map(([key, value]) => (
              <div key={key} className="flex items-baseline gap-1.5">
                <dt className="text-xs text-text-muted">{t(`ownerPerformances.${key}`)}</dt>
                <dd className="text-sm font-extrabold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </li>
  )
}
