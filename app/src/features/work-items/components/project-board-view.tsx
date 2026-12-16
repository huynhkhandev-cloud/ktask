import {
  ALL_WORK_ITEM_TYPES,
  WORK_ITEM_PRIORITIES,
  type WorkItemSummaryDto,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useProjectContext } from '../../projects'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Avatar, Badge, Banner } from '../../../shared/ui/display'
import { Input, Select } from '../../../shared/ui/form-controls'
import { workItemKeys, workItemsApi } from '../api/work-items-api'
import {
  ReopenBadge,
  WorkItemPriorityBadge,
  WorkItemTypeBadge,
} from './work-item-badges'
import { WorkItemFormDialog } from './work-item-form-dialog'

export function ProjectBoardView() {
  const { t, i18n } = useTranslation('workItems')
  const { project, statuses, members, labels, hasPermission, workspaceId } =
    useProjectContext()
  const queryClient = useQueryClient()
  const canWrite = hasPermission('WorkItemWrite')

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [createStatusId, setCreateStatusId] = useState<string | undefined>(undefined)
  const [createOpen, setCreateOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const itemsQuery = useQuery({
    queryKey: workItemKeys.projectList(workspaceId, project.id, { archived: false }),
    queryFn: () =>
      workItemsApi.listByProject(project.id, { archived: false, pageSize: 200 }),
    enabled: Boolean(workspaceId),
  })

  const moveMutation = useMutation({
    mutationFn: ({ id, statusId, order }: { id: string; statusId: string; order: number }) =>
      workItemsApi.move(id, { statusId, order }),
    onSuccess: () => {
      setError(null)
      void queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) })
    },
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, i18n.t)
          : t('board.moveError'),
      ),
  })

  const labelMap = useMemo(() => new Map(labels.map((l) => [l.id, l])), [labels])

  const allItems = useMemo(() => itemsQuery.data?.items ?? [], [itemsQuery.data?.items])
  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return allItems.filter((item) => {
      if (
        needle &&
        !item.title.toLowerCase().includes(needle) &&
        !item.key.toLowerCase().includes(needle)
      ) {
        return false
      }
      if (typeFilter && item.type !== typeFilter) return false
      if (priorityFilter && item.priority !== priorityFilter) return false
      if (assigneeFilter === '__unassigned__' && item.assigneeId !== null) return false
      if (
        assigneeFilter &&
        assigneeFilter !== '__unassigned__' &&
        item.assigneeId !== assigneeFilter
      ) {
        return false
      }
      return true
    })
  }, [allItems, search, typeFilter, priorityFilter, assigneeFilter])

  const columns = useMemo(() => {
    const map = new Map<string, WorkItemSummaryDto[]>()
    for (const st of statuses) map.set(st.id, [])
    for (const item of filteredItems) {
      const bucket = map.get(item.statusId)
      if (bucket) bucket.push(item)
    }
    for (const bucket of map.values()) {
      bucket.sort((a, b) => a.order - b.order)
    }
    return map
  }, [statuses, filteredItems])

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" />
            <Input
              aria-label={t('board.searchAria')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('filters.searchPlaceholder')}
              className="pl-9"
            />
          </div>
          <Select
            aria-label={t('filters.typeAria')}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">{t('filters.allTypes')}</option>
            {ALL_WORK_ITEM_TYPES.map((itemType) => (
              <option key={itemType} value={itemType}>
                {t(`types.${itemType}`, { defaultValue: itemType })}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t('filters.priorityAria')}
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="">{t('filters.allPriorities')}</option>
            {WORK_ITEM_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`priorities.${p}`, { defaultValue: p })}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t('filters.assigneeAria')}
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
          >
            <option value="">{t('filters.allAssignees')}</option>
            <option value="__unassigned__">{t('fields.unassigned')}</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.displayName}
              </option>
            ))}
          </Select>
        </div>

        {canWrite && (
          <Button
            onClick={() => {
              setCreateStatusId(statuses[0]?.id)
              setCreateOpen(true)
            }}
          >
            <Plus className="size-4" />
            {t('actions.newItem')}
          </Button>
        )}
      </div>

      {error && <Banner tone="error">{error}</Banner>}

      {itemsQuery.isPending ? (
        <p className="text-sm text-text-muted">{t('board.loading')}</p>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {statuses.map((st) => {
            const colItems = columns.get(st.id) ?? []
            const overWip = st.wipLimit !== null && colItems.length > st.wipLimit
            return (
              <section
                key={st.id}
                className="flex w-72 shrink-0 flex-col border border-line bg-surface-muted/30"
              >
                <header
                  className={`flex items-center justify-between gap-2 border-b border-line px-3 py-2.5 ${
                    overWip ? 'bg-red-600/10' : 'bg-surface'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2.5 shrink-0"
                      style={{ backgroundColor: st.color }}
                    />
                    <h2 className="text-xs font-semibold tracking-wide uppercase">
                      {st.name}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        overWip ? 'font-bold text-red-600' : 'text-text-muted'
                      }`}
                    >
                      {colItems.length}
                      {st.wipLimit !== null ? ` / ${st.wipLimit}` : ''}
                    </span>
                    {canWrite && (
                      <button
                        type="button"
                        aria-label={t('board.addItemToColumnAria', {
                          name: st.name,
                        })}
                        onClick={() => {
                          setCreateStatusId(st.id)
                          setCreateOpen(true)
                        }}
                        className="grid size-6 place-items-center border border-line bg-surface text-text-muted hover:border-accent hover:text-text"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    )}
                  </div>
                </header>

                <div className="grid gap-2.5 p-2.5">
                  {colItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-text-muted">
                      {t('board.emptyColumn')}
                    </p>
                  ) : (
                    colItems.map((item) => (
                      <article
                        key={item.id}
                        className="grid gap-2 border border-line bg-surface p-3 hover:border-accent"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/projects/${project.id}/work-items/${item.id}`}
                            className="font-mono text-xs font-semibold text-text-muted hover:text-accent"
                          >
                            {item.key}
                          </Link>
                          <div className="flex items-center gap-1">
                            <WorkItemTypeBadge type={item.type} />
                            <WorkItemPriorityBadge priority={item.priority} />
                          </div>
                        </div>

                        <Link
                          to={`/projects/${project.id}/work-items/${item.id}`}
                          className="text-sm font-medium leading-snug hover:text-accent"
                        >
                          {item.title}
                        </Link>

                        {item.labelIds.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {item.labelIds.map((lid) => {
                              const lbl = labelMap.get(lid)
                              if (!lbl) return null
                              return (
                                <span
                                  key={lid}
                                  className="inline-flex items-center gap-1 border border-line px-1.5 py-0.5 text-[11px] text-text-muted"
                                >
                                  <span
                                    className="size-1.5"
                                    style={{ backgroundColor: lbl.color }}
                                  />
                                  {lbl.name}
                                </span>
                              )
                            })}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            {item.storyPoints !== null && (
                              <Badge>
                                {t('pointsShort', { points: item.storyPoints })}
                              </Badge>
                            )}
                            <ReopenBadge count={item.reopenCount} />
                          </div>
                          {item.assigneeId && item.assigneeName && (
                            <Avatar
                              id={item.assigneeId}
                              name={item.assigneeName}
                              src={item.assigneeAvatar}
                              size="sm"
                            />
                          )}
                        </div>

                        {canWrite && (
                          <select
                            aria-label={t('board.moveItemAria', {
                              key: item.key,
                            })}
                            value={item.statusId}
                            onChange={(e) =>
                              moveMutation.mutate({
                                id: item.id,
                                statusId: e.target.value,
                                order: (columns.get(e.target.value)?.length ?? 0),
                              })
                            }
                            className="mt-1 border border-line bg-surface-muted/40 px-2 py-1 text-xs text-text-muted"
                          >
                            {statuses.map((target) => (
                              <option key={target.id} value={target.id}>
                                {t('board.moveToStatus', { status: target.name })}
                              </option>
                            ))}
                          </select>
                        )}
                      </article>
                    ))
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <WorkItemFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultStatusId={createStatusId}
        availableParents={allItems}
      />
    </div>
  )
}
