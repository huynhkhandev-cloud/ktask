import type { WorkItemLinkType } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import { Banner } from '../../../shared/ui/display'
import { workItemKeys, workItemsApi } from '../api/work-items-api'
import { DependencyGraph, type GraphNode } from './dependency-graph'
import { toEdges } from './dependency-layout'

export function ProjectDependenciesView() {
  const { t } = useTranslation('workItems')
  const { project, workspaceId, hasPermission } = useProjectContext()
  const queryClient = useQueryClient()
  const [type, setType] = useState('')

  const linksQuery = useQuery({
    queryKey: workItemKeys.projectLinks(workspaceId, project.id),
    queryFn: () => workItemsApi.listProjectLinks(project.id),
    enabled: Boolean(workspaceId),
  })

  const itemsQuery = useQuery({
    queryKey: workItemKeys.projectList(workspaceId, project.id, { archived: false }),
    queryFn: () => workItemsApi.listByProject(project.id, { archived: false, pageSize: 200 }),
    enabled: Boolean(workspaceId),
  })

  const linkMutation = useMutation<unknown, Error, { sourceId: string; targetId?: string; linkType?: WorkItemLinkType; removeId?: string }>({
    mutationFn: ({ sourceId, targetId, linkType, removeId }) =>
      removeId
        ? workItemsApi.deleteLink(sourceId, removeId)
        : workItemsApi.addLink(sourceId, { targetId: targetId!, linkType: linkType! }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) }),
  })

  if (linksQuery.isPending) {
    return <p className="text-sm text-text-muted">{t('dependencies.loading')}</p>
  }

  const links = linksQuery.data ?? []
  const items = itemsQuery.data?.items ?? []
  const nodes = new Map<string, GraphNode>(
    links.flatMap((link) => [
      [link.sourceId, { id: link.sourceId, key: link.sourceKey, title: link.sourceTitle }],
      [link.targetId, { id: link.targetId, key: link.targetKey, title: link.targetTitle }],
    ]),
  )
  for (const item of items) nodes.set(item.id, item)

  const types = [...new Set(links.map((link) => link.linkType))]
  const shown = links.filter((link) => !type || link.linkType === type)
  return (
    <div className="grid min-w-0 gap-3">
      {linkMutation.isError && <Banner tone="error">{t('dependencies.linkError')}</Banner>}
      {links.length === 0 && <h2 className="px-1 text-lg font-extrabold">{t('dependencies.emptyTitle')}</h2>}

      {links.length > 0 && (
      <div role="group" aria-label={t('dependencies.filterAria')} className="flex flex-wrap gap-0.5 justify-self-start rounded-[20px] bg-surface p-1">
        {['', ...types].map((value) => (
          <button
            key={value || 'all'}
            type="button"
            aria-pressed={type === value}
            onClick={() => setType(value)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
              type === value ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'
            }`}
          >
            {value ? t(`linkTypes.${value}`, { defaultValue: value }) : t('dependencies.all')}{' '}
            <span className="tabular-nums opacity-70">{value ? links.filter((link) => link.linkType === value).length : links.length}</span>
          </button>
        ))}
      </div>
      )}

      <DependencyGraph
        edges={toEdges(shown)}
        nodes={nodes}
        projectId={project.id}
        canWrite={hasPermission('WorkItemWrite')}
        onConnect={(sourceId, targetId, linkType) => linkMutation.mutate({ sourceId, targetId, linkType })}
        onRemove={(linkId) => {
          const link = links.find((entry) => entry.id === linkId)
          if (link) linkMutation.mutate({ sourceId: link.sourceId, removeId: linkId })
        }}
      />
    </div>
  )
}
