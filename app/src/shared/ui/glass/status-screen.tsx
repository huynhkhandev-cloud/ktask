import './glass.css'
import './status.css'
import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { LocaleSegment } from './locale-segment'
import { ThemeSwitch } from './theme-switch'
import { Wallpaper } from './wallpaper'

const ACTION = 'inline-flex h-12 items-center rounded-full px-7 text-sm font-bold transition-transform hover:-translate-y-0.5 active:scale-[0.97]'
export const STATUS_PRIMARY = `${ACTION} bg-[var(--cta)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_14px_28px_-12px_#d63a00]`
export const STATUS_SECONDARY = `${ACTION} lg`

/** One full screen for dead ends: a playful scene, what happened and a way out. */
export function StatusScreen({
  art,
  title,
  description,
  actions,
}: {
  art: ReactNode
  title: string
  description: string
  actions: ReactNode
}) {
  const reduce = useReducedMotion()
  const rise = (delay: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 28, filter: 'blur(10px)' } as const),
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { delay, duration: 0.7, ease: [0.16, 1, 0.3, 1] as const },
  })

  return (
    <div className="glass-scope relative flex h-dvh flex-col items-center justify-center gap-[clamp(14px,3.5dvh,32px)] overflow-hidden px-5 text-center">
      <Wallpaper />
      <a href="/" className="absolute top-4 left-4 z-10 flex items-center gap-2 font-extrabold tracking-tight">
        <img src="/favicon.svg" alt="" width={28} height={28} className="rounded-full" />
        Ktask
      </a>
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
        <LocaleSegment />
        <ThemeSwitch />
      </div>

      <div className="relative flex w-full justify-center">{art}</div>
      <motion.h1 {...rise(0.35)} className="relative text-[clamp(2rem,1rem+3.5vw,3.5rem)] leading-tight font-extrabold tracking-tighter text-balance">
        {title}
      </motion.h1>
      <motion.p {...rise(0.45)} className="relative max-w-md text-base text-text-muted text-pretty">
        {description}
      </motion.p>
      <motion.div {...rise(0.55)} className="relative flex flex-wrap justify-center gap-3">
        {actions}
      </motion.div>
    </div>
  )
}
