import type { WorkItemSummaryDto, WorkItemType } from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useProjectContext } from '../../projects'
import { Button } from '../../../shared/ui/button'
import { Avatar, Badge } from '../../../shared/ui/display'
import { Input } from '../../../shared/ui/form-controls'
import { workItemKeys, workItemsApi } from '../api/work-items-api'
import {
  ReopenBadge,
  WorkItemPriorityBadge,
  WorkItemTypeBadge,
} from './work-item-badges'
import { WorkItemFormDialog } from './work-item-form-dialog'

interface TreeNode {
  item: WorkItemSummaryDto
  children: TreeNode[]
}

export function ProjectBacklogView() {
  const { t } = useTranslation('workItems')
  const { project, statuses, hasPermission, workspaceId } = useProjectContext()
  const canWrite = hasPermission('WorkItemWrite')
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [createOpen, setCreateOpen] = useState(false)
  const [createParentId, setCreateParentId] = useState<string | null>(null)
  const [createType, setCreateType] = useState<WorkItemType>('Story')

  const itemsQuery = useQuery({
    queryKey: workItemKeys.projectList(workspaceId, project.id, { archived: false }),
    queryFn: () =>
      workItemsApi.listByProject(project.id, { archived: false, pageSize: 200 }),
    enabled: Boolean(workspaceId),
  })

  const statusMap = useMemo(
    () => new Map(statuses.map((s) => [s.id, s])),
    [statuses],
  )

  const items = useMemo(() => itemsQuery.data?.items ?? [], [itemsQuery.data?.items])

  const roots = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const visible = needle
      ? items.filter(
          (i) =>
            i.title.toLowerCase().includes(needle) ||
            i.key.toLowerCase().includes(needle),
        )
      : items

    const map = new Map<string, TreeNode>()
    for (const item of visible) {
      map.set(item.id, { item, children: [] })
    }
    const top: TreeNode[] = []
    for (const node of map.values()) {
      const parent = node.item.parentId ? map.get(node.item.parentId) : undefined
      if (parent) parent.children.push(node)
      else top.push(node)
    }
    return top
  }, [items, search])

  function toggleCollapse(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function openCreate(type: WorkItemType, parentId: string | null = null) {
    setCreateType(type)
    setCreateParentId(parentId)
    setCreateOpen(true)
  }

  function renderNode(node: TreeNode, depth = 0) {
    const { item, children } = node
    const isCollapsed = collapsed.has(item.id)
    const status = statusMap.get(item.statusId)
    const canAddChild = canWrite && (item.type === 'Epic' || item.type === 'Story')

    return (
      <div key={item.id}>
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-3 py-2.5 hover:bg-surface-muted/40"
          style={{ paddingLeft: `${12 + depth * 22}px` }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {children.length > 0 ? (
              <button
                type="button"
                aria-label={
                  isCollapsed
                    ? t('backlog.expandChildrenAria')
                    : t('backlog.collapseChildrenAria')
                }
                onClick={() => toggleCollapse(item.id)}
                className="text-text-muted hover:text-text"
              >
                {isCollapsed ? (
                  <ChevronRight className="size-4" />
                ) : (
                  <ChevronDown className="size-4" />
                )}
              </button>
            ) : (
              <span className="inline-block w-4" />
            )}
            <Link
              to={`/projects/${project.id}/work-items/${item.id}`}
              className="font-mono text-xs text-text-muted hover:text-accent"
            >
              {item.key}
            </Link>
            <WorkItemTypeBadge type={item.type} />
            <Link
              to={`/projects/${project.id}/work-items/${item.id}`}
              className="truncate text-sm font-medium hover:text-accent"
            >
              {item.title}
            </Link>
            <ReopenBadge count={item.reopenCount} />
          </div>

          <div className="flex items-center gap-2">
            <WorkItemPriorityBadge priority={item.priority} />
            {item.storyPoints !== null && (
              <Badge>{t('pointsShort', { points: item.storyPoints })}</Badge>
            )}
            <Badge>{status?.name ?? '—'}</Badge>
            {item.assigneeId && item.assigneeName && (
              <Avatar
                id={item.assigneeId}
                name={item.assigneeName}
                src={item.assigneeAvatar}
                size="sm"
              />
            )}
            {canAddChild && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  openCreate(item.type === 'Epic' ? 'Story' : 'Task', item.id)
                }
              >
                <Plus className="size-3.5" />
                {t('backlog.addChild')}
              </Button>
            )}
          </div>
        </div>
        {!isCollapsed && children.map((child) => renderNode(child, depth + 1))}
      </div>
    )
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" />
          <Input
            aria-label={t('backlog.searchAria')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('backlog.searchPlaceholder')}
            className="pl-9"
          />
        </div>
        {canWrite && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => openCreate('Epic')}>
              <Plus className="size-4" />
              {t('backlog.newEpic')}
            </Button>
            <Button onClick={() => openCreate('Story')}>
              <Plus className="size-4" />
              {t('actions.newItem')}
            </Button>
          </div>
        )}
      </div>

      {itemsQuery.isPending ? (
        <p className="text-sm text-text-muted">{t('backlog.loading')}</p>
      ) : roots.length === 0 ? (
        <div className="border border-dashed border-line bg-surface py-12 text-center text-sm text-text-muted">
          {t('backlog.empty')}
        </div>
      ) : (
        <div className="border border-line bg-surface">
          {roots.map((node) => renderNode(node, 0))}
        </div>
      )}

      <WorkItemFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultType={createType}
        defaultParentId={createParentId}
        availableParents={items}
      />
    </div>
  )
}
