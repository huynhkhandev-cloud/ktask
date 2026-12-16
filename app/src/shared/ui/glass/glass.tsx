import type { HTMLAttributes } from 'react'

export function Glass({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`lg ${className}`} />
}
