import { type MemberPerformanceScoreDto, PERFORMANCE_PERIODS, type PerformancePeriod } from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Crown, Download, Sparkles } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useSession } from '../../auth'
import { downloadExcel } from '../../../shared/lib/export-spreadsheet'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Avatar, Banner } from '../../../shared/ui/display'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { analyticsApi, analyticsKeys } from '../api/analytics-api'
import { PerformanceRing } from './performance-ring'
import { TeamScoreRow } from './team-score-row'

const FILTERS = ['all', 'high', 'medium', 'low', 'unscored'] as const
type Filter = (typeof FILTERS)[number]

/** Second, first, third: the leader stands in the middle. */
const PODIUM = [
  { place: 1, color: '#94a3b8', height: 'h-16' },
  { place: 0, color: '#f59e0b', height: 'h-24' },
  { place: 2, color: '#c2713a', height: 'h-12' },
] as const

const matches = (member: MemberPerformanceScoreDto, filter: Filter) =>
  filter === 'all' || (filter === 'unscored' ? member.stage === null : member.stage === filter)

function Summary({ members }: { members: readonly MemberPerformanceScoreDto[] }) {
  const { t } = useTranslation('analytics')
  const reduce = useReducedMotion()
  const scored = members.filter((member) => member.score !== null)
  const average = scored.length ? Math.round(scored.reduce((sum, member) => sum + (member.score ?? 0), 0) / scored.length) : null

  return (
    <section className="grid items-center gap-6 rounded-3xl border border-line bg-surface p-5 sm:p-7 xl:grid-cols-[auto_1fr]">
      <div className="flex items-center gap-5">
        <PerformanceRing score={average} className="size-36">
          {average === null ? <Sparkles className="size-9 text-accent" aria-hidden="true" /> : <span className="text-5xl font-extrabold tracking-tighter">{average}</span>}
        </PerformanceRing>
        <div className="grid gap-1">
          <p className="text-sm font-extrabold">{t('ownerPerformances.average')}</p>
          <p className="text-xs text-text-muted">{t('ownerPerformances.scored', { scored: scored.length, total: members.length })}</p>
        </div>
      </div>

      {scored.length === 0 ? (
        <div className="grid gap-1">
          <p className="text-2xl font-extrabold tracking-tight">{t('ownerPerformances.emptyTitle')}</p>
          <p className="max-w-[48ch] text-sm text-text-muted">{t('ownerPerformances.emptyHint')}</p>
        </div>
      ) : (
        <ol aria-label={t('ownerPerformances.podium')} className="grid grid-cols-3 items-end gap-3">
          {PODIUM.map(({ place, color, height }) => {
            const member = scored[place]
            if (!member) return <li key={place} aria-hidden="true" />
            return (
              <li key={member.userId} className="grid min-w-0 justify-items-center gap-2">
                {place === 0 && <Crown className="size-6" style={{ color }} aria-hidden="true" />}
                <Link to={`/users/${member.userId}`} className="grid max-w-full justify-items-center gap-1 hover:text-accent">
                  <Avatar id={member.userId} name={member.displayName} src={member.avatarUrl} size="md" />
                  <span className="max-w-full truncate text-xs font-extrabold">{member.displayName}</span>
                </Link>
                <motion.div
                  initial={reduce ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: place * 0.12, type: 'spring', stiffness: 220, damping: 22 }}
                  className={`grid w-full origin-bottom place-content-center rounded-t-2xl text-center ${height}`}
                  style={{ backgroundColor: `${color}2e`, borderTop: `4px solid ${color}` }}
                >
                  <span className="text-2xl font-extrabold tabular-nums">{member.score}</span>
                </motion.div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

export function OwnerPerformancesView() {
  const { t } = useTranslation('analytics')
  const { formatDate } = useFormatters()
  const { user } = useSession()
  const reduce = useReducedMotion()
  const workspaceId = user?.currentWorkspaceId ?? null
  const [period, setPeriod] = useState<PerformancePeriod>('month')
  const [filter, setFilter] = useState<Filter>('all')

  const query = useQuery({
    queryKey: analyticsKeys.allPerf(workspaceId, period),
    queryFn: () => analyticsApi.listAllPerformance(period),
    enabled: Boolean(workspaceId),
  })
  const members = [...(query.data ?? [])].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
  const shown = members.filter((member) => matches(member, filter))
  const first = members[0]
  const periodName = (value: PerformancePeriod) => t(`periods.${value}`, { defaultValue: value })

  function exportAll() {
    downloadExcel(
      `workspace-performance-${period}`,
      'Performances',
      [
        t('export.member'),
        t('export.score'),
        t('export.stage'),
        t('export.completedItems'),
        t('export.completedPoints'),
        t('export.reopenPenalty'),
        t('export.overdueOpen'),
      ],
      members.map((d) => [
        d.displayName,
        d.score !== null ? d.score : '—',
        d.stage ? t(`stages.${d.stage}`, { defaultValue: d.stage }) : '—',
        d.completedItems,
        d.completedPoints,
        d.reopenPenalty,
        d.overdueOpenItems,
      ]),
    )
  }

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
      <div className="flex min-w-0 flex-col gap-4 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-2xl font-extrabold tracking-tight">{t('ownerPerformances.title')}</h1>
        <div role="group" aria-label={t('ownerPerformances.views')} className="flex gap-1 overflow-x-auto lg:grid">
          {PERFORMANCE_PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
              className={`relative isolate flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm font-bold ${period === value ? '' : 'hover:bg-surface'}`}
            >
              {period === value && (
                <motion.span layoutId="team-performance-period" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 -z-10 rounded-2xl bg-accent-soft" />
              )}
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <CalendarDays className="size-4" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{periodName(value)}</span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('ownerPerformances.description')}</p>
        <Button variant="secondary" size="sm" className="max-lg:self-start" disabled={members.length === 0} onClick={exportAll}>
          <Download className="size-3.5" aria-hidden="true" />
          {t('actions.exportExcel')}
        </Button>
      </div>

      <motion.div
        key={period}
        initial={reduce ? false : { opacity: 0, x: 28 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex min-w-0 flex-col gap-5 p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-3xl font-extrabold tracking-tighter">{periodName(period)}</h2>
          {first && (
            <p className="text-sm font-medium text-text-muted">
              {formatDate(first.periodStart)} → {formatDate(first.periodEnd)} ({first.timezone})
            </p>
          )}
        </div>

        {query.isPending ? (
          <p className="text-sm text-text-muted">{t('ownerPerformances.loading')}</p>
        ) : query.isError ? (
          <Banner tone="error">{t('myPerformance.loadError')}</Banner>
        ) : (
          <>
            <Summary members={members} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold">{t('ownerPerformances.ranking')}</h3>
              <div className="flex flex-wrap gap-0.5 rounded-[20px] bg-surface p-1">
                {FILTERS.map((value) => {
                  const count = members.filter((member) => matches(member, value)).length
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={filter === value}
                      onClick={() => setFilter(value)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${filter === value ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'}`}
                    >
                      {value === 'all' || value === 'unscored' ? t(`ownerPerformances.${value}`) : t(`stages.${value}`)}{' '}
                      <span className="tabular-nums opacity-70">{count}</span>
                    </button>
                  )
                })}
              </div>
            </div>
            {shown.length === 0 ? (
              <p className="rounded-3xl bg-surface-muted px-4 py-10 text-center text-sm text-text-muted">{t('ownerPerformances.noMatch')}</p>
            ) : (
              <ul className="grid gap-3">
                {shown.map((member) => (
                  <TeamScoreRow key={member.userId} data={member} rank={member.score === null ? null : members.indexOf(member) + 1} />
                ))}
              </ul>
            )}
          </>
        )}
      </motion.div>
    </div>
  )
}
