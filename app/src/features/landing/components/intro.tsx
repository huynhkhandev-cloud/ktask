import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BrandLoader } from '../../../shared/ui/brand-loader'

const SEEN_KEY = 'ktask.intro'
const HOLD_MS = 1300

function alreadySeen() {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

/** A splash that lifts like a curtain, the first time the page opens in a tab. */
export function Intro() {
  const { t } = useTranslation('landing')
  const reduce = useReducedMotion()
  const [show, setShow] = useState(() => !alreadySeen())

  useEffect(() => {
    if (!show) return
    const timer = window.setTimeout(() => {
      setShow(false)
      try {
        window.sessionStorage.setItem(SEEN_KEY, '1')
      } catch {
        // The splash simply plays again next time.
      }
    }, HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [show])

  return (
    <AnimatePresence>
      {show && !reduce ? (
        <motion.div
          className="intro fixed inset-0 z-50"
          initial={false}
          animate={{ clipPath: 'circle(150% at 50% 50%)', opacity: 1 }}
          exit={{ clipPath: 'circle(0% at 50% 50%)', opacity: 0.4 }}
          transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
        >
          <BrandLoader note={t('ecosystem.badge')} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
