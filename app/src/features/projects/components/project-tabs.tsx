import {
  Archive,
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  FlaskConical,
  Gauge,
  Layers,
  ListChecks,
  type LucideIcon,
  RefreshCw,
  Scale,
  Search,
  SquareKanban,
  UsersRound,
  Workflow,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../../shared/ui/dropdown-menu'

const TAB_ICONS: Record<string, LucideIcon> = {
  board: SquareKanban,
  backlog: Layers,
  issues: ListChecks,
  dependencies: Workflow,
  queries: Search,
  reports: BarChart3,
  wiki: BookOpen,
  tests: FlaskConical,
  workload: Scale,
  'member-report': UsersRound,
  metrics: Gauge,
  retrospectives: RefreshCw,
  archived: Archive,
}

/** Everyday views stay on the bar; the rest wait under "More". */
const PRIMARY = ['board', 'backlog', 'issues', 'reports', 'wiki']

const ITEM = 'relative isolate flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold transition-colors'

function Highlight() {
  return (
    <motion.span
      layoutId="project-tab"
      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
      className="absolute inset-0 -z-10 rounded-full bg-[#d63a00]"
    />
  )
}

export function ProjectTabs({ projectId, slugs }: { projectId: string; slugs: string[] }) {
  const { t } = useTranslation('projects')
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const current = pathname.split('/')[3] ?? ''
  const rest = slugs.filter((slug) => !PRIMARY.includes(slug))
  const hidden = rest.includes(current) ? current : null
  const label = (slug: string) => t(`shell.tabs.${slug}`, { defaultValue: slug })
  const MoreIcon = hidden ? TAB_ICONS[hidden] : null

  return (
    <nav aria-label={t('shell.navAria')} className="flex max-w-full items-center gap-0.5 justify-self-start overflow-x-auto rounded-full bg-surface p-1">
      {slugs
        .filter((slug) => PRIMARY.includes(slug))
        .map((slug) => (
          <NavLink
            key={slug}
            to={`/projects/${projectId}/${slug}`}
            className={({ isActive }) => `${ITEM} ${isActive ? 'text-white' : 'text-text-muted hover:text-text'}`}
          >
            {({ isActive }) => (
              <>
                {isActive && <Highlight />}
                {label(slug)}
              </>
            )}
          </NavLink>
        ))}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className={`${ITEM} ${hidden ? 'text-white' : 'text-text-muted hover:text-text'}`}>
          {hidden && <Highlight />}
          {MoreIcon && <MoreIcon className="size-3.5" aria-hidden="true" />}
          {hidden ? label(hidden) : t('shell.more')}
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {rest.map((slug) => {
            const Icon = TAB_ICONS[slug] ?? SquareKanban
            const active = slug === current
            return (
              <DropdownMenuItem
                key={slug}
                onSelect={() => void navigate(`/projects/${projectId}/${slug}`)}
                className={active ? '!bg-[#d63a00] font-bold !text-white' : ''}
              >
                <Icon className={`size-4 ${active ? '' : 'text-text-muted'}`} aria-hidden="true" />
                {label(slug)}
                {active && <Check className="ml-auto size-4" aria-hidden="true" />}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  )
}
