import { ChevronDown } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** A collapsible list block: the backlog itself, or one sprint. */
export function BacklogSection({
  title,
  meta,
  description,
  actions,
  children,
}: {
  title: string
  meta?: ReactNode
  description?: string | null
  actions?: ReactNode
  children: ReactNode
}) {
  const { t } = useTranslation('planning')
  const [isOpen, setOpen] = useState(true)

  return (
    <section className="grid gap-2 rounded-2xl bg-surface-muted p-3">
      <header className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={t('backlog.collapseAria', { name: title })}
            onClick={() => setOpen(!isOpen)}
            className="grid size-7 place-items-center rounded-full text-text-muted hover:bg-surface hover:text-text"
          >
            <ChevronDown className={`size-4 transition-transform ${isOpen ? '' : '-rotate-90'}`} aria-hidden="true" />
          </button>
          <h2 className="text-sm font-extrabold">{title}</h2>
          {meta}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        {description && <p className="w-full pl-9 text-xs text-text-muted">{description}</p>}
      </header>
      {isOpen && children}
    </section>
  )
}
