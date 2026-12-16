import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Avatar } from '../../../shared/ui/display'
import { type ItemGroup, progressPercent } from '../lib/grouping'
import { useGroupLabel } from './use-group-label'
import { useProjectContext } from '../../projects'

/** Header of one group: name, size and how much of it is done. */
export function GroupHeader({
  group,
  isOpen,
  onToggle,
  compact = false,
}: {
  group: ItemGroup
  isOpen: boolean
  onToggle: () => void
  compact?: boolean
}) {
  const { t } = useTranslation('planning')
  const { project, members } = useProjectContext()
  const labelOf = useGroupLabel()
  const label = labelOf(group)
  const percent = progressPercent(group)
  const member = group.mode === 'assignee' ? members.find((m) => m.userId === group.key) : null
  const name = group.epic ? (
    <Link
      to={`/projects/${project.id}/work-items/${group.epic.id}`}
      className="min-w-0 truncate text-sm font-extrabold hover:text-accent"
    >
      <span className="mr-2 font-mono text-xs font-bold text-text-muted">{group.epic.key}</span>
      {label}
    </Link>
  ) : (
    <span className="min-w-0 truncate text-sm font-extrabold">{label}</span>
  )

  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${compact ? 'px-1' : 'px-2'} py-1.5`}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={t('group.toggleAria', { name: label })}
        onClick={onToggle}
        className="grid size-6 shrink-0 place-items-center rounded-full text-text-muted hover:bg-surface hover:text-text"
      >
        <ChevronDown className={`size-4 transition-transform ${isOpen ? '' : '-rotate-90'}`} aria-hidden="true" />
      </button>
      {member ? (
        <Avatar id={member.userId} name={member.displayName} src={member.avatarUrl} size="sm" />
      ) : group.color ? (
        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: group.color }} />
      ) : null}
      {name}
      <span className="text-xs font-bold text-text-muted tabular-nums">
        {t('group.count', { count: group.items.length })}
      </span>
      {group.items.length > 0 && (
        <>
          <span
            role="progressbar"
            aria-label={t('group.progress')}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 w-24 overflow-hidden rounded-full bg-surface"
          >
            <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${percent}%` }} />
          </span>
          <span className="text-xs text-text-muted tabular-nums">
            {t('group.done', { done: group.doneCount, total: group.items.length })}
            {group.points > 0 ? ` · ${t('group.points', { done: group.donePoints, total: group.points })}` : ''}
          </span>
        </>
      )}
    </div>
  )
}
