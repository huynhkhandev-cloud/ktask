import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  hint: string
}

export function EmptyState({ icon: Icon, title, hint }: EmptyStateProps) {
  return (
    <div className="mt-8 grid justify-items-start gap-3 border-l-2 border-accent bg-surface p-8">
      <Icon aria-hidden="true" className="size-8 text-accent" strokeWidth={1.5} />
      <h2 className="font-display text-xl font-medium">{title}</h2>
      <p className="max-w-prose text-text-muted">{hint}</p>
    </div>
  )
}
