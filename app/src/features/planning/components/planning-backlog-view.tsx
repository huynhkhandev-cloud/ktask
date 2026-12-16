import {
  ALL_WORK_ITEM_TYPES,
  WORK_ITEM_PRIORITIES,
  type WorkItemSummaryDto,
  type WorkItemType,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { type FormEvent, type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import {
  WorkItemFormDialog,
  workItemKeys,
  WorkItemRow,
  type WorkItemRowProps,
  workItemsApi,
} from '../../work-items'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import { DateInput } from '../../../shared/ui/date-input'
import { planningApi, planningKeys } from '../api/planning-api'
import { BacklogSection } from './backlog-section'
import { GroupBySelect } from './group-by-select'
import { GroupedRows } from './grouped-rows'
import { SprintSection } from './sprint-section'
import { useGroupMode } from '../lib/grouping'

export function PlanningBacklogView() {
  const { t, i18n } = useTranslation('planning')
  const { project, statuses, members, hasPermission, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()
  const canWrite = hasPermission('WorkItemWrite')
  const canManageSprints = hasPermission('SprintManage')
  const isKanban = project.type === 'Kanban'

  const [search, setSearch] = useState('')
  const [groupMode, setGroupMode] = useGroupMode('backlog', project.id)
  const [typeFilter, setTypeFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [createItemOpen, setCreateItemOpen] = useState(false)
  const [createType, setCreateType] = useState<WorkItemType>('Story')
  const [createSprintOpen, setCreateSprintOpen] = useState(false)
  const [selectedSprintId, setSelectedSprintId] = useState<string | null>(null)
  const [sprintName, setSprintName] = useState('')
  const [sprintGoal, setSprintGoal] = useState('')
  const [sprintStart, setSprintStart] = useState(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [sprintEnd, setSprintEnd] = useState(() =>
    new Date(
      Date.now() + project.settings.sprintDurationDays * 86_400_000,
    )
      .toISOString()
      .slice(0, 10),
  )
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const itemsQuery = useQuery({
    queryKey: workItemKeys.projectList(workspaceId, project.id, { archived: false }),
    queryFn: () =>
      workItemsApi.listByProject(project.id, { archived: false, pageSize: 200 }),
    enabled: Boolean(workspaceId),
  })

  const sprintsQuery = useQuery({
    queryKey: planningKeys.sprints(workspaceId, project.id),
    queryFn: () => planningApi.listSprints(project.id),
    enabled: Boolean(workspaceId && !isKanban),
  })

  const sprintDetailQuery = useQuery({
    queryKey: planningKeys.sprintDetail(workspaceId, selectedSprintId ?? ''),
    queryFn: () => planningApi.getSprint(selectedSprintId!),
    enabled: Boolean(workspaceId && selectedSprintId),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) })
    void queryClient.invalidateQueries({
      queryKey: planningKeys.sprints(workspaceId, project.id),
    })
    if (selectedSprintId) {
      void queryClient.invalidateQueries({
        queryKey: planningKeys.sprintDetail(workspaceId, selectedSprintId),
      })
    }
  }

  const createSprintMutation = useMutation({
    mutationFn: () =>
      planningApi.createSprint(project.id, {
        name: sprintName.trim(),
        goal: sprintGoal.trim() || null,
        startDate: new Date(`${sprintStart}T00:00:00Z`).toISOString(),
        endDate: new Date(`${sprintEnd}T23:59:59Z`).toISOString(),
      }),
    onSuccess: () => {
      setSprintName('')
      setSprintGoal('')
      setCreateSprintOpen(false)
      setNotice({ tone: 'success', text: t('backlog.sprintCreated') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('backlog.sprintCreateError'),
      }),
  })

  const startSprintMutation = useMutation({
    mutationFn: (sprintId: string) => planningApi.startSprint(sprintId),
    onSuccess: () => {
      setNotice({ tone: 'success', text: t('backlog.sprintStarted') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('backlog.sprintStartError'),
      }),
  })

  const closeSprintMutation = useMutation({
    mutationFn: (sprintId: string) => planningApi.closeSprint(sprintId),
    onSuccess: () => {
      setNotice({ tone: 'success', text: t('backlog.sprintCompleted') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('backlog.sprintCloseError'),
      }),
  })

  const assignSprintMutation = useMutation({
    mutationFn: ({
      item,
      nextSprintId,
    }: {
      item: WorkItemSummaryDto
      nextSprintId: string
    }) => {
      if (!nextSprintId && item.sprintId) {
        return planningApi.removeSprintItem(item.sprintId, item.id)
      }
      return planningApi.addSprintItem(nextSprintId, item.id)
    },
    onSuccess: invalidate,
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('backlog.moveError'),
      }),
  })

  const saveCapacityMutation = useMutation({
    mutationFn: ({
      sprintId,
      userId,
      capacityHours,
    }: {
      sprintId: string
      userId: string
      capacityHours: number
    }) => {
      const current = sprintDetailQuery.data?.capacities ?? []
      const next = current.map((c) => ({
        userId: c.userId,
        capacityHours: c.userId === userId ? capacityHours : c.capacityHours,
      }))
      return planningApi.setSprintCapacity(sprintId, { capacities: next })
    },
    onSuccess: invalidate,
  })

  const assignMemberMutation = useMutation({
    mutationFn: ({ id, assigneeId }: { id: string; assigneeId: string | null }) =>
      workItemsApi.update(id, { assigneeId }),
    onSuccess: invalidate,
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? translateApiError(err, i18n.t) : t('board.assignError'),
      }),
  })

  const statusMap = useMemo(
    () => new Map(statuses.map((s) => [s.id, s])),
    [statuses],
  )
  const items = useMemo(() => itemsQuery.data?.items ?? [], [itemsQuery.data?.items])
  const sprints = useMemo(() => sprintsQuery.data ?? [], [sprintsQuery.data])
  const openSprints = useMemo(
    () => sprints.filter((s) => s.status !== 'Completed'),
    [sprints],
  )

  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return items.filter((i) => {
      if (needle && !i.title.toLowerCase().includes(needle) && !i.key.toLowerCase().includes(needle)) {
        return false
      }
      if (typeFilter && i.type !== typeFilter) return false
      if (priorityFilter && i.priority !== priorityFilter) return false
      if (assigneeFilter === '__unassigned__') return i.assigneeId === null
      return !assigneeFilter || i.assigneeId === assigneeFilter
    })
  }, [items, search, typeFilter, priorityFilter, assigneeFilter])
  const hasFilters = Boolean(search || typeFilter || priorityFilter || assigneeFilter)

  const backlogItems = useMemo(
    () => filteredItems.filter((i) => !i.sprintId),
    [filteredItems],
  )

  const rowProps: WorkItemRowProps = {
    projectId: project.id,
    members,
    statuses: statusMap,
    canWrite,
    onAssign: (item, assigneeId) => assignMemberMutation.mutate({ id: item.id, assigneeId }),
  }

  const renderList = (rows: WorkItemSummaryDto[]) => (
      <ul className="grid gap-2">
        {rows.map((item) => (
          <WorkItemRow
            key={item.id}
            item={item}
            {...rowProps}
            trailing={
              !isKanban &&
              canWrite &&
              openSprints.length > 0 && (
                <Select
                  aria-label={t('backlog.assignSprintAria', { key: item.key })}
                  value={item.sprintId ?? ''}
                  onChange={(e) => assignSprintMutation.mutate({ item, nextSprintId: e.target.value })}
                  className="h-8 !w-36 !rounded-full !px-3 !py-0 text-xs font-bold"
                >
                  <option value="">{t('backlog.backlogOption')}</option>
                  {openSprints.map((sprint) => (
                    <option key={sprint.id} value={sprint.id}>
                      {sprint.name}
                    </option>
                  ))}
                </Select>
              )
            }
          />
        ))}
      </ul>
  )

  const renderRows = (rows: WorkItemSummaryDto[], empty: ReactNode) => (
    <GroupedRows
      rows={rows}
      mode={groupMode}
      allItems={items}
      renderList={renderList}
      empty={empty}
    />
  )

  const openCreateItem = () => {
    setCreateType('Story')
    setCreateItemOpen(true)
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64 max-sm:w-full">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-text-muted" />
          <Input
            aria-label={t('backlog.searchAria')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('backlog.searchPlaceholder')}
            className="h-9 !rounded-full !pl-10"
          />
        </div>
        <GroupBySelect value={groupMode} onChange={setGroupMode} />
        <Select
          aria-label={t('board.typeFilterAria')}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 !w-auto !rounded-full !px-3.5 !py-0 text-xs font-bold"
        >
          <option value="">{t('board.allTypes')}</option>
          {ALL_WORK_ITEM_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`workItemTypes.${type}`, { defaultValue: type })}
            </option>
          ))}
        </Select>
        <Select
          aria-label={t('board.priorityFilterAria')}
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-9 !w-auto !rounded-full !px-3.5 !py-0 text-xs font-bold"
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
          className="h-9 !w-auto !rounded-full !px-3.5 !py-0 text-xs font-bold"
        >
          <option value="">{t('board.allAssignees')}</option>
          <option value="__unassigned__">{t('board.unassigned')}</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.displayName}
            </option>
          ))}
        </Select>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {!isKanban && canManageSprints && (
            <Button size="sm" variant="secondary" onClick={() => setCreateSprintOpen(true)}>
              <Plus className="size-4" />
              {t('backlog.createSprint')}
            </Button>
          )}
          {canWrite && (
            <Button size="sm" onClick={openCreateItem}>
              <Plus className="size-4" />
              {t('actions.newItem')}
            </Button>
          )}
        </div>
      </div>

      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      {!isKanban &&
        sprints.map((sprint) => (
          <SprintSection
            key={sprint.id}
            sprint={sprint}
            canManage={canManageSprints}
            showCapacity={selectedSprintId === sprint.id}
            capacities={sprintDetailQuery.data?.capacities}
            isStarting={startSprintMutation.isPending}
            isClosing={closeSprintMutation.isPending}
            onToggleCapacity={() => setSelectedSprintId(selectedSprintId === sprint.id ? null : sprint.id)}
            onStart={() => startSprintMutation.mutate(sprint.id)}
            onClose={() => closeSprintMutation.mutate(sprint.id)}
            onSaveCapacity={(userId, capacityHours) =>
              saveCapacityMutation.mutate({ sprintId: sprint.id, userId, capacityHours })
            }
          >
            {renderRows(
              filteredItems.filter((item) => item.sprintId === sprint.id),
              <p className="py-4 text-center text-xs font-medium text-text-muted">{t('backlog.sprintEmpty')}</p>,
            )}
          </SprintSection>
        ))}

      <BacklogSection title={t('backlog.sectionTitle', { count: backlogItems.length })}>
        {itemsQuery.isPending ? (
          <p className="p-4 text-sm text-text-muted">{t('backlog.loading')}</p>
        ) : (
          renderRows(
            backlogItems,
            <div className="grid justify-items-center gap-2 py-8 text-center text-sm text-text-muted">
              <p>{t('backlog.empty')}</p>
              {canWrite && !hasFilters && (
                <button type="button" onClick={openCreateItem} className="font-bold text-accent">
                  {t('backlog.addFirst')}
                </button>
              )}
            </div>,
          )
        )}
      </BacklogSection>

      <WorkItemFormDialog
        open={createItemOpen}
        onClose={() => setCreateItemOpen(false)}
        defaultType={createType}
        availableParents={items}
      />

      <Dialog
        open={createSprintOpen}
        onClose={() => setCreateSprintOpen(false)}
        title={t('backlog.createDialog.title')}
        description={t('backlog.createDialog.description', {
          days: project.settings.sprintDurationDays,
        })}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!sprintName.trim()) return
            createSprintMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="sp-name" label={t('backlog.createDialog.nameLabel')}>
            <Input
              id="sp-name"
              value={sprintName}
              onChange={(e) => setSprintName(e.target.value)}
              placeholder={t('backlog.createDialog.namePlaceholder')}
              required
            />
          </FormField>
          <FormField id="sp-goal" label={t('backlog.createDialog.goalLabel')}>
            <Input
              id="sp-goal"
              value={sprintGoal}
              onChange={(e) => setSprintGoal(e.target.value)}
              placeholder={t('backlog.createDialog.goalPlaceholder')}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="sp-start" label={t('backlog.createDialog.startDateLabel')}>
              <DateInput
                id="sp-start"
                value={sprintStart}
                onChange={(e) => setSprintStart(e.target.value)}
                required
              />
            </FormField>
            <FormField id="sp-end" label={t('backlog.createDialog.endDateLabel')}>
              <DateInput
                id="sp-end"
                value={sprintEnd}
                onChange={(e) => setSprintEnd(e.target.value)}
                required
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button
              variant="secondary"
              onClick={() => setCreateSprintOpen(false)}
            >
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={createSprintMutation.isPending}>
              {t('backlog.createDialog.submit')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
