import { type MotionValue, motion, useReducedMotion, useTransform } from 'motion/react'
import { Bug, CircleCheck, FlaskConical, type LucideIcon } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Glass } from '../../../shared/ui/glass/glass'

export interface Pointer {
  x: MotionValue<number>
  y: MotionValue<number>
}

interface FloatingProps {
  pointer: Pointer
  bounds: RefObject<HTMLDivElement | null>
  depth: number
  tilt: number
  className: string
  children: ReactNode
}

/** A card that drifts against the pointer and can be thrown around the desk. */
export function Floating({ pointer, bounds, depth, tilt, className, children }: FloatingProps) {
  const reduce = useReducedMotion()
  const x = useTransform(pointer.x, (value) => (reduce ? 0 : value * depth))
  const y = useTransform(pointer.y, (value) => (reduce ? 0 : value * depth))

  return (
    <motion.div style={{ x, y }} className={`desk-widget absolute hidden lg:block ${className}`}>
      <motion.div
        drag
        dragConstraints={bounds}
        dragElastic={0.18}
        initial={reduce ? false : { opacity: 0, scale: 0.5, rotate: tilt * 3 }}
        animate={{ opacity: 1, scale: 1, rotate: tilt }}
        whileHover={{ scale: 1.04 }}
        whileDrag={{ scale: 1.1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
        className="cursor-grab active:cursor-grabbing"
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

const NOTES = {
  review: { Icon: CircleCheck, tile: 'bg-[#059669]' },
  test: { Icon: FlaskConical, tile: 'bg-[#2563eb]' },
  bug: { Icon: Bug, tile: 'bg-[#dc2626]' },
} satisfies Record<string, { Icon: LucideIcon; tile: string }>

export function NoteCard({ id }: { id: keyof typeof NOTES }) {
  const { t } = useTranslation('auth')
  const { Icon, tile } = NOTES[id]

  return (
    <Glass className="flex w-60 items-center gap-3 rounded-[22px] p-3.5">
      <span className={`grid size-10 shrink-0 place-items-center rounded-[12px] text-white ${tile}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-sm font-bold">{t(`layout.notes.${id}.title`)}</span>
        <span className="block text-xs text-text-muted">{t(`layout.notes.${id}.body`)}</span>
      </span>
    </Glass>
  )
}

/** A watch-style ring for the sample sprint. */
export function SprintRing() {
  const { t } = useTranslation('auth')

  return (
    <Glass className="grid w-44 justify-items-center gap-2 rounded-[28px] p-5">
      <svg viewBox="0 0 80 80" className="size-24 -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r="32" fill="none" stroke="currentColor" strokeWidth="9" className="opacity-10" />
        <motion.circle
          cx="40"
          cy="40"
          r="32"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="9"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 0.7 }}
          transition={{ duration: 1.6, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <p className="text-sm font-bold">{t('layout.sprint.title')}</p>
      <p className="text-xs text-text-muted">{t('layout.sprint.body')}</p>
    </Glass>
  )
}
