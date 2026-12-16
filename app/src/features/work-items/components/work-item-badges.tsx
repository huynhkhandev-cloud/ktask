import type { AnyWorkItemType, WorkItemPriority } from '@ktask/contracts'
import { RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../../shared/ui/display'

const TYPE_TONES: Record<AnyWorkItemType, 'neutral' | 'accent' | 'success' | 'warning' | 'danger'> = {
  Epic: 'accent',
  Story: 'success',
  Task: 'neutral',
  Bug: 'danger',
  Subtask: 'neutral',
}

const PRIORITY_TONES: Record<WorkItemPriority, 'neutral' | 'accent' | 'success' | 'warning' | 'danger'> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'neutral',
  Low: 'neutral',
}

export function WorkItemTypeBadge({ type }: { type: AnyWorkItemType }) {
  const { t } = useTranslation('workItems')
  return (
    <Badge tone={TYPE_TONES[type]}>
      {t(`types.${type}`, { defaultValue: type })}
    </Badge>
  )
}

export function WorkItemPriorityBadge({ priority }: { priority: WorkItemPriority }) {
  const { t } = useTranslation('workItems')
  return (
    <Badge tone={PRIORITY_TONES[priority]}>
      {t(`priorities.${priority}`, { defaultValue: priority })}
    </Badge>
  )
}

export function ReopenBadge({ count }: { count: number }) {
  const { t } = useTranslation('workItems')
  if (count <= 0) return null
  return (
    <Badge tone="warning">
      <RotateCcw className="mr-1 size-3" />
      {t('badges.reopened', { count })}
    </Badge>
  )
}
