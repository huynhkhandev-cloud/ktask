import { WORK_ITEM_PRIORITIES, type WorkItemPriority } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bug, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { Input, Select } from '../../../shared/ui/form-controls'
import { workItemKeys, workItemsApi } from '../api/work-items-api'
import { WorkItemFormDialog } from './work-item-form-dialog'
import { PRIORITY_COLORS } from './work-item-meta'
import { WorkItemRow } from './work-item-row'

export function ProjectIssuesView() {
  const { t } = useTranslation('workItems')
  const { project, statuses, members, hasPermission, workspaceId } = useProjectContext()
  const canWrite = hasPermission('WorkItemWrite')
  const queryClient = useQueryClient()
  const [priority, setPriority] = useState<WorkItemPriority | ''>('')
  const [statusId, setStatusId] = useState('')
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  const bugsQuery = useQuery({
    queryKey: workItemKeys.projectList(workspaceId, project.id, {
      archived: false,
      type: 'Bug',
    }),
    queryFn: () =>
      workItemsApi.listByProject(project.id, {
        archived: false,
        type: 'Bug',
        pageSize: 200,
      }),
    enabled: Boolean(workspaceId),
  })

  const assignMutation = useMutation({
    mutationFn: ({ id, assigneeId }: { id: string; assigneeId: string | null }) =>
      workItemsApi.update(id, { assigneeId }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) }),
  })

  const statusMap = useMemo(
    () => new Map(statuses.map((s) => [s.id, s])),
    [statuses],
  )

  const bugs = useMemo(() => bugsQuery.data?.items ?? [], [bugsQuery.data?.items])
  const needle = search.trim().toLowerCase()
  const matching = bugs.filter(
    (bug) =>
      (!statusId || bug.statusId === statusId) &&
      (!needle || bug.title.toLowerCase().includes(needle) || bug.key.toLowerCase().includes(needle)),
  )
  const items = matching.filter((bug) => !priority || bug.priority === priority)

  const chip = (value: WorkItemPriority | '', label: string, color?: string) => (
    <button
      key={value || 'all'}
      type="button"
      aria-pressed={priority === value}
      onClick={() => setPriority(value)}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
        priority === value ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'
      }`}
    >
      {color && <span className="size-2 rounded-full" style={{ backgroundColor: color }} />}
      {label}
      <span className="tabular-nums opacity-70">
        {value ? matching.filter((bug) => bug.priority === value).length : matching.length}
      </span>
    </button>
  )

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64 max-sm:w-full">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-text-muted" />
          <Input
            aria-label={t('issues.searchAria')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('issues.searchPlaceholder')}
            className="h-9 !rounded-full !pl-10"
          />
        </div>
        <Select
          aria-label={t('issues.statusFilterAria')}
          value={statusId}
          onChange={(e) => setStatusId(e.target.value)}
          className="h-9 !w-auto !rounded-full !px-3.5 !py-0 text-xs font-bold"
        >
          <option value="">{t('issues.allStatuses')}</option>
          {statuses.map((status) => (
            <option key={status.id} value={status.id}>
              {status.name}
            </option>
          ))}
        </Select>
        {canWrite && (
          <div className="ml-auto">
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              {t('issues.reportBug')}
            </Button>
          </div>
        )}
      </div>

      <div
        role="group"
        aria-label={t('issues.priorityFilterAria')}
        className="flex flex-wrap gap-0.5 justify-self-start rounded-[20px] bg-surface p-1"
      >
        {chip('', t('issues.all'))}
        {WORK_ITEM_PRIORITIES.map((p) => chip(p, t(`priorities.${p}`, { defaultValue: p }), PRIORITY_COLORS[p]))}
      </div>

      {assignMutation.isError && <Banner tone="error">{t('issues.assignError')}</Banner>}

      <section className="rounded-2xl bg-surface-muted p-3">
        {bugsQuery.isPending ? (
          <p className="p-4 text-sm text-text-muted">{t('issues.loading')}</p>
        ) : items.length === 0 ? (
          <div className="grid justify-items-center gap-3 py-12 text-center text-sm text-text-muted">
            <span className="grid size-12 place-items-center rounded-2xl bg-surface">
              <Bug className="size-6" aria-hidden="true" />
            </span>
            <p>{bugs.length === 0 ? t('issues.empty') : t('issues.noMatch')}</p>
            {canWrite && bugs.length === 0 && (
              <button type="button" onClick={() => setCreateOpen(true)} className="font-bold text-accent">
                {t('issues.reportFirst')}
              </button>
            )}
          </div>
        ) : (
          <ul className="grid gap-2">
            {items.map((bug) => (
              <WorkItemRow
                key={bug.id}
                item={bug}
                projectId={project.id}
                members={members}
                statuses={statusMap}
                canWrite={canWrite}
                onAssign={(item, assigneeId) => assignMutation.mutate({ id: item.id, assigneeId })}
              />
            ))}
          </ul>
        )}
      </section>

      <WorkItemFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultType="Bug"
      />
    </div>
  )
}
