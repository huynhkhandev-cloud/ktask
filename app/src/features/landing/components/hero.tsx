import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import dashboardShot from '../../../assets/screens/dashboard.jpg'
import { KworksBadge } from './kworks-badge'
import { FloatingNotes } from './floating-notes'
import { PrimaryLink } from '../../../shared/ui/glass/links'
import { MacWindow } from '../../../shared/ui/glass/mac-window'

export function Hero({ signedIn }: { signedIn: boolean }) {
  const reduce = useReducedMotion()
  return reduce ? <StillHero signedIn={signedIn} /> : <CinematicHero signedIn={signedIn} />
}

/**
 * Pinned while you scroll: the headline recedes, the window rises out of a deep
 * tilt, then its notifications burst out of it.
 */
function CinematicHero({ signedIn }: { signedIn: boolean }) {
  const track = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] })
  const progress = useSpring(scrollYProgress, { stiffness: 130, damping: 28, mass: 0.35 })

  const titleY = useTransform(progress, [0, 0.35], [0, -150])
  const titleScale = useTransform(progress, [0, 0.35], [1, 0.86])
  const titleOpacity = useTransform(progress, [0.05, 0.3], [1, 0])
  const titleEvents = useTransform(progress, (value) => (value > 0.2 ? 'none' : 'auto'))

  const windowY = useTransform(progress, [0, 0.5], ['46dvh', '0dvh'])
  const rotateX = useTransform(progress, [0, 0.5], [42, 0])
  const scale = useTransform(progress, [0, 0.5, 0.75, 1], [0.8, 1, 0.94, 0.94])

  return (
    <section ref={track} aria-labelledby="hero-title" className="relative h-[260dvh]">
      <div className="sticky top-0 h-dvh overflow-hidden [perspective:1400px]">
        <motion.div
          style={{ y: titleY, scale: titleScale, opacity: titleOpacity, pointerEvents: titleEvents }}
          className="relative z-10 px-4 pt-28"
        >
          <Headline signedIn={signedIn} />
        </motion.div>
        <div className="pointer-events-none absolute inset-0 grid place-items-center [perspective:1400px]">
          <motion.div
            style={{ y: windowY, rotateX, scale, transformOrigin: '50% 0%' }}
            className="w-[min(960px,92vw,calc((100dvh-220px)*1.7))]"
          >
            <Shot />
          </motion.div>
        </div>
        <FloatingNotes progress={progress} />
      </div>
    </section>
  )
}

function StillHero({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="hero-title" className="relative px-4 pt-28 pb-24">
      <Headline signedIn={signedIn} />
      <div className="mx-auto mt-12 max-w-5xl">
        <Shot />
      </div>
    </section>
  )
}

function Shot() {
  const { t } = useTranslation('landing')
  return (
    <MacWindow title={t('windows.dashboard')}>
      <img src={dashboardShot} alt={t('windows.dashboardAlt')} width={1150} height={660} fetchPriority="high" className="block h-auto w-full" />
    </MacWindow>
  )
}

function Headline({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation('landing')
  const words = t('hero.title').split(' ')

  return (
    <div className="mx-auto max-w-5xl text-center">
      <KworksBadge />
      <h1 id="hero-title" className="mx-auto max-w-4xl text-4xl leading-[1.12] font-extrabold tracking-tight text-balance md:text-6xl">
        {words.map((word, index) => (
          <Word key={`${word}-${index}`} word={word} index={index} last={index === words.length - 1} />
        ))}
      </h1>
      <p className="mx-auto mt-5 max-w-xl text-base text-text-muted md:text-lg">{t('hero.subtitle')}</p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <PrimaryLink to={signedIn ? '/dashboard' : '/register'}>
          {t(signedIn ? 'cta.open' : 'cta.create')}
        </PrimaryLink>
        <a href="#workflow" className="lg inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold">
          {t('cta.tour')}
        </a>
      </div>
    </div>
  )
}

/** Each word condenses out of a blur, one after another. */
function Word({ word, index, last }: { word: string; index: number; last: boolean }) {
  const reduce = useReducedMotion()
  return (
    <>
      <motion.span
        className="inline-block"
        initial={reduce ? false : { opacity: 0, y: 40, filter: 'blur(14px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.8, delay: 0.08 * index, ease: [0.16, 1, 0.3, 1] }}
      >
        {word}
      </motion.span>
      {last ? null : ' '}
    </>
  )
}
