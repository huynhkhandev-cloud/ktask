import type { SprintMemberCapacityDto, SprintDto } from '@ktask/contracts'
import { CheckCircle2, Play, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../shared/ui/button'
import { Avatar, Badge } from '../../../shared/ui/display'
import { BacklogSection } from './backlog-section'

export function SprintSection({
  sprint,
  canManage,
  showCapacity,
  capacities,
  isStarting,
  isClosing,
  onToggleCapacity,
  onStart,
  onClose,
  onSaveCapacity,
  children,
}: {
  sprint: SprintDto
  canManage: boolean
  showCapacity: boolean
  capacities?: SprintMemberCapacityDto[]
  isStarting: boolean
  isClosing: boolean
  onToggleCapacity: () => void
  onStart: () => void
  onClose: () => void
  onSaveCapacity: (userId: string, hours: number) => void
  children: ReactNode
}) {
  const { t } = useTranslation('planning')
  const percent = sprint.totalPoints > 0 ? Math.round((sprint.completedPoints / sprint.totalPoints) * 100) : 0
  const tone = sprint.status === 'Active' ? 'success' : sprint.status === 'Completed' ? 'neutral' : 'accent'

  return (
    <BacklogSection
      title={sprint.name}
      meta={
        <>
          <Badge tone={tone}>{t(`sprintStatus.${sprint.status}`, { defaultValue: sprint.status })}</Badge>
          <span className="text-xs text-text-muted tabular-nums">
            {t('backlog.sprintSummary', {
              itemCount: sprint.itemCount,
              completedPoints: sprint.completedPoints,
              totalPoints: sprint.totalPoints,
            })}
          </span>
          {sprint.totalPoints > 0 && (
            <span
              role="progressbar"
              aria-label={t('backlog.progress')}
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 w-28 overflow-hidden rounded-full bg-surface"
            >
              <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${percent}%` }} />
            </span>
          )}
        </>
      }
      description={sprint.goal}
      actions={
        <>
          <Button variant="secondary" size="sm" onClick={onToggleCapacity}>
            <Users className="size-3.5" />
            {t('backlog.capacity')}
          </Button>
          {canManage && sprint.status === 'Planning' && (
            <Button size="sm" disabled={isStarting} onClick={onStart}>
              <Play className="size-3.5" />
              {t('backlog.startSprint')}
            </Button>
          )}
          {canManage && sprint.status === 'Active' && (
            <Button variant="secondary" size="sm" disabled={isClosing} onClick={onClose}>
              <CheckCircle2 className="size-3.5" />
              {t('backlog.completeSprint')}
            </Button>
          )}
        </>
      }
    >
      {showCapacity && capacities && (
        <div className="grid gap-2 rounded-xl bg-surface p-3">
          <p className="text-xs font-bold">{t('backlog.capacityHeading')}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {capacities.map((cap) => (
              <div key={cap.userId} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar id={cap.userId} name={cap.displayName} src={cap.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-bold">{cap.displayName}</p>
                    <p className={`tabular-nums ${cap.allocatedHours > cap.capacityHours ? 'font-bold text-red-600' : 'text-text-muted'}`}>
                      {t('backlog.capacityStats', {
                        allocatedHours: cap.allocatedHours,
                        capacityHours: cap.capacityHours,
                        allocatedPoints: cap.allocatedPoints,
                      })}
                    </p>
                  </div>
                </div>
                {canManage && (
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    defaultValue={cap.capacityHours}
                    aria-label={t('backlog.capacityHoursAria', { name: cap.displayName })}
                    onBlur={(e) => {
                      const next = Number(e.target.value)
                      if (Number.isFinite(next) && next !== cap.capacityHours) onSaveCapacity(cap.userId, next)
                    }}
                    className="w-16 rounded-lg border border-line bg-surface px-2 py-1 text-right text-xs"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {children}
    </BacklogSection>
  )
}
