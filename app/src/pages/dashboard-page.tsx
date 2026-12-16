import { healthSchema } from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { CircleCheck, FolderKanban } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../features/auth'
import { projectKeys, projectsApi } from '../features/projects'
import { DashboardWidgetsPanel } from '../features/queries'
import { workItemKeys, workItemsApi } from '../features/work-items'
import { apiFetch } from '../shared/lib/api-client'
import { useFormatters } from '../shared/lib/i18n/use-formatters'
import './dashboard.css'
import { ProjectPanel, StatNote, TaskPanel } from './dashboard-sections'

export function DashboardPage() {
  const { t, i18n } = useTranslation(['shell', 'common'])
  const { formatNumber } = useFormatters()
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const isStakeholder = user?.workspaceRole === 'WorkspaceStakeholder'

  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => healthSchema.parse(await apiFetch('/health')),
    retry: false,
  })

  const projectsQuery = useQuery({
    queryKey: projectKeys.list(workspaceId, 'Active'),
    queryFn: () => projectsApi.list({ status: 'Active', pageSize: 6 }),
    enabled: Boolean(workspaceId),
  })

  const myTasksQuery = useQuery({
    queryKey: workItemKeys.myTasks(workspaceId),
    queryFn: () => workItemsApi.listMyTasks(),
    enabled: Boolean(workspaceId && !isStakeholder),
  })

  const projects = projectsQuery.data?.items ?? []
  const myTasks = myTasksQuery.data ?? []

  const today = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const role = user?.workspaceRole
    ? t(`dashboard.roles.${user.workspaceRole}`, { defaultValue: user.workspaceRole })
    : t('dashboard.guestRole')

  // Vietnamese names end with the given name; that is what people are called.
  const givenName = user?.displayName.trim().split(/\s+/).at(-1) ?? ''

  return (
    <div className="grid gap-6">
      <section className="dash-in flex flex-wrap items-center justify-between gap-8 py-2 lg:py-6">
        <div className="min-w-0 flex-1 basis-96">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <h1 className="lg rounded-full px-3.5 py-1.5">{t('dashboard.title')}</h1>
            <span className="lg rounded-full px-3.5 py-1.5 first-letter:uppercase">{today}</span>
            <span className="lg inline-flex items-center gap-2 rounded-full px-3.5 py-1.5">
              <span aria-hidden="true" className={`size-2 rounded-full ${health.isSuccess ? 'bg-emerald-500' : 'bg-slate-400'}`} />
              {health.isSuccess ? t('dashboard.systemOperational') : t('dashboard.checkingStatus')}
            </span>
          </div>
          <p className="mt-6 text-5xl leading-[1.05] font-extrabold tracking-tighter sm:text-7xl">
            {t('dashboard.greeting', { name: '' }).replace(/\s*,$/, '')}{' '}
            <span className="app-ink capitalize">{givenName.toLocaleLowerCase(i18n.language)}.</span>
          </p>
          <p className="mt-4 text-base font-medium text-text-muted">{t('dashboard.description')}</p>
          <p className="mt-1 text-sm text-text-muted">
            {t('dashboard.workspaceRole')}: <strong className="text-text">{role}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 py-3 lg:pr-6">
          <StatNote
            to="/projects"
            icon={FolderKanban}
            label={t('dashboard.activeProjects')}
            value={formatNumber(projectsQuery.data?.total ?? 0)}
            tilt="-6deg"
            delay="0s"
          />
          {!isStakeholder && (
            <StatNote
              to="/my-tasks"
              icon={CircleCheck}
              label={t('dashboard.assignedToMe')}
              value={formatNumber(myTasks.length)}
              tilt="5deg"
              delay="-2.5s"
            />
          )}
        </div>
      </section>

      <div className={`dash-in grid gap-5 [animation-delay:120ms] ${isStakeholder ? '' : 'xl:grid-cols-[1.7fr_1fr]'}`}>
        {!isStakeholder && <TaskPanel tasks={myTasks} />}
        <ProjectPanel projects={projects} />
      </div>

      <DashboardWidgetsPanel />
    </div>
  )
}
