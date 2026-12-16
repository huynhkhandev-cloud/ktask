import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  description: string
  actions?: ReactNode
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-2">
      <div>
        <h1 className="text-4xl leading-tight font-extrabold tracking-tighter md:text-5xl">{title}</h1>
        <p className="mt-2 max-w-prose text-text-muted">{description}</p>
      </div>
      {actions}
    </header>
  )
}
