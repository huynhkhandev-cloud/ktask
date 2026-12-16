import { PERFORMANCE_PERIODS, type PerformancePeriod } from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { Badge, Banner } from '../../../shared/ui/display'
import { analyticsApi, analyticsKeys } from '../api/analytics-api'
import { PerformanceRing } from './performance-ring'
import './score-details.css'

const SLOTS = { onTime: 'score-blue', quality: 'score-aqua', output: 'score-yellow', overdueControl: 'score-violet' } as const
const TONES = { high: 'success', medium: 'warning', low: 'danger' } as const

/** One member's score for their profile: your own, or anyone's for the owner. */
export function MemberScorePanel({ userId }: { userId: string }) {
  const { t } = useTranslation('analytics')
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const [period, setPeriod] = useState<PerformancePeriod>('month')
  const isSelf = user?.id === userId
  const allowed = isSelf || user?.workspaceRole === 'WorkspaceOwner'

  const own = useQuery({
    queryKey: analyticsKeys.myPerf(workspaceId, period),
    queryFn: () => analyticsApi.getMyPerformance(period),
    enabled: Boolean(workspaceId) && isSelf,
  })
  const team = useQuery({
    queryKey: analyticsKeys.allPerf(workspaceId, period),
    queryFn: () => analyticsApi.listAllPerformance(period),
    enabled: Boolean(workspaceId) && allowed && !isSelf,
  })

  if (!allowed || !workspaceId) return null

  const query = isSelf ? own : team
  const data = isSelf ? own.data : team.data?.find((member) => member.userId === userId)

  return (
    <section className="grid gap-4 rounded-3xl border border-line bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold tracking-tight">{t('memberScore.title')}</h2>
        <div className="flex gap-0.5 rounded-full bg-surface-muted p-1">
          {PERFORMANCE_PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${period === value ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'}`}
            >
              {t(`periods.${value}`, { defaultValue: value })}
            </button>
          ))}
        </div>
      </div>

      {query.isPending ? (
        <p className="text-sm text-text-muted">{t('myPerformance.loading')}</p>
      ) : !data ? (
        <Banner tone="error">{t('myPerformance.loadError')}</Banner>
      ) : (
        <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
          <div className="grid justify-items-center gap-2">
            <PerformanceRing score={data.score} className="size-36">
              {data.score === null ? (
                <Sparkles className="size-9 text-accent" aria-label={t('scoreCard.noScore')} />
              ) : (
                <span className="text-5xl font-extrabold tracking-tighter">{data.score}</span>
              )}
            </PerformanceRing>
            {data.stage ? (
              <Badge tone={TONES[data.stage as keyof typeof TONES] ?? 'warning'}>{t(`stages.${data.stage}`, { defaultValue: data.stage })}</Badge>
            ) : (
              <Badge>{t('scoreCard.noScore')}</Badge>
            )}
          </div>

          <div className="grid gap-4">
            <ul className="grid gap-3">
              {data.components.map((c) => (
                <li key={c.key} className={`grid gap-1.5 ${SLOTS[c.key]}`}>
                  <span className="flex justify-between gap-2 text-xs font-bold">
                    <span>{t(`myScore.parts.${c.key}.label`)}</span>
                    <span className="tabular-nums">{c.value ?? '—'}</span>
                  </span>
                  <span className="score-track block h-2.5 overflow-hidden rounded-full" aria-hidden="true">
                    <span className="score-fill block h-full rounded-full" style={{ width: `${c.value ?? 0}%` }} />
                  </span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-wrap gap-x-6 gap-y-1">
              {(
                [
                  [t('memberScore.completed'), data.completedItems],
                  [t('ownerPerformances.open'), data.openItems],
                  [t('ownerPerformances.overdue'), data.overdueOpenItems],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-1.5">
                  <dt className="text-xs text-text-muted">{label}</dt>
                  <dd className="text-sm font-extrabold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </section>
  )
}
