import { motion, useReducedMotion } from 'motion/react'

const RADIUS = 52

/** A score out of 100 as a ring; the children sit in the middle. */
export function PerformanceRing({ score, className, children }: { score: number | null; className: string; children: React.ReactNode }) {
  const reduce = useReducedMotion()
  const value = Math.min(100, Math.max(0, score ?? 0))

  return (
    <div className={`relative grid shrink-0 place-items-center ${className}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={score === null ? '2 18' : undefined} className="stroke-accent/20" />
        {value > 0 && (
          <motion.circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            className="stroke-accent"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: value / 100 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
      </svg>
      {children}
    </div>
  )
}
