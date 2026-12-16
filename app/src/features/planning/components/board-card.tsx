import { useDraggable } from '@dnd-kit/core'
import type { LabelDto, ProjectMemberDto, WorkItemSummaryDto } from '@ktask/contracts'
import { GripVertical, MoreHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CardAssignee, formatDueDay, isOverdue, PRIORITY_COLORS, ReopenBadge, TYPES } from '../../work-items'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../../shared/ui/dropdown-menu'

export function BoardCard({
  item,
  projectId,
  canWrite,
  labelMap,
  statuses,
  members,
  parentKey,
  sprintName,
  onAssign,
  onSelectMove,
  isOverlay = false,
}: {
  item: WorkItemSummaryDto
  projectId: string
  canWrite: boolean
  labelMap: Map<string, LabelDto>
  statuses: Array<{ id: string; name: string }>
  members: ProjectMemberDto[]
  parentKey?: string
  sprintName?: string
  onAssign: (assigneeId: string | null) => void
  onSelectMove: (statusId: string) => void
  /** The copy that follows the pointer while dragging. */
  isOverlay?: boolean
}) {
  const { t, i18n } = useTranslation(['planning', 'workItems'])
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: isOverlay ? `overlay-${item.id}` : item.id,
    disabled: !canWrite || isOverlay,
  })
  const { icon: TypeIcon, color } = TYPES[item.type]
  const href = `/projects/${projectId}/work-items/${item.id}`

  const isLate = isOverdue(item.dueDate)
  const dueText = item.dueDate ? formatDueDay(item.dueDate, i18n.language) : t('board.notSet')
  const estimate = [
    item.storyPoints !== null ? t('pointsShort', { points: item.storyPoints }) : null,
    item.estimateHours !== null ? t('board.hours', { hours: item.estimateHours }) : null,
  ].filter(Boolean)
  const context = [sprintName, parentKey ? t('board.parent', { key: parentKey }) : null].filter(Boolean)

  const fact = (label: string, value: ReactNode, muted = false) => (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-[11px] font-medium text-text-muted">{label}</dt>
      <dd className={`truncate text-xs ${muted ? 'text-text-muted' : 'font-bold'}`}>{value}</dd>
    </div>
  )

  return (
    <article
      ref={setNodeRef}
      {...(canWrite && !isOverlay ? listeners : {})}
      className={`group grid gap-3 rounded-xl border p-4 select-none transition-colors hover:border-accent ${
        canWrite ? 'cursor-grab active:cursor-grabbing' : ''
      } ${
        isOverlay
          ? 'rotate-2 cursor-grabbing border-accent bg-white shadow-[0_28px_48px_-20px_rgb(0_0_0/0.45)] dark:bg-[#1b2230]'
          : 'border-line bg-surface'
      } ${isDragging ? 'opacity-30' : ''}`}
    >
      <div className="flex items-center gap-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: color }}>
          <TypeIcon className="size-4" aria-hidden="true" />
        </span>
        <Link draggable={false} to={href} className="text-xs font-bold whitespace-nowrap hover:text-accent">
          {item.key}
        </Link>
        <span className="truncate text-xs text-text-muted">
          {t(`types.${item.type}`, { ns: 'workItems', defaultValue: item.type })}
        </span>
        {canWrite && (
          <span className="ml-auto flex shrink-0 items-center">
            <button
              type="button"
              aria-label={t('board.dragItemAria', { key: item.key })}
              {...attributes}
              className="cursor-grab p-1 text-text-muted opacity-50 group-hover:opacity-100"
            >
              <GripVertical className="size-4" aria-hidden="true" />
            </button>
            {/* Keeps a press on the menu (and its portal) from starting a card drag. */}
            <span onPointerDown={(e) => e.stopPropagation()}>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  aria-label={t('board.moveItemAria', { key: item.key })}
                  className="grid size-7 cursor-pointer place-items-center rounded-full text-text-muted hover:bg-surface-muted hover:text-text"
                >
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {statuses
                    .filter((status) => status.id !== item.statusId)
                    .map((status) => (
                      <DropdownMenuItem key={status.id} onSelect={() => onSelectMove(status.id)}>
                        {t('board.moveToStatus', { status: status.name })}
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </span>
          </span>
        )}
      </div>

      <div className="grid gap-1">
        <Link draggable={false} to={href} className="text-[15px] leading-snug font-bold break-words hover:text-accent">
          {item.title}
        </Link>
        {context.length > 0 && <p className="truncate text-xs text-text-muted">{context.join(' · ')}</p>}
      </div>

      {(item.labelIds.length > 0 || item.reopenCount > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          <ReopenBadge count={item.reopenCount} />
          {item.labelIds.map((id) => {
            const label = labelMap.get(id)
            if (!label) return null
            return (
              <span key={id} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] whitespace-nowrap text-text-muted">
                <span className="size-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                {label.name}
              </span>
            )
          })}
        </div>
      )}

      <dl className="grid grid-cols-3 gap-2 rounded-lg bg-surface-muted px-3 py-2">
        {fact(
          t('board.priorityLabel'),
          <span style={{ color: PRIORITY_COLORS[item.priority] }}>
            {t(`priorities.${item.priority}`, { ns: 'workItems', defaultValue: item.priority })}
          </span>,
        )}
        {fact(
          isLate ? t('board.overdue') : t('board.dueLabel'),
          <span className={isLate ? 'text-red-600' : undefined}>{dueText}</span>,
          !item.dueDate,
        )}
        {fact(t('board.estimateLabel'), estimate.join(' · ') || t('board.notSet'), estimate.length === 0)}
      </dl>

      <CardAssignee item={item} members={members} canWrite={canWrite} onAssign={onAssign} />
    </article>
  )
}
