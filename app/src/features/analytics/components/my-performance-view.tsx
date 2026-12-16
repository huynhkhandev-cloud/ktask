import { type MemberPerformanceScoreDto, PERFORMANCE_PERIODS, type PerformancePeriod } from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Download } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { downloadExcel } from '../../../shared/lib/export-spreadsheet'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { analyticsApi, analyticsKeys } from '../api/analytics-api'
import { ScoreDetails } from './score-details'

function exportScore(data: MemberPerformanceScoreDto, period: PerformancePeriod, headers: string[]) {
  downloadExcel(
    `my-performance-${period}`,
    'MyPerformance',
    headers,
    data.components.map((c) => [c.label, c.value !== null ? c.value : '—', c.weight, c.explanation]),
  )
}

export function MyPerformanceView() {
  const { t } = useTranslation('analytics')
  const { formatDate } = useFormatters()
  const { user } = useSession()
  const reduce = useReducedMotion()
  const workspaceId = user?.currentWorkspaceId ?? null
  const [period, setPeriod] = useState<PerformancePeriod>('month')

  const query = useQuery({
    queryKey: analyticsKeys.myPerf(workspaceId, period),
    queryFn: () => analyticsApi.getMyPerformance(period),
    enabled: Boolean(workspaceId),
  })
  const data = query.data
  const periodName = (value: PerformancePeriod) => t(`periods.${value}`, { defaultValue: value })

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
      <div className="flex min-w-0 flex-col gap-4 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-2xl font-extrabold tracking-tight">{t('myPerformance.title')}</h1>
        <div className="flex gap-1 overflow-x-auto lg:grid">
          {PERFORMANCE_PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
              className={`relative isolate flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm font-bold ${period === value ? '' : 'hover:bg-surface'}`}
            >
              {period === value && (
                <motion.span
                  layoutId="performance-period"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 -z-10 rounded-2xl bg-accent-soft"
                />
              )}
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <CalendarDays className="size-4" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{periodName(value)}</span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('myPerformance.description')}</p>
        <Button
          variant="secondary"
          size="sm"
          className="max-lg:self-start"
          disabled={!data}
          onClick={() =>
            data &&
            exportScore(data, period, [
              t('export.component'),
              t('export.value'),
              t('export.weight'),
              t('export.explanation'),
            ])
          }
        >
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
          {data && (
            <p className="text-sm font-medium text-text-muted">
              {formatDate(data.periodStart)} → {formatDate(data.periodEnd)} ({data.timezone})
            </p>
          )}
        </div>
        {query.isPending ? (
          <p className="text-sm text-text-muted">{t('myPerformance.loading')}</p>
        ) : data ? (
          <ScoreDetails data={data} />
        ) : (
          <Banner tone="error">{t('myPerformance.loadError')}</Banner>
        )}
      </motion.div>
    </div>
  )
}
