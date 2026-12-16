import { motion } from 'motion/react'
import type { ReactNode } from 'react'

/** One filter in the window's side list; the highlight slides between them. */
export function RailItem({
  group,
  selected,
  mark,
  label,
  onSelect,
}: {
  group: string
  selected: boolean
  mark: ReactNode
  label: string
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`relative isolate flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-1.5 text-left text-sm font-bold ${selected ? '' : 'hover:bg-surface'}`}
    >
      {selected && (
        <motion.span
          layoutId={`projects-${group}`}
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          className="absolute inset-0 -z-10 rounded-2xl bg-accent-soft"
        />
      )}
      {mark}
      <span className="max-w-40 truncate whitespace-nowrap">{label}</span>
    </button>
  )
}
