import { FileText, Plug, ShieldCheck, Webhook, Zap } from 'lucide-react'
import { type ComponentType, lazy, Suspense } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router'
import {
  ProjectSettingsPanel,
  ProjectShell,
  useProjectContext,
} from '../features/projects'

function lazyFeature<T extends Record<string, unknown>, P extends object = object>(
  loader: () => Promise<T>,
  exportName: keyof T,
) {
  const Comp = lazy<ComponentType<P>>(() =>
    loader().then((mod) => ({ default: mod[exportName] as ComponentType<P> })),
  )
  return function LazyFeature(props: P) {
    return (
      <Suspense
        fallback={
          <div className="py-8 text-center text-xs text-text-muted">
            Loading…
          </div>
        }
      >
        <Comp {...props} />
      </Suspense>
    )
  }
}

const ProjectQueriesView = lazyFeature(
  () => import('../features/queries'),
  'ProjectQueriesView',
)
const ReportsView = lazyFeature<
  typeof import('../features/queries'),
  Parameters<typeof import('../features/queries').ReportsView>[0]
>(() => import('../features/queries'), 'ReportsView')
const ProjectArchivedView = lazyFeature(
  () => import('../features/work-items'),
  'ProjectArchivedView',
)
const ProjectDependenciesView = lazyFeature(
  () => import('../features/work-items'),
  'ProjectDependenciesView',
)
const ProjectIssuesView = lazyFeature(
  () => import('../features/work-items'),
  'ProjectIssuesView',
)
const WorkItemDetailView = lazyFeature(
  () => import('../features/work-items'),
  'WorkItemDetailView',
)
const WorkItemTemplatesEditor = lazyFeature(
  () => import('../features/work-items'),
  'WorkItemTemplatesEditor',
)
const AiAgentPanel = lazyFeature<
  typeof import('../features/ai'),
  Parameters<typeof import('../features/ai').AiAgentPanel>[0]
>(() => import('../features/ai'), 'AiAgentPanel')
const WorkItemAiAssists = lazyFeature<
  typeof import('../features/ai'),
  Parameters<typeof import('../features/ai').WorkItemAiAssists>[0]
>(() => import('../features/ai'), 'WorkItemAiAssists')

const PlanningBoardView = lazyFeature(
  () => import('../features/planning'),
  'PlanningBoardView',
)
const PlanningBacklogView = lazyFeature(
  () => import('../features/planning'),
  'PlanningBacklogView',
)
const RetrospectivesView = lazyFeature(
  () => import('../features/planning'),
  'RetrospectivesView',
)
const ProjectWikiView = lazyFeature(
  () => import('../features/wiki'),
  'ProjectWikiView',
)
const ProjectTestsView = lazyFeature(
  () => import('../features/testing'),
  'ProjectTestsView',
)
const WorkItemTestCasesPanel = lazyFeature<
  typeof import('../features/testing'),
  Parameters<typeof import('../features/testing').WorkItemTestCasesPanel>[0]
>(() => import('../features/testing'), 'WorkItemTestCasesPanel')
const ProjectWorkloadView = lazyFeature(
  () => import('../features/analytics'),
  'ProjectWorkloadView',
)
const ProjectMemberReportView = lazyFeature(
  () => import('../features/analytics'),
  'ProjectMemberReportView',
)
const MeasurementPanel = lazyFeature<
  typeof import('../features/metrics'),
  Parameters<typeof import('../features/metrics').MeasurementPanel>[0]
>(() => import('../features/metrics'), 'MeasurementPanel')
const ProjectIntegrationsPanel = lazyFeature(
  () => import('../features/integrations'),
  'ProjectIntegrationsPanel',
)
const ProjectWebhooksPanel = lazyFeature(
  () => import('../features/integrations'),
  'ProjectWebhooksPanel',
)
const ProjectAutomationPanel = lazyFeature(
  () => import('../features/integrations'),
  'ProjectAutomationPanel',
)
const WorkItemExternalRefsPanel = lazyFeature<
  typeof import('../features/integrations'),
  Parameters<
    typeof import('../features/integrations').WorkItemExternalRefsPanel
  >[0]
>(() => import('../features/integrations'), 'WorkItemExternalRefsPanel')
const ProjectAuditPanel = lazyFeature(
  () => import('../features/collaboration'),
  'ProjectAuditPanel',
)
const WorkItemCollaborationPanel = lazyFeature<
  typeof import('../features/collaboration'),
  Parameters<
    typeof import('../features/collaboration').WorkItemCollaborationPanel
  >[0]
>(() => import('../features/collaboration'), 'WorkItemCollaborationPanel')

export function ProjectLayoutPage() {
  return <ProjectShell />
}

export function ProjectBoardPage() {
  const { project, hasPermission } = useProjectContext()
  const queryClient = useQueryClient()
  return (
    <div className="grid gap-6">
      <PlanningBoardView />
      {hasPermission('AiAssist') && (
        <div className="grid gap-4 lg:grid-cols-2">
          <AiAgentPanel
            projectId={project.id}
            kind="work-item-draft"
            title="AI Work Item Drafter"
            placeholder="Describe a task, story, or bug to draft…"
            onAccepted={() => void queryClient.invalidateQueries()}
          />
          <AiAgentPanel
            projectId={project.id}
            kind="delivery-risk"
            title="AI Delivery Risk Scanner"
          />
        </div>
      )}
    </div>
  )
}

export function ProjectBacklogPage() {
  const { project, hasPermission } = useProjectContext()
  const queryClient = useQueryClient()
  return (
    <div className="grid gap-6">
      <PlanningBacklogView />
      {hasPermission('AiAssist') && (
        <AiAgentPanel
          projectId={project.id}
          kind="work-item-draft"
          title="AI Backlog Item Drafter"
          placeholder="Describe a backlog item to propose…"
          onAccepted={() => void queryClient.invalidateQueries()}
        />
      )}
    </div>
  )
}

export function ProjectRetrospectivesPage() {
  return <RetrospectivesView />
}

export function ProjectIssuesPage() {
  return <ProjectIssuesView />
}

export function ProjectDependenciesPage() {
  return <ProjectDependenciesView />
}

export function ProjectArchivedPage() {
  return <ProjectArchivedView />
}

export function ProjectQueriesPage() {
  const { project, hasPermission } = useProjectContext()
  const queryClient = useQueryClient()
  return (
    <div className="grid gap-6">
      {hasPermission('AiAssist') && (
        <AiAgentPanel
          projectId={project.id}
          kind="query-builder"
          title="AI Query Builder"
          placeholder="e.g. All high priority bugs overdue this week"
          onAccepted={() => void queryClient.invalidateQueries()}
        />
      )}
      <ProjectQueriesView />
    </div>
  )
}

export function ProjectReportsPage() {
  const { project, hasPermission } = useProjectContext()
  return (
    <ReportsView
      projectId={project.id}
      canManage={hasPermission('ReportManage')}
    />
  )
}

export function ProjectWikiPage() {
  return <ProjectWikiView />
}

export function ProjectTestsPage() {
  return <ProjectTestsView />
}

export function ProjectWorkloadPage() {
  return <ProjectWorkloadView />
}

export function ProjectMemberReportPage() {
  return <ProjectMemberReportView />
}

export function ProjectMetricsPage() {
  const { project, hasPermission } = useProjectContext()
  return (
    <MeasurementPanel
      scope="Project"
      scopeId={project.id}
      canManage={hasPermission('ProjectSettings')}
    />
  )
}

export function ProjectSettingsPage() {
  return (
    <ProjectSettingsPanel
      extraSections={[
        {
          id: 'templates',
          group: 'project',
          icon: FileText,
          permission: 'ProjectSettings',
          content: <WorkItemTemplatesEditor />,
        },
        {
          id: 'integrations',
          group: 'connect',
          icon: Plug,
          permission: 'IntegrationManage',
          content: <ProjectIntegrationsPanel />,
        },
        {
          id: 'webhooks',
          group: 'connect',
          icon: Webhook,
          permission: 'WebhookManage',
          content: <ProjectWebhooksPanel />,
        },
        {
          id: 'automation',
          group: 'connect',
          icon: Zap,
          permission: 'AutomationManage',
          content: <ProjectAutomationPanel />,
        },
        {
          id: 'audit',
          group: 'system',
          icon: ShieldCheck,
          permission: 'AuditRead',
          content: <ProjectAuditPanel />,
        },
      ]}
    />
  )
}

export function WorkItemDetailPage() {
  const { project, hasPermission } = useProjectContext()
  const { workItemId } = useParams<{ workItemId: string }>()
  const queryClient = useQueryClient()
  return (
    <div className="grid gap-6">
      <WorkItemDetailView />
      {workItemId && hasPermission('AiAssist') && (
        <>
          <WorkItemAiAssists projectId={project.id} workItemId={workItemId} />
          <AiAgentPanel
            projectId={project.id}
            kind="epic-breakdown"
            epicId={workItemId}
            title="AI Story Breakdown (Propose Child Stories)"
            placeholder="Optional breakdown guidance…"
            onAccepted={() => void queryClient.invalidateQueries()}
          />
        </>
      )}
      {workItemId && <WorkItemExternalRefsPanel workItemId={workItemId} />}
      {workItemId && <WorkItemTestCasesPanel workItemId={workItemId} />}
      {workItemId && <WorkItemCollaborationPanel workItemId={workItemId} />}
    </div>
  )
}
