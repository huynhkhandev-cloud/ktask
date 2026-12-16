import type { MemberPerformanceScoreDto, PerformanceComponentDto } from '@ktask/contracts'
import { ArrowRight, CalendarCheck, Gauge, type LucideIcon, ShieldCheck, Sparkles, TimerOff } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Avatar, Badge } from '../../../shared/ui/display'
import './score-details.css'

const RADIUS = 52
const TONE = { high: 'success', medium: 'warning', low: 'danger' } as const

const PARTS: Record<PerformanceComponentDto['key'], { icon: LucideIcon; slot: string }> = {
  onTime: { icon: CalendarCheck, slot: 'score-blue' },
  quality: { icon: ShieldCheck, slot: 'score-aqua' },
  output: { icon: Gauge, slot: 'score-yellow' },
  overdueControl: { icon: TimerOff, slot: 'score-violet' },
}

const clamp = (value: number) => Math.min(100, Math.max(0, value))
const EASE = [0.16, 1, 0.3, 1] as const

/** The server explains each part in English; its figures are retold in the reader's language. */
function figuresOf(component: PerformanceComponentDto) {
  const numbers = component.explanation.match(/\d+(\.\d+)?/g) ?? []
  // The quality sentence opens with the "100" of its formula.
  const [a, b] = component.key === 'quality' ? numbers.slice(1) : numbers
  return { a, b }
}

function Hero({ data }: { data: MemberPerformanceScoreDto }) {
  const { t } = useTranslation('analytics')
  const reduce = useReducedMotion()
  const hasScore = data.score !== null

  return (
    <div className="flex flex-wrap items-center gap-8 rounded-[28px] border border-line bg-surface p-6 sm:p-8">
      <div className="relative grid size-40 shrink-0 place-items-center">
        <svg viewBox="0 0 120 120" aria-hidden="true" className="absolute inset-0 -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={hasScore ? undefined : '2 18'}
            className="stroke-accent/20"
          />
          {data.score !== null && data.score > 0 && (
            <motion.circle
              cx="60"
              cy="60"
              r={RADIUS}
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              className="stroke-accent"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: clamp(data.score) / 100 }}
              transition={{ duration: 0.9, ease: EASE }}
            />
          )}
        </svg>
        {hasScore ? (
          <span className="text-5xl font-extrabold tracking-tighter">{data.score}</span>
        ) : (
          <Sparkles className="size-10 text-accent" aria-label={t('scoreCard.noScore')} />
        )}
      </div>

      <div className="grid min-w-0 flex-1 basis-72 justify-items-start gap-3">
        <div className="flex items-center gap-3">
          <Avatar id={data.userId} name={data.displayName} src={data.avatarUrl} size="sm" />
          <p className="text-sm font-bold text-text-muted">{data.displayName}</p>
          {data.stage && (
            <Badge tone={TONE[data.stage as keyof typeof TONE] ?? 'warning'}>
              {t(`stages.${data.stage}`, { defaultValue: data.stage })}
            </Badge>
          )}
        </div>
        {!hasScore && (
          <>
            <p className="text-2xl font-extrabold tracking-tight">{t('myScore.emptyTitle')}</p>
            <p className="max-w-[48ch] text-sm text-text-muted">{t('myScore.emptyHint')}</p>
            <Link to="/my-tasks" className="inline-flex items-center gap-2 rounded-full bg-[#d63a00] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#b83200]">
              {t('myScore.openTasks')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </>
        )}
      </div>
    </div>
  )
}

/** The weights as one bar: the cards below are its legend. */
function Composition({ components }: { components: PerformanceComponentDto[] }) {
  const { t } = useTranslation('analytics')
  const reduce = useReducedMotion()

  return (
    <div className="grid gap-2">
      <p className="text-sm font-extrabold">{t('myScore.how')}</p>
      <div className="flex gap-0.5">
        {components.map((c, index) => (
          <div key={c.key} className="grid gap-1" style={{ flexGrow: c.weight, flexBasis: 0 }}>
            <motion.div
              aria-hidden="true"
              className={`score-fill h-3 origin-left rounded-[4px] ${PARTS[c.key].slot}`}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: index * 0.12, duration: 0.5, ease: EASE }}
              title={`${t(`myScore.parts.${c.key}.label`)}: ${c.weight}%`}
            />
            <span className="text-xs font-bold text-text-muted tabular-nums">{c.weight}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function PartCard({ component, index }: { component: PerformanceComponentDto; index: number }) {
  const { t } = useTranslation('analytics')
  const reduce = useReducedMotion()
  const { icon: Icon, slot } = PARTS[component.key]
  const base = `myScore.parts.${component.key}`

  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + index * 0.07, duration: 0.45, ease: EASE }}
      className={`grid content-start gap-4 border border-line bg-surface p-5 ${slot}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="score-tile grid size-11 place-items-center rounded-2xl">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-bold text-text-muted">
          {t('scoreCard.weight', { weight: component.weight })}
        </span>
      </div>
      <div>
        <p className="text-base font-extrabold">{t(`${base}.label`)}</p>
        <p className="mt-1 text-xs text-text-muted">{t(`${base}.about`)}</p>
      </div>
      {component.value === null ? (
        <p className="justify-self-start rounded-full border border-dashed border-line px-3 py-1.5 text-xs font-bold text-text-muted">
          {t('myScore.noData')}
        </p>
      ) : (
        <div className="grid gap-2">
          <p className="text-4xl font-extrabold tracking-tighter">{component.value}</p>
          <div aria-hidden="true" className="score-track h-2 overflow-hidden rounded-full">
            <motion.div
              className="score-fill h-full origin-left rounded-full"
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: clamp(component.value) / 100 }}
              transition={{ duration: 0.8, ease: EASE }}
            />
          </div>
          <p className="text-xs text-text-muted">{t(`${base}.detail`, figuresOf(component))}</p>
        </div>
      )}
    </motion.li>
  )
}

export function ScoreDetails({ data }: { data: MemberPerformanceScoreDto }) {
  return (
    <>
      <Hero data={data} />
      <Composition components={data.components} />
      <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {data.components.map((component, index) => (
          <PartCard key={component.key} component={component} index={index} />
        ))}
      </ul>
    </>
  )
}
