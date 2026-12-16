import { PERFORMANCE_PERIODS, type PerformancePeriod } from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { useProjectContext } from '../../projects'
import { Banner } from '../../../shared/ui/display'
import { Select } from '../../../shared/ui/form-controls'
import { analyticsApi, analyticsKeys } from '../api/analytics-api'
import { MemberScoreCard } from './member-score-card'

export function ProjectMemberReportView() {
  const { t } = useTranslation('analytics')
  const { formatDateTime } = useFormatters()
  const { project, members, hasPermission, workspaceId } = useProjectContext()
  const [period, setPeriod] = useState<PerformancePeriod>('month')
  const [selectedMemberId, setSelectedMemberId] = useState('')

  const canView = hasPermission('AnalyticsSensitiveView')

  const perfQuery = useQuery({
    queryKey: analyticsKeys.projectMemberPerf(workspaceId, project.id, period),
    queryFn: () => analyticsApi.getProjectMemberPerformance(project.id, period),
    enabled: Boolean(workspaceId && canView),
  })

  const activityQuery = useQuery({
    queryKey: analyticsKeys.memberActivity(
      workspaceId,
      project.id,
      selectedMemberId || undefined,
    ),
    queryFn: () =>
      analyticsApi.getMemberActivity(project.id, selectedMemberId || undefined),
    enabled: Boolean(workspaceId && canView),
  })

  if (!canView) {
    return <Banner tone="warning">{t('memberReport.accessDenied')}</Banner>
  }

  // Best score first; members without a score go last.
  const rows = [...(perfQuery.data ?? [])].sort((x, y) => (y.score ?? -1) - (x.score ?? -1))
  const events = (activityQuery.data ?? []).slice(0, 30)

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t('memberReport.periodAria')} className="flex flex-wrap gap-0.5 rounded-[20px] bg-surface p-1">
          {PERFORMANCE_PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                period === p ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'
              }`}
            >
              {t(`periods.${p}`, { defaultValue: p })}
            </button>
          ))}
        </div>
        <Select
          aria-label={t('memberReport.filterMemberAria')}
          value={selectedMemberId}
          onChange={(e) => setSelectedMemberId(e.target.value)}
          className="ml-auto h-9 !w-auto !rounded-full !px-3.5 !py-0 text-xs font-bold"
        >
          <option value="">{t('memberReport.allMembers')}</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.displayName}
            </option>
          ))}
        </Select>
      </div>

      <section className="grid gap-3 rounded-2xl bg-surface-muted p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <h2 className="text-sm font-extrabold">{t('memberReport.summaryHeading')}</h2>
          <p className="text-xs text-text-muted">{t('memberReport.selectHint')}</p>
        </div>
        {rows.length === 0 ? (
          <p className="px-1 pb-2 text-sm text-text-muted">{t('memberReport.summaryEmpty')}</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((row) => (
              <MemberScoreCard
                key={row.userId}
                row={row}
                selected={selectedMemberId === row.userId}
                onSelect={() => setSelectedMemberId(selectedMemberId === row.userId ? '' : row.userId)}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3 rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-sm font-extrabold">{t('memberReport.activityHeading')}</h2>
        {events.length === 0 ? (
          <p className="rounded-xl bg-surface-muted px-4 py-8 text-center text-sm text-text-muted">{t('memberReport.activityEmpty')}</p>
        ) : (
          <ol className="ml-1.5 grid border-l-2 border-line">
            {events.map((ev) => (
              <li key={ev.id} className="relative flex flex-wrap items-center gap-x-3 gap-y-1 py-2 pl-4 text-xs">
                <span className="absolute top-1/2 -left-[5px] size-2 -translate-y-1/2 rounded-full bg-accent" aria-hidden="true" />
                <Link to={`/projects/${project.id}/work-items/${ev.workItemId}`} className="font-bold text-accent hover:underline">
                  {ev.workItemKey}
                </Link>
                <span className="min-w-0 flex-1 truncate font-medium">{ev.workItemTitle}</span>
                <span className="text-text-muted tabular-nums">{formatDateTime(ev.timestamp)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
