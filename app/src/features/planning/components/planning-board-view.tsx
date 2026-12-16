import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  ALL_WORK_ITEM_TYPES,
  type PagedWorkItemsResponse,
  WORK_ITEM_PRIORITIES,
  type WorkItemSummaryDto,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Flame, Plus, Search, SlidersHorizontal, Users } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectPresence } from '../../notifications'
import { useProjectContext } from '../../projects'
import {
  WorkItemFormDialog,
  workItemKeys,
  workItemsApi,
} from '../../work-items'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Avatar, Banner } from '../../../shared/ui/display'
import { Input, Select } from '../../../shared/ui/form-controls'
import { planningApi, planningKeys } from '../api/planning-api'
import { BoardCard } from './board-card'
import { GroupBySelect } from './group-by-select'
import { GroupHeader } from './group-header'
import { groupItems, type ItemGroup, useGroupMode } from '../lib/grouping'

export function PlanningBoardView() {
  const { t, i18n } = useTranslation('planning')
  const { project, statuses, members, labels, hasPermission, workspaceId } =
    useProjectContext()
  const queryClient = useQueryClient()
  const canWrite = hasPermission('WorkItemWrite')
  const isKanban = project.type === 'Kanban'
  const presence = useProjectPresence(project.id, workspaceId)

  const [search, setSearch] = useState('')
  const [groupMode, setGroupMode] = useGroupMode('board', project.id)
  const [closedLanes, setClosedLanes] = useState<ReadonlySet<string>>(() => new Set())
  const [typeFilter, setTypeFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [labelFilter, setLabelFilter] = useState('')
  const [sprintFilter, setSprintFilter] = useState('__all__')
  const [urgentLaneOnly, setUrgentLaneOnly] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [createStatusId, setCreateStatusId] = useState<string | undefined>(undefined)
  const [createOpen, setCreateOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  )

  const listKey = workItemKeys.projectList(workspaceId, project.id, {
    archived: false,
  })

  const itemsQuery = useQuery({
    queryKey: listKey,
    queryFn: () =>
      workItemsApi.listByProject(project.id, { archived: false, pageSize: 200 }),
    enabled: Boolean(workspaceId),
  })

  const sprintsQuery = useQuery({
    queryKey: planningKeys.sprints(workspaceId, project.id),
    queryFn: () => planningApi.listSprints(project.id),
    enabled: Boolean(workspaceId && !isKanban),
  })

  const moveMutation = useMutation({
    mutationFn: ({
      id,
      statusId,
      order,
    }: {
      id: string
      statusId: string
      order: number
    }) => workItemsApi.move(id, { statusId, order }),
    onMutate: async ({ id, statusId, order }) => {
      setError(null)
      await queryClient.cancelQueries({ queryKey: listKey })
      const previous = queryClient.getQueryData<PagedWorkItemsResponse>(listKey)
      if (previous) {
        queryClient.setQueryData<PagedWorkItemsResponse>(listKey, {
          ...previous,
          items: previous.items.map((item) =>
            item.id === id ? { ...item, statusId, order } : item,
          ),
        })
      }
      return { previous }
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(listKey, ctx.previous)
      }
      setError(
        err instanceof ApiError
          ? translateApiError(err, i18n.t)
          : t('board.moveError'),
      )
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) })
    },
  })

  const assignMutation = useMutation({
    mutationFn: ({ id, assigneeId }: { id: string; assigneeId: string | null }) =>
      workItemsApi.update(id, { assigneeId }),
    onMutate: () => setError(null),
    onError: (err) =>
      setError(err instanceof ApiError ? translateApiError(err, i18n.t) : t('board.assignError')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) }),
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
      if (labelFilter && !item.labelIds.includes(labelFilter)) return false
      if (assigneeFilter === '__unassigned__' && item.assigneeId !== null) return false
      if (
        assigneeFilter &&
        assigneeFilter !== '__unassigned__' &&
        item.assigneeId !== assigneeFilter
      ) {
        return false
      }
      if (sprintFilter === '__backlog__' && item.sprintId !== null) return false
      if (
        sprintFilter !== '__all__' &&
        sprintFilter !== '__backlog__' &&
        item.sprintId !== sprintFilter
      ) {
        return false
      }
      if (urgentLaneOnly && item.priority !== 'Critical') return false
      return true
    })
  }, [
    allItems,
    search,
    typeFilter,
    priorityFilter,
    labelFilter,
    assigneeFilter,
    sprintFilter,
    urgentLaneOnly,
  ])

  const columns = useMemo(() => {
    const map = new Map<string, WorkItemSummaryDto[]>()
    for (const st of statuses) map.set(st.id, [])
    for (const item of filteredItems) {
      const bucket = map.get(item.statusId)
      if (bucket) bucket.push(item)
    }
    for (const bucket of map.values()) bucket.sort((a, b) => a.order - b.order)
    return map
  }, [statuses, filteredItems])

  const lanes = useMemo(
    () =>
      groupItems(filteredItems, groupMode, {
        allItems,
        statuses,
        members,
        typeLabel: (type) => t(`workItemTypes.${type}`, { defaultValue: type }),
        priorityLabel: (priority) => t(`priorities.${priority}`, { defaultValue: priority }),
      }),
    [filteredItems, groupMode, allItems, statuses, members, t],
  )

  function toggleLane(key: string) {
    setClosedLanes((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const renderCard = (item: WorkItemSummaryDto) => (
    <BoardCard
      key={item.id}
      parentKey={allItems.find((other) => other.id === item.parentId)?.key}
      sprintName={sprintsQuery.data?.find((sprint) => sprint.id === item.sprintId)?.name}
      item={item}
      projectId={project.id}
      canWrite={canWrite}
      labelMap={labelMap}
      statuses={statuses}
      members={members}
      onAssign={(assigneeId) => assignMutation.mutate({ id: item.id, assigneeId })}
      onSelectMove={(statusId) =>
        moveMutation.mutate({
          id: item.id,
          statusId,
          order: columns.get(statusId)?.length ?? 0,
        })
      }
    />
  )

  const activeFilters = [
    typeFilter,
    priorityFilter,
    assigneeFilter,
    labelFilter,
    sprintFilter !== '__all__',
    urgentLaneOnly,
  ].filter(Boolean).length

  function clearFilters() {
    setTypeFilter('')
    setPriorityFilter('')
    setAssigneeFilter('')
    setLabelFilter('')
    setSprintFilter('__all__')
    setUrgentLaneOnly(false)
  }

  const dragged = allItems.find((item) => item.id === draggingId)

  function handleDragEnd(event: DragEndEvent) {
    setDraggingId(null)
    if (!canWrite || !event.over) return
    const itemId = String(event.active.id)
    const targetStatusId = statusIdOfDroppable(String(event.over.id))
    const item = allItems.find((i) => i.id === itemId)
    if (!item || item.statusId === targetStatusId) return
    const nextOrder = columns.get(targetStatusId)?.length ?? 0
    moveMutation.mutate({ id: itemId, statusId: targetStatusId, order: nextOrder })
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64 max-sm:w-full">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-text-muted" />
            <Input
              aria-label={t('board.searchAria')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('board.searchPlaceholder')}
              className="h-9 !rounded-full !pl-10"
            />
          </div>
        <button
          type="button"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((open) => !open)}
          className="flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-xs font-bold hover:border-accent"
        >
          <SlidersHorizontal className="size-3.5" aria-hidden="true" />
          {t('board.filters')}
          {activeFilters > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-[#d63a00] text-[11px] text-white">{activeFilters}</span>
          )}
        </button>
        <GroupBySelect value={groupMode} onChange={setGroupMode} exclude={['status']} />
        <div className="ml-auto flex items-center gap-2">
          {presence.length > 0 && (
            <div
              title={t('board.presenceTitle', {
                names: presence.map((p) => p.displayName).join(', '),
              })}
              className="flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs"
            >
              <Users className="size-3.5 text-emerald-600" />
              <div className="flex -space-x-1.5">
                {presence.slice(0, 4).map((p) => (
                  <Avatar
                    key={p.userId}
                    id={p.userId}
                    name={p.displayName}
                    src={p.avatarUrl}
                    size="sm"
                  />
                ))}
              </div>
              <span className="text-text-muted">
                {t('board.liveCount', { count: presence.length })}
              </span>
            </div>
          )}

          {canWrite && (
            <Button
              size="sm"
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
        </div>
        {filtersOpen && (
        <div className="flex flex-wrap items-center gap-2">
          {!isKanban && (
            <Select
              aria-label={t('board.sprintFilterAria')}
              value={sprintFilter}
              onChange={(e) => setSprintFilter(e.target.value)}
              className="h-9 !w-auto !rounded-full !py-0 !px-3.5 text-xs font-bold max-sm:!w-full"
            >
              <option value="__all__">{t('board.allSprints')}</option>
              <option value="__backlog__">{t('board.backlogOnly')}</option>
              {(sprintsQuery.data ?? []).map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {t('board.sprintOption', {
                    name: sp.name,
                    status: t(`sprintStatus.${sp.status}`, {
                      defaultValue: sp.status,
                    }),
                  })}
                </option>
              ))}
            </Select>
          )}
          <Select
            aria-label={t('board.typeFilterAria')}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 !w-auto !rounded-full !py-0 !px-3.5 text-xs font-bold max-sm:!w-full"
          >
            <option value="">{t('board.allTypes')}</option>
            {ALL_WORK_ITEM_TYPES.map((itemType) => (
              <option key={itemType} value={itemType}>
                {t(`workItemTypes.${itemType}`, { defaultValue: itemType })}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t('board.priorityFilterAria')}
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 !w-auto !rounded-full !py-0 !px-3.5 text-xs font-bold max-sm:!w-full"
          >
            <option value="">{t('board.allPriorities')}</option>
            {WORK_ITEM_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`priorities.${p}`, { defaultValue: p })}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t('board.assigneeFilterAria')}
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 !w-auto !rounded-full !py-0 !px-3.5 text-xs font-bold max-sm:!w-full"
          >
            <option value="">{t('board.allAssignees')}</option>
            <option value="__unassigned__">{t('board.unassigned')}</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.displayName}
              </option>
            ))}
          </Select>
          {labels.length > 0 && (
            <Select
              aria-label={t('board.labelFilterAria')}
              value={labelFilter}
              onChange={(e) => setLabelFilter(e.target.value)}
              className="h-9 !w-auto !rounded-full !py-0 !px-3.5 text-xs font-bold max-sm:!w-full"
            >
              <option value="">{t('board.allLabels')}</option>
              {labels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          )}
          {project.settings.urgentLane && (
            <Button
              variant={urgentLaneOnly ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setUrgentLaneOnly((v) => !v)}
            >
              <Flame className="size-3.5" />
              {t('board.urgentLane')}
            </Button>
          )}
          {activeFilters > 0 && (
            <button type="button" onClick={clearFilters} className="px-2 text-xs font-bold text-accent">
              {t('board.clearFilters')}
            </button>
          )}
        </div>
        )}
      </div>

      {error && <Banner tone="error">{error}</Banner>}

      {itemsQuery.isPending ? (
        <p className="text-sm text-text-muted">{t('board.loading')}</p>
      ) : (
        <DndContext
          sensors={sensors}
          onDragStart={(event) => setDraggingId(String(event.active.id))}
          onDragCancel={() => setDraggingId(null)}
          onDragEnd={handleDragEnd}
        >
          {groupMode === 'none' ? (
            <div className="flex min-h-[calc(100dvh-18rem)] gap-4 overflow-x-auto pb-24">
              {statuses.map((st) => {
                const colItems = columns.get(st.id) ?? []
                return (
                  <DroppableColumn
                    key={st.id}
                    droppableId={st.id}
                    name={st.name}
                    color={st.color}
                    wipLimit={st.wipLimit}
                    itemCount={colItems.length}
                    canWrite={canWrite}
                    onAdd={() => {
                      setCreateStatusId(st.id)
                      setCreateOpen(true)
                    }}
                  >
                    {colItems.length === 0 ? (
                      <p className="py-5 text-center text-xs font-medium text-text-muted">{t('board.dropHere')}</p>
                    ) : (
                      colItems.map(renderCard)
                    )}
                  </DroppableColumn>
                )
              })}
            </div>
          ) : (
            <div className="overflow-x-auto pb-24">
              <div className="grid min-w-max gap-3">
                <div className="sticky top-0 z-10 flex gap-4 bg-app-bg py-1">
                  {statuses.map((st) => (
                    <div key={st.id} className="flex w-80 shrink-0 items-center gap-2 px-4 text-[13px] font-extrabold">
                      <span className="size-2 rounded-full" style={{ backgroundColor: st.color }} />
                      {st.name}
                      <span className="text-xs font-bold text-text-muted tabular-nums">
                        {columns.get(st.id)?.length ?? 0}
                        {st.wipLimit !== null ? ` / ${st.wipLimit}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
                {lanes.length === 0 && (
                  <p className="py-6 text-center text-sm text-text-muted">{t('group.empty')}</p>
                )}
                {lanes.map((lane) => (
                  <BoardLane
                    key={lane.key}
                    lane={lane}
                    isOpen={!closedLanes.has(lane.key)}
                    onToggle={() => toggleLane(lane.key)}
                  >
                    {statuses.map((st) => {
                      const laneItems = lane.items
                        .filter((item) => item.statusId === st.id)
                        .sort((a, b) => a.order - b.order)
                      return (
                        <DroppableColumn
                          key={st.id}
                          droppableId={`${lane.key}${LANE_SEPARATOR}${st.id}`}
                          name={st.name}
                          color={st.color}
                          wipLimit={st.wipLimit}
                          itemCount={laneItems.length}
                          canWrite={canWrite}
                          hideHeader
                          onAdd={() => {}}
                        >
                          {laneItems.length === 0 ? (
                            <p className="py-3 text-center text-xs font-medium text-text-muted">{t('board.dropHere')}</p>
                          ) : (
                            laneItems.map(renderCard)
                          )}
                        </DroppableColumn>
                      )
                    })}
                  </BoardLane>
                ))}
              </div>
            </div>
          )}
          <DragOverlay>
            {dragged && (
              <BoardCard
                isOverlay
                item={dragged}
                projectId={project.id}
                canWrite={canWrite}
                labelMap={labelMap}
                statuses={statuses}
                members={members}
                parentKey={allItems.find((other) => other.id === dragged.parentId)?.key}
                sprintName={sprintsQuery.data?.find((sprint) => sprint.id === dragged.sprintId)?.name}
                onAssign={() => {}}
                onSelectMove={() => {}}
              />
            )}
          </DragOverlay>
        </DndContext>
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

const LANE_SEPARATOR = '::'

/** A lane column drops as `laneKey::statusId`; a plain column as `statusId`. */
function statusIdOfDroppable(id: string): string {
  const at = id.lastIndexOf(LANE_SEPARATOR)
  return at === -1 ? id : id.slice(at + LANE_SEPARATOR.length)
}

/** One swimlane: its header, then a row of columns. */
function BoardLane({
  lane,
  isOpen,
  onToggle,
  children,
}: {
  lane: ItemGroup
  isOpen: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <section className="grid gap-2 rounded-2xl bg-surface-muted/50 p-2">
      <div className="sticky left-0 w-[min(100vw-4rem,60rem)]">
        <GroupHeader group={lane} isOpen={isOpen} onToggle={onToggle} compact />
      </div>
      {isOpen && <div className="flex gap-4">{children}</div>}
    </section>
  )
}

function DroppableColumn({
  droppableId,
  hideHeader = false,
  name,
  color,
  wipLimit,
  itemCount,
  canWrite,
  onAdd,
  children,
}: {
  droppableId: string
  hideHeader?: boolean
  name: string
  color: string
  wipLimit: number | null
  itemCount: number
  canWrite: boolean
  onAdd: () => void
  children: React.ReactNode
}) {
  const { t } = useTranslation('planning')
  const { setNodeRef, isOver } = useDroppable({ id: droppableId })
  const overWip = wipLimit !== null && itemCount > wipLimit

  return (
    <section
      ref={setNodeRef}
      className={`relative flex w-80 shrink-0 flex-col rounded-2xl bg-surface-muted transition-shadow ${
        isOver ? 'ring-2 ring-accent' : ''
      }`}
    >
      {!hideHeader && (
      <header
        className={`flex items-center justify-between gap-2 rounded-t-2xl px-4 pt-4 pb-1 ${overWip ? 'bg-red-600/10' : ''}`}
      >
        <div className="flex items-center gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-extrabold">
            <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
            {name}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`px-1 text-xs font-bold tabular-nums ${
              overWip ? 'text-red-600' : 'text-text-muted'
            }`}
          >
            {itemCount}
            {wipLimit !== null ? ` / ${wipLimit}` : ''}
          </span>
          {canWrite && (
            <button
              type="button"
              aria-label={t('board.addItemToColumnAria', { name })}
              onClick={onAdd}
              className="grid size-7 place-items-center rounded-full text-text-muted transition-colors hover:bg-[#d63a00] hover:text-white"
            >
              <Plus className="size-3.5" />
            </button>
          )}
        </div>
      </header>
      )}
      <div className="grid content-start gap-3 p-3">{children}</div>
    </section>
  )
}
