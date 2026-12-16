import {
  BarChart3,
  BookOpen,
  FlaskConical,
  Gauge,
  Sparkles,
  Workflow as Automation,
} from 'lucide-react'
import { motion, type MotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Glass } from '../../../shared/ui/glass/glass'

// Six features, six widgets: the spans fill three rows of a six column grid.
// `from` is where each one flies in from before the grid snaps together.
const WIDGETS = [
  { id: 'tests', Icon: FlaskConical, tile: 'from-[#34d399] to-[#059669]', span: 'md:col-span-4', from: [-420, 140, -14] },
  { id: 'wiki', Icon: BookOpen, tile: 'from-[#60a5fa] to-[#2563eb]', span: 'md:col-span-2', from: [380, 60, 16] },
  { id: 'reports', Icon: BarChart3, tile: 'from-[#fb923c] to-[#d63a00]', span: 'md:col-span-2', from: [-360, 260, 12] },
  { id: 'metrics', Icon: Gauge, tile: 'from-[#2dd4bf] to-[#0f766e]', span: 'md:col-span-4', from: [440, 220, -10] },
  { id: 'automation', Icon: Automation, tile: 'from-[#fbbf24] to-[#b45309]', span: 'md:col-span-3', from: [-300, 380, -18] },
  { id: 'ai', Icon: Sparkles, tile: 'from-[#64748b] to-[#1e293b]', span: 'md:col-span-3', from: [300, 400, 14] },
] as const

export function Features() {
  const { t } = useTranslation('landing')
  const grid = useRef<HTMLUListElement>(null)
  const { scrollYProgress } = useScroll({ target: grid, offset: ['start end', 'start 0.18'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.35 })

  return (
    <section id="features" aria-labelledby="features-title" className="relative scroll-mt-24 px-4 py-24">
      <div className="mx-auto max-w-6xl">
        <h2 id="features-title" className="max-w-2xl text-3xl font-extrabold tracking-tight md:text-5xl">
          {t('features.title')}
        </h2>
        <ul ref={grid} className="mt-10 grid gap-4 md:grid-cols-6">
          {WIDGETS.map((widget) => (
            <Widget key={widget.id} progress={progress} {...widget} />
          ))}
        </ul>
      </div>
    </section>
  )
}

function Widget({ id, Icon, tile, span, from, progress }: (typeof WIDGETS)[number] & { progress: MotionValue<number> }) {
  const { t } = useTranslation('landing')
  const reduce = useReducedMotion()
  const [dx, dy, turn] = reduce ? [0, 0, 0] : from
  const x = useTransform(progress, [0, 1], [dx, 0])
  const y = useTransform(progress, [0, 1], [dy, 0])
  const rotate = useTransform(progress, [0, 1], [turn, 0])
  const scale = useTransform(progress, [0, 1], [reduce ? 1 : 0.7, 1])
  const opacity = useTransform(progress, [0, 0.7], [reduce ? 1 : 0, 1])

  return (
    <motion.li style={{ x, y, rotate, scale, opacity }} className={span}>
      <Glass className="h-full rounded-[28px] p-7">
        <span className={`grid size-12 place-items-center rounded-[14px] bg-gradient-to-b text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_6px_14px_-6px_rgb(0_0_0/0.4)] ${tile}`}>
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <h3 className="mt-8 text-xl font-bold">{t(`features.${id}.title`)}</h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-text-muted">{t(`features.${id}.body`)}</p>
      </Glass>
    </motion.li>
  )
}
