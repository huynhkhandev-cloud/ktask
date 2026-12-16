import type { WorkItemPriority, WorkItemSummaryDto } from '@ktask/contracts'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Badge } from '../../../shared/ui/display'
import { ReopenBadge, WorkItemPriorityBadge, WorkItemTypeBadge } from './work-item-badges'

const STRIPE: Record<WorkItemPriority, string> = {
  Critical: 'bg-red-500',
  High: 'bg-orange-500',
  Medium: 'bg-amber-400',
  Low: 'bg-sky-500',
}

export function TaskGroup({
  label,
  items,
  startOfToday,
}: {
  label: string
  items: WorkItemSummaryDto[]
  startOfToday: number
}) {
  const { t } = useTranslation('workItems')
  const { formatDate } = useFormatters()

  return (
    <section>
      <h2 className="flex items-center gap-2 px-3 pt-4 pb-2 text-xs font-extrabold text-text-muted">
        {label}
        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs text-text-muted tabular-nums">{items.length}</span>
      </h2>
      <ul className="grid gap-1">
        {items.map((item) => {
          const isOverdue = item.dueDate !== null && new Date(item.dueDate).getTime() < startOfToday
          return (
            <li key={item.id}>
              <Link
                to={`/projects/${item.projectId}/work-items/${item.id}`}
                className="flex items-stretch gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-surface-muted"
              >
                <span aria-hidden="true" className={`w-1 shrink-0 rounded-full ${STRIPE[item.priority]}`} />
                <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0 text-xs font-bold text-text-muted tabular-nums">{item.key}</span>
                    <span className="truncate text-sm font-bold">{item.title}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <ReopenBadge count={item.reopenCount} />
                    <WorkItemTypeBadge type={item.type} />
                    <WorkItemPriorityBadge priority={item.priority} />
                    {item.storyPoints !== null && <Badge>{t('pointsShort', { points: item.storyPoints })}</Badge>}
                    {item.dueDate && (
                      <Badge tone={isOverdue ? 'danger' : 'neutral'}>
                        {t('myTasks.dueBadge', { date: formatDate(item.dueDate) })}
                      </Badge>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
