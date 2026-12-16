import { ArrowRight, Check, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const GHOSTS = [
  { turn: '-rotate-6', shift: '-translate-x-8', width: 'w-24' },
  { turn: 'rotate-3', shift: 'translate-x-8 -mt-6', width: 'w-32' },
  { turn: '-rotate-1', shift: '-mt-5', width: 'w-28' },
]

/** A small stack of blank cards, dealt out in the colour of the open tab. */
export function MyTasksEmpty({
  tab,
  icon: Icon,
  color,
  isFiltered,
  onClear,
}: {
  tab: 'all' | 'today' | 'overdue' | 'noDate'
  icon: LucideIcon
  color: string
  isFiltered: boolean
  onClear: () => void
}) {
  const { t } = useTranslation('workItems')
  const action =
    'mt-2 inline-flex items-center gap-2 rounded-full bg-[#d63a00] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#b83200]'

  return (
    <div className="grid flex-1 place-content-center justify-items-center gap-3 px-6 py-12 text-center">
      <div aria-hidden="true" className="mb-4 grid justify-items-center">
        <motion.span
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.2 }}
          className="z-10 -mb-5 grid size-16 place-items-center rounded-full text-white shadow-lg"
          style={{ backgroundColor: color }}
        >
          <Icon className="size-8" />
        </motion.span>
        {GHOSTS.map((ghost, index) => (
          <motion.span
            key={ghost.turn}
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 * index, type: 'spring', stiffness: 220, damping: 20 }}
            className={`flex w-60 items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-[0_14px_30px_-18px_rgb(0_0_0/0.35)] ${ghost.turn} ${ghost.shift}`}
          >
            <span className="grid size-6 place-items-center rounded-full text-white" style={{ backgroundColor: color }}>
              <Check className="size-3.5" />
            </span>
            <span className={`h-2 rounded-full bg-text-muted/25 ${ghost.width}`} />
          </motion.span>
        ))}
      </div>
      <p className="text-lg font-extrabold tracking-tight">{isFiltered ? t('myTasks.empty') : tab === 'all' ? t('myTasks.noneTitle') : t(`myTasks.emptyTabs.${tab}.title`)}</p>
      {isFiltered ? (
        <button type="button" onClick={onClear} className={action}>
          {t('myTasks.clearFilters')}
        </button>
      ) : (
        <>
          <p className="max-w-[36ch] text-sm text-text-muted">{tab === 'all' ? t('myTasks.noneHint') : t(`myTasks.emptyTabs.${tab}.hint`)}</p>
          <Link to="/projects" className={action}>
            {t('myTasks.browseProjects')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </>
      )}
    </div>
  )
}
