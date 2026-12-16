import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { useProjectContext } from '../../projects'
import { Button } from '../../../shared/ui/button'
import { Input } from '../../../shared/ui/form-controls'
import { workItemKeys, workItemsApi } from '../api/work-items-api'
import { WorkItemPriorityBadge, WorkItemTypeBadge } from './work-item-badges'
import { TYPES } from './work-item-meta'

export function ProjectArchivedView() {
  const { t } = useTranslation('workItems')
  const { formatDate } = useFormatters()
  const { project, hasPermission, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const canWrite = hasPermission('WorkItemWrite')

  const archivedQuery = useQuery({
    queryKey: workItemKeys.projectList(workspaceId, project.id, { archived: true }),
    queryFn: () =>
      workItemsApi.listByProject(project.id, { archived: true, pageSize: 200 }),
    enabled: Boolean(workspaceId),
  })

  const unarchiveMutation = useMutation({
    mutationFn: (id: string) => workItemsApi.unarchive(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) }),
  })

  if (archivedQuery.isPending) {
    return <p className="text-sm text-text-muted">{t('archived.loading')}</p>
  }

  const items = archivedQuery.data?.items ?? []

  if (items.length === 0) {
    return (
      <div className="grid justify-items-center gap-3 rounded-2xl bg-surface-muted px-4 py-12 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-surface text-accent">
          <Archive className="size-6" aria-hidden="true" />
        </span>
        <p className="text-sm font-bold">{t('archived.empty')}</p>
        <p className="max-w-sm text-xs text-text-muted">{t('archived.hint')}</p>
        <Link
          to={`/projects/${project.id}/board`}
          className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-xs font-bold hover:border-accent"
        >
          {t('archived.goToBoard')}
        </Link>
      </div>
    )
  }

  const needle = search.trim().toLowerCase()
  const shown = items.filter((item) => !needle || `${item.key} ${item.title}`.toLowerCase().includes(needle))

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          <Input
            type="search"
            aria-label={t('archived.searchAria')}
            placeholder={t('archived.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-64 !rounded-full !pl-10"
          />
        </label>
        <p className="ml-auto text-xs font-bold text-text-muted">{t('archived.count', { count: shown.length })}</p>
      </div>

      <ul className="grid gap-2 rounded-2xl bg-surface-muted p-3">
        {shown.length === 0 && <li className="px-1 py-2 text-sm text-text-muted">{t('archived.noMatch')}</li>}
        {shown.map((item) => {
          const meta = TYPES[item.type]
          const Icon = meta.icon
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl text-white opacity-70" style={{ backgroundColor: meta.color }}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="grid min-w-0 flex-1 gap-1">
                <p className="truncate text-sm font-bold">
                  <span className="mr-2 text-xs text-text-muted">{item.key}</span>
                  <Link to={`/projects/${project.id}/work-items/${item.id}`} className="hover:text-accent">
                    {item.title}
                  </Link>
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <WorkItemTypeBadge type={item.type} />
                  <WorkItemPriorityBadge priority={item.priority} />
                  {item.archivedAt && (
                    <span className="text-xs text-text-muted tabular-nums">
                      {t('archived.archivedAt', { date: formatDate(item.archivedAt) })}
                    </span>
                  )}
                </div>
              </div>
              {canWrite && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={unarchiveMutation.isPending}
                  onClick={() => unarchiveMutation.mutate(item.id)}
                >
                  <ArchiveRestore className="size-3.5" />
                  {t('actions.unarchive')}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
