import type {
  ProjectMemberDto,
  WorkflowStatusDto,
  WorkItemPriority,
  WorkItemSummaryDto,
} from '@ktask/contracts'
import { useEffect, useState } from 'react'
import { PRIORITY_COLORS, TYPES } from '../../work-items'

export const GROUP_MODES = ['none', 'epic', 'assignee', 'priority', 'type', 'status'] as const
export type GroupMode = (typeof GROUP_MODES)[number]

export interface ItemGroup {
  /** Stable key: an id for entities, `__none__` for the "nothing" bucket. */
  key: string
  mode: GroupMode
  /** Set for named buckets; the "nothing" bucket is labelled by the caller. */
  label: string | null
  color: string | null
  /** The epic behind an epic group, when it exists in the project. */
  epic: WorkItemSummaryDto | null
  items: WorkItemSummaryDto[]
  doneCount: number
  points: number
  donePoints: number
}

export const NO_GROUP_KEY = '__none__'
const PRIORITY_ORDER: readonly WorkItemPriority[] = ['Critical', 'High', 'Medium', 'Low']
const TYPE_ORDER = ['Epic', 'Story', 'Task', 'Bug', 'Subtask'] as const
const MAX_EPIC_DEPTH = 8

interface GroupContext {
  /** Every item of the project, so epics outside the current filter still resolve. */
  allItems: readonly WorkItemSummaryDto[]
  statuses: readonly WorkflowStatusDto[]
  members: readonly ProjectMemberDto[]
  /** Labels for types and priorities (already translated). */
  typeLabel: (type: string) => string
  priorityLabel: (priority: string) => string
}

/** The epic an item belongs to, following parents; an epic belongs to itself. */
export function resolveEpicId(
  item: WorkItemSummaryDto,
  byId: ReadonlyMap<string, WorkItemSummaryDto>,
): string | null {
  let current: WorkItemSummaryDto | undefined = item
  for (let depth = 0; current && depth < MAX_EPIC_DEPTH; depth += 1) {
    if (current.type === 'Epic') return current.id
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return null
}

export function groupItems(
  items: readonly WorkItemSummaryDto[],
  mode: GroupMode,
  ctx: GroupContext,
): ItemGroup[] {
  if (mode === 'none') return []
  const byId = new Map(ctx.allItems.map((i) => [i.id, i]))
  const doneStatusIds = new Set(
    ctx.statuses.filter((s) => s.category === 'Done').map((s) => s.id),
  )
  const buckets = new Map<string, ItemGroup>()

  const bucketFor = (
    key: string,
    label: string | null,
    color: string | null,
    epic: WorkItemSummaryDto | null,
  ): ItemGroup => {
    const existing = buckets.get(key)
    if (existing) return existing
    const created: ItemGroup = {
      key,
      mode,
      label,
      color,
      epic,
      items: [],
      doneCount: 0,
      points: 0,
      donePoints: 0,
    }
    buckets.set(key, created)
    return created
  }

  for (const item of items) {
    const group = bucketForItem(item)
    // In epic mode the epic is the header, not a row of its own group.
    if (mode === 'epic' && item.type === 'Epic') continue
    group.items.push(item)
    const points = item.storyPoints ?? 0
    group.points += points
    if (doneStatusIds.has(item.statusId)) {
      group.doneCount += 1
      group.donePoints += points
    }
  }

  function bucketForItem(item: WorkItemSummaryDto): ItemGroup {
    switch (mode) {
      case 'epic': {
        const epicId = resolveEpicId(item, byId)
        const epic = epicId ? (byId.get(epicId) ?? null) : null
        return epic
          ? bucketFor(epic.id, epic.title, TYPES.Epic.color, epic)
          : bucketFor(NO_GROUP_KEY, null, null, null)
      }
      case 'assignee': {
        if (!item.assigneeId) return bucketFor(NO_GROUP_KEY, null, null, null)
        const member = ctx.members.find((m) => m.userId === item.assigneeId)
        return bucketFor(
          item.assigneeId,
          member?.displayName ?? item.assigneeName ?? item.assigneeId,
          null,
          null,
        )
      }
      case 'priority':
        return bucketFor(
          item.priority,
          ctx.priorityLabel(item.priority),
          PRIORITY_COLORS[item.priority],
          null,
        )
      case 'type':
        return bucketFor(item.type, ctx.typeLabel(item.type), TYPES[item.type].color, null)
      case 'status': {
        const status = ctx.statuses.find((s) => s.id === item.statusId)
        return bucketFor(item.statusId, status?.name ?? '—', status?.color ?? null, null)
      }
      default:
        return bucketFor(NO_GROUP_KEY, null, null, null)
    }
  }

  // Epics with no visible child still get their header (an empty epic is worth seeing).
  if (mode === 'epic') {
    for (const item of items) {
      if (item.type === 'Epic') bucketFor(item.id, item.title, TYPES.Epic.color, item)
    }
  }

  return sortGroups([...buckets.values()], mode, ctx)
}

function sortGroups(groups: ItemGroup[], mode: GroupMode, ctx: GroupContext): ItemGroup[] {
  const rank = (g: ItemGroup): number => {
    if (g.key === NO_GROUP_KEY) return Number.MAX_SAFE_INTEGER
    switch (mode) {
      case 'priority':
        return PRIORITY_ORDER.indexOf(g.key as WorkItemPriority)
      case 'type':
        return TYPE_ORDER.indexOf(g.key as (typeof TYPE_ORDER)[number])
      case 'status':
        return ctx.statuses.findIndex((s) => s.id === g.key)
      case 'epic':
        return g.epic?.number ?? Number.MAX_SAFE_INTEGER - 1
      default:
        return 0
    }
  }
  return [...groups].sort((a, b) => {
    const diff = rank(a) - rank(b)
    if (diff !== 0) return diff
    return (a.label ?? '').localeCompare(b.label ?? '')
  })
}

export function progressPercent(group: Pick<ItemGroup, 'items' | 'doneCount'>): number {
  return group.items.length === 0 ? 0 : Math.round((group.doneCount / group.items.length) * 100)
}

function isGroupMode(value: string | null): value is GroupMode {
  return GROUP_MODES.some((mode) => mode === value)
}

/** Remembers the chosen grouping per project and view, across visits. */
export function useGroupMode(
  view: 'backlog' | 'board',
  projectId: string,
): [GroupMode, (mode: GroupMode) => void] {
  const storageKey = `ktask:group:${view}:${projectId}`
  const [mode, setMode] = useState<GroupMode>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return isGroupMode(saved) ? saved : 'none'
    } catch {
      return 'none'
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, mode)
    } catch {
      // Storage can be blocked; the choice then lasts for this visit only.
    }
  }, [storageKey, mode])
  return [mode, setMode]
}
