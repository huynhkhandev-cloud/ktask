import { KeyRound, Zap } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'

const TILTS = [-9, 5, -4]

/** A glass block that drops in, can be thrown, and springs back home. */
function Toss({ index, className, children }: { index: number; className: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  const tilt = TILTS[index % TILTS.length]

  return (
    <motion.div
      drag
      dragSnapToOrigin
      dragElastic={0.7}
      initial={reduce ? false : { opacity: 0, y: -220, rotate: tilt * 4 }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      whileHover={{ scale: 1.06, rotate: 0 }}
      whileDrag={{ scale: 1.15 }}
      transition={{ type: 'spring', stiffness: 190, damping: 13, delay: index * 0.12 }}
      className="cursor-grab active:cursor-grabbing"
    >
      <div className="status-bob" style={{ animationDelay: `${index * -1.4}s` }}>
        <div className={`lg lg-strong grid place-items-center ${className}`}>{children}</div>
      </div>
    </motion.div>
  )
}

/** The error number as three blocks; a zero in the middle becomes the logo. */
export function CodeTiles({ code }: { code: string }) {
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-5" aria-hidden="true">
      {[...code].map((digit, index) => (
        <Toss
          key={index}
          index={index}
          className={`size-24 sm:size-36 ${index === 1 ? 'rounded-full' : 'rounded-[28px]'}`}
        >
          {index === 1 && digit === '0' ? (
            <span className="relative grid place-items-center">
              <span className="status-halo absolute size-20 rounded-full border-2 border-accent sm:size-28" />
              <img src="/favicon.svg" alt="" draggable={false} className="size-14 rounded-full sm:size-20" />
            </span>
          ) : (
            <span className="bg-gradient-to-b from-[#ffb547] to-[#e03e00] bg-clip-text text-7xl font-extrabold text-transparent sm:text-8xl">
              {digit}
            </span>
          )}
        </Toss>
      ))}
    </div>
  )
}

/** Ktask on one side, the sign-in key on the other, and the line broken between. */
export function BrokenLink() {
  return (
    <div className="flex w-full max-w-lg items-center" aria-hidden="true">
      <Toss index={0} className="size-24 rounded-[28px] sm:size-28">
        <img src="/favicon.svg" alt="" draggable={false} className="size-14 rounded-full sm:size-16" />
      </Toss>
      <span className="status-wire" />
      <span className="status-spark relative mx-1 grid size-14 shrink-0 place-items-center rounded-full bg-[#ffb547] text-[#7c2d12] shadow-[0_0_32px_6px_rgb(255_181_71/0.55)]">
        <span className="status-halo absolute inset-0 rounded-full border-2 border-[#ffb547]" />
        <Zap className="size-7 fill-current" />
      </span>
      <span className="status-wire is-dead" />
      <Toss index={1} className="size-24 rounded-[28px] sm:size-28">
        <KeyRound className="size-12 text-text-muted" />
      </Toss>
    </div>
  )
}
