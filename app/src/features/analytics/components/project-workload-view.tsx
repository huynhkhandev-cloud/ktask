import { useQuery } from '@tanstack/react-query'
import { Activity, Gauge, type LucideIcon, Timer, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import { SimpleBarChart, SimpleLineChart } from '../../../shared/ui/simple-charts'
import { analyticsApi, analyticsKeys } from '../api/analytics-api'
import { MemberCard } from './workload-member-card'

export function ProjectWorkloadView() {
  const { t } = useTranslation('analytics')
  const { project, hasPermission, workspaceId } = useProjectContext()
  const canSensitive = hasPermission('AnalyticsSensitiveView')

  const healthQuery = useQuery({
    queryKey: analyticsKeys.projectHealth(workspaceId, project.id),
    queryFn: () => analyticsApi.getProjectHealth(project.id),
    enabled: Boolean(workspaceId),
  })

  const flowQuery = useQuery({
    queryKey: analyticsKeys.flow(workspaceId, project.id),
    queryFn: () => analyticsApi.getFlowMetrics(project.id, 30),
    enabled: Boolean(workspaceId),
  })

  const velocityQuery = useQuery({
    queryKey: analyticsKeys.velocity(workspaceId, project.id),
    queryFn: () => analyticsApi.getVelocity(project.id),
    enabled: Boolean(workspaceId && project.type !== 'Kanban'),
  })

  const trendQuery = useQuery({
    queryKey: analyticsKeys.trend(workspaceId, project.id, 'week'),
    queryFn: () => analyticsApi.getTrend(project.id, 'week'),
    enabled: Boolean(workspaceId),
  })

  const workloadQuery = useQuery({
    queryKey: analyticsKeys.workload(workspaceId, project.id),
    queryFn: () => analyticsApi.getWorkload(project.id),
    enabled: Boolean(workspaceId && canSensitive),
  })

  const health = healthQuery.data
  const flow = flowQuery.data
  // The score is judged in words as well as colour.
  const band = !health ? null : health.score >= 80 ? 'good' : health.score >= 50 ? 'watch' : 'risk'
  const healthColor = band === 'good' ? '#15803d' : band === 'watch' ? '#b45309' : band === 'risk' ? '#dc2626' : '#64748b'
  const healthLabel = band ? t(`workload.health.${band}`) : undefined
  const members = workloadQuery.data ?? []
  const trend = (trendQuery.data ?? []).map((point) => ({ label: point.label, value: point.completedPoints }))
  const velocity = (velocityQuery.data ?? []).map((v) => ({ label: v.sprintName, value: v.completedPoints }))

  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Activity}
          color={healthColor}
          badge={healthLabel}
          meter={health?.score}
          label={t('workload.health.label')}
          value={health ? `${health.score}` : '—'}
          hint={
            health
              ? t('workload.health.hint', {
                  open: health.openCount,
                  overdue: health.overdueCount,
                  blocked: health.blockedCount,
                })
              : undefined
          }
        />
        <StatCard
          icon={Timer}
          color="#2a78d6"
          label={t('workload.cycleTime.label')}
          value={
            flow?.avgCycleTimeDays !== null && flow?.avgCycleTimeDays !== undefined
              ? t('units.daysShort', { value: flow.avgCycleTimeDays })
              : '—'
          }
          hint={
            flow?.avgLeadTimeDays !== null && flow?.avgLeadTimeDays !== undefined
              ? t('workload.cycleTime.leadTimeHint', {
                  days: flow.avgLeadTimeDays,
                })
              : t('workload.cycleTime.noDataHint')
          }
        />
        <StatCard
          icon={Gauge}
          color="#4a3aa7"
          label={t('workload.flowEfficiency.label')}
          value={
            flow?.flowEfficiencyPercent !== null &&
            flow?.flowEfficiencyPercent !== undefined
              ? `${flow.flowEfficiencyPercent}%`
              : '—'
          }
          hint={
            flow
              ? t('workload.flowEfficiency.hint', { count: flow.sampleSize })
              : undefined
          }
        />
        <StatCard
          icon={Zap}
          color="#e8590c"
          label={t('workload.throughput.label')}
          value={flow ? `${flow.throughputPerWeek}` : '—'}
          hint={t('workload.throughput.hint')}
        />
      </div>

      {canSensitive && (
        <section className="grid gap-3 rounded-2xl bg-surface-muted p-3">
          <h2 className="px-1 text-sm font-extrabold">{t('workload.team.heading')}</h2>
          {members.length === 0 ? (
            <p className="px-1 pb-2 text-sm text-text-muted">{t('workload.team.empty')}</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {members.map((member) => (
                <MemberCard key={member.userId} member={member} />
              ))}
            </ul>
          )}
        </section>
      )}

      <div className={`grid gap-3 ${project.type !== 'Kanban' ? 'lg:grid-cols-2' : ''}`}>
        <ChartCard title={t('workload.charts.weeklyTrend')} empty={trend.every((point) => !point.value)}>
          <SimpleLineChart data={trend} />
        </ChartCard>
        {project.type !== 'Kanban' && (
          <ChartCard title={t('workload.charts.sprintVelocity')} empty={velocity.length === 0}>
            <SimpleBarChart data={velocity} unit={t('units.pointsSuffix')} />
          </ChartCard>
        )}
      </div>
    </div>
  )
}

function ChartCard({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  const { t } = useTranslation('analytics')
  return (
    <section className="grid content-start gap-3 rounded-2xl border border-line bg-surface p-4">
      <h2 className="text-sm font-extrabold">{title}</h2>
      {empty ? (
        <p className="grid min-h-40 place-items-center rounded-xl bg-surface-muted px-4 text-center text-sm text-text-muted">
          {t('workload.charts.empty')}
        </p>
      ) : (
        children
      )}
    </section>
  )
}

function StatCard({
  icon: Icon,
  color,
  badge,
  meter,
  label,
  value,
  hint,
}: {
  icon: LucideIcon
  color: string
  badge?: string
  meter?: number
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="grid content-start gap-2 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: color }}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <p className="text-xs font-bold text-text-muted">{label}</p>
      </div>
      <p className="flex items-baseline gap-2 text-3xl font-extrabold tabular-nums">
        {value}
        {badge && <span className="text-xs font-bold">{badge}</span>}
      </p>
      {meter !== undefined && (
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
          <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, meter))}%`, backgroundColor: color }} />
        </div>
      )}
      {hint && <p className="text-xs text-text-muted">{hint}</p>}
    </div>
  )
}
