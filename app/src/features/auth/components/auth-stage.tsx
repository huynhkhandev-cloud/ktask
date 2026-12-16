import { motion, useReducedMotion } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'

const EASE = [0.16, 1, 0.3, 1] as const

/** Slides the next form in while the panel glides to its new height. */
export function AuthStage({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  const content = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | 'auto'>('auto')
  const from = pathname === '/register' ? 28 : -28

  useEffect(() => {
    const node = content.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setHeight(node.offsetHeight))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    // The negative margins leave room for button shadows inside the clipped box.
    <motion.div
      initial={false}
      animate={{ height }}
      transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
      className="auth-stage overflow-hidden"
    >
      <div ref={content} className="auth-stage-body">
        <motion.div
          key={pathname}
          initial={reduce ? false : { opacity: 0, x: from }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
        >
          {children}
        </motion.div>
      </div>
    </motion.div>
  )
}
