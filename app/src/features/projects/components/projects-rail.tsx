import { PROJECT_STATUSES, type ProjectGroupDto } from '@ktask/contracts'
import { Archive, CircleCheck, FolderKanban, Layers, type LucideIcon, PauseCircle, PlayCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../shared/ui/button'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { RailItem } from './rail-item'

const STATUS_MARKS: Record<string, { Icon: LucideIcon; color: string }> = {
  All: { Icon: FolderKanban, color: '#475569' },
  Active: { Icon: PlayCircle, color: '#d63a00' },
  OnHold: { Icon: PauseCircle, color: '#b45309' },
  Completed: { Icon: CircleCheck, color: '#15803d' },
  Archived: { Icon: Archive, color: '#64748b' },
}

export function ProjectsRail({
  status,
  group,
  groups,
  canAdmin,
  onStatus,
  onGroup,
  onManageGroups,
}: {
  status: string
  group: string
  groups: ProjectGroupDto[]
  canAdmin: boolean
  onStatus: (value: string) => void
  onGroup: (value: string) => void
  onManageGroups: () => void
}) {
  const { t } = useTranslation('projects')
  const heading = 'px-2 text-xs font-extrabold text-text-muted max-lg:sr-only'
  const groupOptions = [
    { id: '', name: t('list.filters.allGroups'), color: '#475569' },
    ...groups.map((g) => ({ id: g.id, name: g.name, color: g.color })),
    { id: '__none__', name: t('list.filters.ungrouped'), color: '#94a3b8' },
  ]

  return (
    <div className="flex min-w-0 flex-col gap-3 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
      <TrafficLights />
      <h1 className="px-2 text-2xl font-extrabold tracking-tight">{t('list.title')}</h1>

      <p className={heading}>{t('list.statusLabel')}</p>
      <div className="flex gap-1 overflow-x-auto lg:grid">
        {['All', ...PROJECT_STATUSES].map((value) => {
          const mark = STATUS_MARKS[value] ?? STATUS_MARKS.All
          return (
            <RailItem
              key={value}
              group="status"
              selected={status === value}
              onSelect={() => onStatus(value)}
              label={value === 'All' ? t('list.filters.allStatuses') : t(`enums.statuses.${value}`, { defaultValue: value })}
              mark={
                <span className="grid size-7 shrink-0 place-items-center rounded-full text-white" style={{ backgroundColor: mark.color }}>
                  <mark.Icon className="size-3.5" aria-hidden="true" />
                </span>
              }
            />
          )
        })}
      </div>

      <p className={`${heading} mt-2`}>{t('list.groupLabel')}</p>
      <div className="flex gap-1 overflow-x-auto lg:grid">
        {groupOptions.map((option) => (
          <RailItem
            key={option.id}
            group="group"
            selected={group === option.id}
            onSelect={() => onGroup(option.id)}
            label={option.name}
            mark={<span aria-hidden="true" className="mx-2 size-3 shrink-0 rounded-full" style={{ backgroundColor: option.color }} />}
          />
        ))}
      </div>

      {canAdmin && (
        <Button variant="secondary" size="sm" className="mt-auto max-lg:self-start" onClick={onManageGroups}>
          <Layers className="size-3.5" aria-hidden="true" />
          {t('list.projectGroupsButton')}
        </Button>
      )}
    </div>
  )
}
