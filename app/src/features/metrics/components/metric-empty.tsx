import type { LucideIcon } from 'lucide-react'
import { Button } from '../../../shared/ui/button'

export function MetricEmpty({
  icon: Icon,
  title,
  hint,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon
  title: string
  hint: string
  actionLabel?: string
  onAction: () => void
}) {
  return (
    <div className="grid justify-items-center gap-3 rounded-2xl bg-surface-muted px-4 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-surface text-accent">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="text-sm font-bold">{title}</p>
      <p className="max-w-sm text-xs text-text-muted">{hint}</p>
      {actionLabel && (
        <Button size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
