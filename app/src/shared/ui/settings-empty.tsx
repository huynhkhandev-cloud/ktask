import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** One quiet line for a settings list that has nothing in it yet. */
export function SettingsEmpty({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-text-muted">
      <Icon className="size-4 shrink-0 text-accent" aria-hidden="true" />
      {children}
    </p>
  )
}
