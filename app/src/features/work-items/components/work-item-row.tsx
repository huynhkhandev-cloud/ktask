import type { ProjectMemberDto, WorkItemSummaryDto } from '@ktask/contracts'
import { CalendarDays } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ReopenBadge } from './work-item-badges'
import { CardAssignee } from './card-assignee'
import { formatDueDay, isOverdue, PRIORITY_COLORS, TYPES } from './work-item-meta'

export interface WorkItemRowProps {
  projectId: string
  members: ProjectMemberDto[]
  statuses: Map<string, { name: string; color: string }>
  canWrite: boolean
  onAssign: (item: WorkItemSummaryDto, assigneeId: string | null) => void
}

export function WorkItemRow({
  item,
  trailing,
  ...props
}: WorkItemRowProps & { item: WorkItemSummaryDto; trailing?: ReactNode }) {
  const { t, i18n } = useTranslation('workItems')
  const { icon: TypeIcon, color } = TYPES[item.type]
  const status = props.statuses.get(item.statusId)
  const href = `/projects/${props.projectId}/work-items/${item.id}`
  const type = t(`types.${item.type}`, { defaultValue: item.type })

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface px-3 py-2.5 transition-colors hover:border-accent">
      <div className="flex min-w-56 flex-1 items-center gap-3">
        <span title={type} className="grid size-8 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: color }}>
          <TypeIcon className="size-4" aria-hidden="true" />
          <span className="sr-only">{type}</span>
        </span>
        <div className="grid min-w-0">
          <Link to={href} className="truncate text-sm font-bold hover:text-accent">
            {item.title}
          </Link>
          <span className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
            <Link to={href} className="font-bold hover:text-accent">
              {item.key}
            </Link>
            <span className="font-bold" style={{ color: PRIORITY_COLORS[item.priority] }}>
              {t(`priorities.${item.priority}`, { defaultValue: item.priority })}
            </span>
            {item.storyPoints !== null && <span>{t('pointsShort', { points: item.storyPoints })}</span>}
            {item.dueDate && (
              <span className={`inline-flex items-center gap-1 ${isOverdue(item.dueDate) ? 'font-bold text-red-600' : ''}`}>
                <CalendarDays className="size-3" aria-hidden="true" />
                {formatDueDay(item.dueDate, i18n.language)}
              </span>
            )}
            <ReopenBadge count={item.reopenCount} />
          </span>
        </div>
      </div>

      {status && (
        <span className="flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-bold whitespace-nowrap">
          <span className="size-2 rounded-full" style={{ backgroundColor: status.color }} />
          {status.name}
        </span>
      )}
      <div className="flex w-36 min-w-0">
        <CardAssignee
          item={item}
          members={props.members}
          canWrite={props.canWrite}
          onAssign={(assigneeId) => props.onAssign(item, assigneeId)}
        />
      </div>
      {trailing}
    </li>
  )
}
