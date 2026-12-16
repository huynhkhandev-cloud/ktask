import type { LucideIcon } from 'lucide-react'
import { CornerDownLeft } from 'lucide-react'

export function ResultRow({
  icon: Icon,
  tag,
  title,
  meta,
  active,
  onHover,
  onPick,
}: {
  icon?: LucideIcon
  tag?: string
  title: string
  meta?: string
  active?: boolean
  onHover?: () => void
  onPick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      onMouseMove={onHover}
      ref={active ? (node) => node?.scrollIntoView?.({ block: 'nearest' }) : undefined}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${active ? 'bg-accent-soft' : 'hover:bg-surface-muted'}`}
    >
      {Icon ? <Icon className="size-4 shrink-0 text-text-muted" aria-hidden="true" /> : null}
      {tag ? (
        <span className="shrink-0 rounded-md bg-surface-muted px-1.5 py-0.5 text-xs font-bold text-accent tabular-nums">{tag}</span>
      ) : null}
      <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
      {meta ? <span className="shrink-0 text-xs text-text-muted">{meta}</span> : null}
      {active ? <CornerDownLeft className="size-3.5 shrink-0 text-text-muted" aria-hidden="true" /> : null}
    </button>
  )
}
