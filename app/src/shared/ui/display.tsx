import type { ReactNode } from 'react'

const SWATCHES = [
  'bg-orange-600 text-white',
  'bg-slate-700 text-white',
  'bg-emerald-700 text-white',
  'bg-blue-700 text-white',
  'bg-amber-700 text-white',
  'bg-indigo-700 text-white',
]

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function Avatar({
  id,
  name,
  src,
  size = 'md',
}: {
  id: string
  name: string
  src?: string | null
  size?: 'sm' | 'md' | 'lg'
}) {
  const dims =
    size === 'lg'
      ? 'size-16 text-lg'
      : size === 'sm'
        ? 'size-7 text-xs'
        : 'size-9 text-xs'

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${dims} shrink-0 rounded-full border border-line object-cover`}
      />
    )
  }

  const color = SWATCHES[hashString(id) % SWATCHES.length]
  return (
    <span
      aria-hidden="true"
      className={`${dims} ${color} inline-grid shrink-0 place-items-center rounded-full font-display font-semibold tracking-tight`}
    >
      {initialsOf(name)}
    </span>
  )
}

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'border-line bg-surface-muted text-text-muted',
  accent: 'border-accent/40 bg-accent-soft text-accent',
  success: 'border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300',
  warning: 'border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-300',
  danger: 'border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300',
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: BadgeTone
  children: ReactNode
}) {
  return (
    <span
      className={`rounded-full inline-flex items-center whitespace-nowrap border px-2 py-0.5 text-xs font-medium ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  )
}

export function Banner({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error'
  children: ReactNode
}) {
  const styles = {
    info: 'border-l-2 border-accent bg-surface text-text',
    success:
      'border-l-2 border-emerald-600 bg-emerald-600/10 text-emerald-800 dark:text-emerald-200',
    warning:
      'border-l-2 border-amber-500 bg-amber-500/10 text-amber-900 dark:text-amber-200',
    error: 'border-l-2 border-red-600 bg-red-600/10 text-red-800 dark:text-red-200',
  }[tone]

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`px-4 py-3 text-sm ${styles}`}
    >
      {children}
    </div>
  )
}
