import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function SettingsCard({
  icon: Icon,
  title,
  description,
  aside,
  children,
}: {
  icon: LucideIcon
  title: ReactNode
  description?: ReactNode
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <header className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-muted text-accent">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="grid min-w-0 flex-1 gap-0.5">
          <h2 className="text-base font-extrabold">{title}</h2>
          {description && <p className="text-xs text-text-muted">{description}</p>}
        </div>
        {aside}
      </header>
      {children}
    </section>
  )
}
