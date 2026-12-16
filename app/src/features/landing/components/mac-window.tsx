import type { ReactNode } from 'react'
import { Glass } from '../../../shared/ui/glass/glass'

export function MacWindow({
  title,
  className = '',
  children,
}: {
  title: string
  className?: string
  children: ReactNode
}) {
  return (
    <Glass className={`rounded-[26px] p-2 ${className}`}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center px-3 pt-1 pb-2.5">
        <div className="flex gap-2" aria-hidden="true">
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
        </div>
        <p className="text-xs font-semibold text-text-muted">{title}</p>
      </div>
      <div className="overflow-hidden rounded-[18px] bg-white">{children}</div>
    </Glass>
  )
}
