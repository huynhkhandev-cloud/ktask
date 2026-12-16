import { motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Glass } from './glass'
import { IslandNav } from './island-nav'
import { PrimaryLink } from './links'
import { LocaleSegment } from './locale-segment'
import { ThemeSwitch } from './theme-switch'

const SPRING = { type: 'spring', stiffness: 260, damping: 30 } as const

/** Three drops of glass that flow together into one island once you scroll. */
export function MenuBar({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation('common')
  const { scrollY, scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28 })
  const [merged, setMerged] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => setMerged(y > 60))

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-3">
      <div className={`mx-auto flex max-w-6xl items-center ${merged ? 'justify-center gap-1.5' : 'justify-between gap-2'}`}>
        <motion.div layout transition={SPRING} className="pointer-events-auto">
          <Glass className="lg-strong flex h-14 items-center rounded-full px-3 sm:pr-5">
            <Link to="/" aria-label="Ktask" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
              <span className="relative grid size-9 place-items-center">
                {/* How far down the page you are; the scrollbar is hidden here. */}
                <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
                  <motion.circle cx="18" cy="18" r="16.5" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" style={{ pathLength: progress }} />
                </svg>
                <img src="/favicon.svg" alt="" width={24} height={24} className="rounded-full" />
              </span>
              <span className="hidden leading-none sm:block">
                Ktask
                <span className="mt-1 block text-[10px] font-semibold text-text-muted">by Kworks</span>
              </span>
            </Link>
          </Glass>
        </motion.div>
        <motion.div layout transition={SPRING} className="pointer-events-auto hidden lg:block">
          <Glass className="lg-strong flex h-14 items-center rounded-full px-2">
            <IslandNav />
          </Glass>
        </motion.div>
        <motion.div layout transition={SPRING} className="pointer-events-auto">
          <Glass className="lg-strong flex h-14 items-center gap-2 rounded-full px-2.5">
            <LocaleSegment />
            <ThemeSwitch />
            {signedIn ? (
              <PrimaryLink to="/dashboard">{t('site.cta.open')}</PrimaryLink>
            ) : (
              <>
                <Link to="/login" className="px-2 text-sm font-semibold whitespace-nowrap">
                  {t('site.cta.signIn')}
                </Link>
                <span className="hidden md:block">
                  <PrimaryLink to="/register">{t('site.cta.create')}</PrimaryLink>
                </span>
              </>
            )}
          </Glass>
        </motion.div>
      </div>
    </header>
  )
}
