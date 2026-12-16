import { type MotionValue, motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import backlogShot from '../../../assets/screens/backlog.jpg'
import boardShot from '../../../assets/screens/board.jpg'
import dashboardShot from '../../../assets/screens/dashboard.jpg'
import { MacWindow } from '../../../shared/ui/glass/mac-window'

const STEPS = [
  { id: 'plan', image: backlogShot },
  { id: 'build', image: boardShot },
  { id: 'follow', image: dashboardShot },
] as const

type Step = (typeof STEPS)[number]

export function Workflow() {
  const { t } = useTranslation('landing')
  const reduce = useReducedMotion()

  return (
    <section id="workflow" aria-labelledby="workflow-title" className="relative">
      <h2 id="workflow-title" className="mx-auto max-w-4xl px-4 pt-16 text-center text-3xl font-extrabold tracking-tight text-balance md:text-5xl">
        {t('workflow.title')}
      </h2>
      {reduce ? null : <Carousel />}
      {/* Small screens, and anyone who asked for less motion, get a plain list. */}
      <ol className={`mx-auto grid max-w-3xl gap-14 px-4 py-14 ${reduce ? '' : 'lg:hidden'}`}>
        {STEPS.map((step) => (
          <li key={step.id}>
            <Caption id={step.id} />
            <MacWindow title={t(`workflow.${step.id}.title`)} className="mt-5">
              <img src={step.image} alt={t(`workflow.${step.id}.alt`)} loading="lazy" className="block h-auto w-full" />
            </MacWindow>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Vertical scrolling turns a row of windows, each swinging in from the side. */
function Carousel() {
  const track = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] })
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.35 })
  // Each window rests in the middle for a moment before the next one comes.
  const x = useTransform(progress, [0, 0.14, 0.4, 0.6, 0.86, 1], ['0vw', '0vw', '-100vw', '-100vw', '-200vw', '-200vw'])
  const wordsX = useTransform(progress, [0, 1], ['10vw', '-190vw'])

  return (
    <div ref={track} className="relative hidden h-[360dvh] lg:block">
      <div className="sticky top-0 h-dvh overflow-hidden">
        <motion.div aria-hidden="true" style={{ x: wordsX }} className="absolute top-[12dvh] left-0 flex w-max">
          {STEPS.map((step) => (
            <GhostWord key={step.id} id={step.id} />
          ))}
        </motion.div>
        <motion.ol style={{ x }} className="flex h-full w-[300vw]">
          {STEPS.map((step, index) => (
            <Panel key={step.id} step={step} progress={progress} at={index / 2} />
          ))}
        </motion.ol>
      </div>
    </div>
  )
}

function GhostWord({ id }: { id: Step['id'] }) {
  const { t } = useTranslation('landing')
  return <p className="ghost-word w-[95vw] text-center text-[13vw] font-extrabold whitespace-nowrap">{t(`workflow.${id}.title`)}</p>
}

function Panel({ step, progress, at }: { step: Step; progress: MotionValue<number>; at: number }) {
  const { t } = useTranslation('landing')
  const around = [at - 0.5, at, at + 0.5]
  const rotateY = useTransform(progress, around, [-42, 0, 42])
  const scale = useTransform(progress, around, [0.72, 1, 0.72])
  const opacity = useTransform(progress, around, [0.25, 1, 0.25])

  return (
    <li className="flex h-full w-screen flex-col items-center justify-center gap-5 pt-14 [perspective:1300px]">
      <motion.div style={{ rotateY, scale, opacity }} className="w-[min(960px,74vw,calc((100dvh-320px)*1.75))]">
        <MacWindow title={t(`workflow.${step.id}.title`)}>
          <img src={step.image} alt={t(`workflow.${step.id}.alt`)} className="block h-auto w-full" />
        </MacWindow>
      </motion.div>
      <motion.div style={{ opacity }} className="text-center">
        <Caption id={step.id} />
      </motion.div>
    </li>
  )
}

function Caption({ id }: { id: Step['id'] }) {
  const { t } = useTranslation('landing')
  return (
    <>
      <h3 className="text-2xl font-bold">{t(`workflow.${id}.title`)}</h3>
      <p className="mx-auto mt-1.5 max-w-lg text-text-muted">{t(`workflow.${id}.body`)}</p>
    </>
  )
}
