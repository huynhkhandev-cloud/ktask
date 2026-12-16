import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { ArrowUpRight, Briefcase, SquareKanban, UserRound } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Glass } from '../../../shared/ui/glass/glass'
import { KWORKS_URL, KworksMark } from '../../../shared/ui/glass/kworks'

const PRODUCTS = [
  { id: 'jobs', Icon: Briefcase, tile: 'bg-[#2563eb]', from: [-220, 60] },
  { id: 'ktask', Icon: SquareKanban, tile: 'bg-[#d63a00]', from: [0, 220] },
  { id: 'kjobs', Icon: UserRound, tile: 'bg-[#059669]', from: [220, 60] },
] as const

/** Kworks at the centre, its products flying into orbit as you arrive. */
export function Ecosystem() {
  const { t } = useTranslation('landing')
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] })
  const progress = useSpring(scrollYProgress, { stiffness: 110, damping: 24 })
  const spin = useTransform(progress, [0, 1], [reduce ? 0 : -160, 0])
  const core = useTransform(progress, [0, 1], [reduce ? 1 : 0.4, 1])

  return (
    <section ref={ref} id="ecosystem" aria-labelledby="ecosystem-title" className="relative scroll-mt-24 overflow-hidden px-4 py-24">
      <div className="mx-auto max-w-5xl text-center">
        <h2 id="ecosystem-title" className="text-3xl font-extrabold tracking-tight text-balance md:text-5xl">
          {t('ecosystem.title')}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-text-muted">{t('ecosystem.body')}</p>
        <div className="relative mx-auto mt-10 grid size-60 place-items-center">
          <motion.span aria-hidden="true" style={{ rotate: spin }} className="orbit absolute inset-0 rounded-full" />
          <motion.span aria-hidden="true" style={{ rotate: spin, scale: core }} className="orbit absolute inset-7 rounded-full" />
          <motion.div style={{ scale: core }}>
            <a href={KWORKS_URL} target="_blank" rel="noreferrer">
              <Glass className="lg-strong grid size-32 place-content-center justify-items-center gap-1 rounded-full">
                <KworksMark className="size-12" />
                <span className="text-lg font-extrabold">Kworks</span>
              </Glass>
            </a>
          </motion.div>
        </div>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {PRODUCTS.map((product) => (
            <Product key={product.id} progress={progress} {...product} />
          ))}
        </ul>
        <a href={KWORKS_URL} target="_blank" rel="noreferrer" className="lg mt-9 inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-bold">
          {t('ecosystem.visit')}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}

function Product({ id, Icon, tile, from, progress }: (typeof PRODUCTS)[number] & { progress: ReturnType<typeof useSpring> }) {
  const { t } = useTranslation('landing')
  const reduce = useReducedMotion()
  const x = useTransform(progress, [0, 1], [reduce ? 0 : from[0], 0])
  const y = useTransform(progress, [0, 1], [reduce ? 0 : from[1], 0])
  const opacity = useTransform(progress, [0.1, 0.8], [reduce ? 1 : 0, 1])
  const here = id === 'ktask'

  return (
    <motion.li style={{ x, y, opacity }}>
      <Glass className={`h-full rounded-[28px] p-6 text-left ${here ? 'ring-2 ring-[var(--accent)]' : ''}`}>
        <div className="flex items-center justify-between">
          <span className={`grid size-11 place-items-center rounded-[14px] text-white ${tile}`}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          {here ? (
            <span className="rounded-full bg-[var(--cta)] px-3 py-1 text-xs font-bold text-white">{t('ecosystem.here')}</span>
          ) : null}
        </div>
        <h3 className="mt-5 text-xl font-bold">{t(`ecosystem.${id}.title`)}</h3>
        <p className="mt-1.5 text-sm text-text-muted">{t(`ecosystem.${id}.body`)}</p>
      </Glass>
    </motion.li>
  )
}
