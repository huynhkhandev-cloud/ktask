import type { Permission } from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Settings } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useParams } from 'react-router'
import { useSession } from '../../auth'
import { ApiError } from '../../../shared/lib/api-client'
import { Badge, Banner } from '../../../shared/ui/display'
import { projectKeys, projectsApi } from '../api/projects-api'
import { ProjectContext, type ProjectContextValue } from '../context/project-context'
import { ProjectTabs } from './project-tabs'

interface ProjectTab {
  slug: string
  permission?: Permission
  hideOnKanban?: boolean
}

const PROJECT_TABS: readonly ProjectTab[] = [
  { slug: 'board' },
  { slug: 'backlog' },
  { slug: 'issues' },
  { slug: 'dependencies' },
  { slug: 'queries' },
  { slug: 'reports' },
  { slug: 'wiki' },
  { slug: 'tests' },
  { slug: 'workload' },
  { slug: 'member-report', permission: 'AnalyticsSensitiveView' },
  { slug: 'metrics' },
  { slug: 'retrospectives', hideOnKanban: true },
  { slug: 'archived' },
  { slug: 'settings', permission: 'ProjectSettings' },
]

export function ProjectShell() {
  const { t } = useTranslation('projects')
  const { projectId } = useParams<{ projectId: string }>()
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null

  const projectQuery = useQuery({
    queryKey: projectKeys.detail(workspaceId, projectId ?? ''),
    queryFn: () => projectsApi.get(projectId!),
    enabled: Boolean(workspaceId && projectId),
  })

  const membersQuery = useQuery({
    queryKey: projectKeys.members(workspaceId, projectId ?? ''),
    queryFn: () => projectsApi.listMembers(projectId!),
    enabled: Boolean(workspaceId && projectId && projectQuery.data),
  })

  const labelsQuery = useQuery({
    queryKey: projectKeys.labels(workspaceId, projectId ?? ''),
    queryFn: () => projectsApi.listLabels(projectId!),
    enabled: Boolean(workspaceId && projectId && projectQuery.data),
  })

  const workflowsQuery = useQuery({
    queryKey: projectKeys.workflows(workspaceId, projectId ?? ''),
    queryFn: () => projectsApi.listWorkflows(projectId!),
    enabled: Boolean(workspaceId && projectId && projectQuery.data),
  })

  const project = projectQuery.data
  const workflow = useMemo(() => {
    const list = workflowsQuery.data ?? []
    return list.find((w) => w.isDefault) ?? list[0] ?? project?.defaultWorkflow ?? null
  }, [workflowsQuery.data, project?.defaultWorkflow])

  const permissions = useMemo(
    () => new Set<Permission>(project?.myPermissions ?? []),
    [project?.myPermissions],
  )

  const contextValue = useMemo<ProjectContextValue | null>(() => {
    if (!project) return null
    const sortedStatuses = [...(workflow?.statuses ?? [])].sort(
      (a, b) => a.order - b.order,
    )
    return {
      project,
      workflow,
      statuses: sortedStatuses,
      members: membersQuery.data ?? [],
      labels: labelsQuery.data ?? [],
      hasPermission: (p) => permissions.has(p),
      workspaceId,
    }
  }, [project, workflow, membersQuery.data, labelsQuery.data, permissions, workspaceId])

  if (projectQuery.isPending) {
    return <p className="text-sm text-text-muted">{t('shell.loading')}</p>
  }

  if (projectQuery.isError || !contextValue) {
    const message =
      projectQuery.error instanceof ApiError && projectQuery.error.status === 403
        ? t('shell.noAccess')
        : t('shell.notFound')
    return (
      <div className="grid gap-4">
        <Banner tone="error">{message}</Banner>
        <div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 text-sm text-accent hover:underline"
          >
            <ArrowLeft className="size-4" />
            {t('shell.backToProjects')}
          </Link>
        </div>
      </div>
    )
  }

  const visibleTabs = PROJECT_TABS.filter((tab) => {
    if (tab.permission && !contextValue.hasPermission(tab.permission)) return false
    if (tab.hideOnKanban && contextValue.project.type === 'Kanban') return false
    return true
  })

  return (
    <ProjectContext.Provider value={contextValue}>
      <div className="grid min-w-0 gap-4">
        <div className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/projects"
                aria-label={t('shell.allProjectsAria')}
                className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-text-muted transition-colors hover:text-text"
              >
                <ArrowLeft className="size-4" />
              </Link>
              {contextValue.project.iconUrl ? (
                <img src={contextValue.project.iconUrl} alt={contextValue.project.name} className="size-9 shrink-0 rounded-xl object-cover" />
              ) : (
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-xl text-xs font-extrabold text-white"
                  style={{ background: `linear-gradient(135deg, ${contextValue.project.color}, color-mix(in srgb, ${contextValue.project.color} 55%, #111827))` }}
                >
                  {contextValue.project.key.slice(0, 4)}
                </span>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-lg font-extrabold tracking-tight">{contextValue.project.name}</h1>
                  <span className="text-xs font-bold text-text-muted">{contextValue.project.key}</span>
                  <Badge>{t(`enums.types.${contextValue.project.type}`, { defaultValue: contextValue.project.type })}</Badge>
                  <Badge tone={contextValue.project.status === 'Active' ? 'success' : 'neutral'}>
                    {t(`enums.statuses.${contextValue.project.status}`, { defaultValue: contextValue.project.status })}
                  </Badge>
                </div>
                {contextValue.project.description && (
                  <p className="truncate text-xs text-text-muted">{contextValue.project.description}</p>
                )}
              </div>
            </div>

            {contextValue.hasPermission('ProjectSettings') && (
              <Link
                to={`/projects/${contextValue.project.id}/settings`}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-4 text-xs font-bold transition-colors hover:border-accent"
              >
                <Settings className="size-3.5" />
                {t('shell.settingsLink')}
              </Link>
            )}
          </div>

          <ProjectTabs
            projectId={contextValue.project.id}
            slugs={visibleTabs.map((tab) => tab.slug).filter((slug) => slug !== 'settings')}
          />
        </div>

        <Outlet />
      </div>
    </ProjectContext.Provider>
  )
}
