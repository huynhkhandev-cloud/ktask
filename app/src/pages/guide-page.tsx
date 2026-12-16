import { ArrowLeft, ArrowRight, Bot, Check, CreditCard, FolderKanban, Gauge, GitBranch, Plug, Search, ShieldCheck, TestTube2 } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Input } from '../shared/ui/form-controls'
import { TrafficLights } from '../shared/ui/glass/traffic-lights'

const GUIDE_SECTIONS = [
  { key: 'planning', icon: FolderKanban, link: '/projects', color: '#d63a00' },
  { key: 'queries', icon: TestTube2, link: '/reports', color: '#2a78d6' },
  { key: 'analytics', icon: Gauge, link: '/goals', color: '#15915f' },
  { key: 'integrations', icon: GitBranch, link: '/projects', color: '#7c3aed' },
  { key: 'mcp', icon: Plug, link: '/settings?section=developer', color: '#0e8f9e' },
  { key: 'ai', icon: Bot, link: '/projects', color: '#db2777' },
  { key: 'billing', icon: CreditCard, link: '/billing', color: '#d97706' },
  { key: 'security', icon: ShieldCheck, link: '/teams', color: '#475569' },
] as const

const STEP = 'inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-bold hover:border-accent disabled:pointer-events-none disabled:opacity-40'

export function GuidePage() {
  const { t } = useTranslation(['shell', 'common'])
  const reduce = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')

  const index = Math.max(0, GUIDE_SECTIONS.findIndex((section) => section.key === searchParams.get('topic')))
  const section = GUIDE_SECTIONS[index]
  const Icon = section.icon
  const needle = search.trim().toLowerCase()
  const shown = GUIDE_SECTIONS.filter(
    ({ key }) => !needle || `${t(`guide.sections.${key}.title`)} ${t(`guide.sections.${key}.summary`)}`.toLowerCase().includes(needle),
  )
  /** Each sentence of the summary reads as one point. */
  const points = t(`guide.sections.${section.key}.summary`).split(/(?<=\.)\s+/)
  const show = (key: string) => setSearchParams({ topic: key }, { replace: true })

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[17rem_1fr]">
      <div className="flex min-w-0 flex-col gap-3 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-xl font-extrabold tracking-tight">{t('guide.title')}</h1>
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          <Input type="search" aria-label={t('guide.search')} placeholder={t('guide.search')} value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 !rounded-full !pl-10" />
        </label>
        <nav aria-label={t('guide.topics')} className="flex gap-1 overflow-x-auto lg:grid">
          {shown.map(({ key, icon: TopicIcon, color }) => (
            <button
              key={key}
              type="button"
              aria-current={key === section.key ? 'page' : undefined}
              onClick={() => show(key)}
              className={`relative isolate flex shrink-0 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs font-bold ${key === section.key ? '' : 'hover:bg-surface'}`}
            >
              {key === section.key && (
                <motion.span layoutId="guide-topic" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 -z-10 rounded-xl bg-accent-soft" />
              )}
              <span className="grid size-7 shrink-0 place-items-center rounded-full text-white" style={{ backgroundColor: color }}>
                <TopicIcon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="max-w-48 truncate">{t(`guide.sections.${key}.title`)}</span>
            </button>
          ))}
          {shown.length === 0 && <p className="px-2 text-xs text-text-muted">{t('guide.noMatch')}</p>}
        </nav>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('guide.description')}</p>
      </div>

      <motion.article
        key={section.key}
        initial={reduce ? false : { opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="flex min-w-0 flex-col gap-4 p-4 sm:p-6"
      >
        <header className="relative isolate flex items-center gap-4 overflow-hidden rounded-3xl border border-line bg-surface p-5">
          <span aria-hidden="true" className="absolute -top-16 -right-10 -z-10 size-48 rounded-full blur-3xl" style={{ backgroundColor: `${section.color}55` }} />
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl text-white shadow-lg" style={{ backgroundColor: section.color }}>
            <Icon className="size-7" aria-hidden="true" />
          </span>
          <div className="grid gap-1">
            <p className="text-xs font-bold" style={{ color: section.color }}>
              {t('guide.progress', { current: index + 1, total: GUIDE_SECTIONS.length })}
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight">{t(`guide.sections.${section.key}.title`)}</h2>
          </div>
        </header>

        <ul className="grid gap-2">
          {points.map((point, i) => (
            <motion.li
              key={point}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 + i * 0.06 }}
              className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full" style={{ backgroundColor: `${section.color}22`, color: section.color }}>
                <Check className="size-3.5" aria-hidden="true" />
              </span>
              <p className="text-sm leading-relaxed break-words">{point}</p>
            </motion.li>
          ))}
        </ul>

        <Link to={section.link} className="inline-flex items-center gap-2 self-start rounded-full bg-[#d63a00] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#b83200]">
          {t(`guide.sections.${section.key}.linkLabel`)}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>

        <div className="mt-auto flex justify-between gap-3 border-t border-line pt-4">
          <button type="button" className={STEP} disabled={index === 0} onClick={() => show(GUIDE_SECTIONS[index - 1].key)}>
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {t('guide.previous')}
          </button>
          <button type="button" className={STEP} disabled={index === GUIDE_SECTIONS.length - 1} onClick={() => show(GUIDE_SECTIONS[index + 1].key)}>
            {t('guide.next')}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </motion.article>
    </div>
  )
}
