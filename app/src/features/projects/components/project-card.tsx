import type { ProjectDto, ProjectGroupDto } from '@ktask/contracts'
import type { TFunction } from 'i18next'
import { ArrowUpRight, CalendarDays } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { formatDate } from '../../../shared/lib/i18n/formatters'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Badge } from '../../../shared/ui/display'

function formatDateRange(
  start: string | null,
  end: string | null,
  locale: string,
  t: TFunction<'projects'>,
): string | null {
  if (!start && !end) return null
  const fmt = (iso: string) => formatDate(iso, locale)
  if (start && end) return `${fmt(start)} – ${fmt(end)}`
  if (start) return t('list.dateRange.starts', { date: fmt(start) })
  return t('list.dateRange.due', { date: fmt(end!) })
}

export function ProjectCard({
  project,
  group,
  index,
}: {
  project: ProjectDto
  group?: ProjectGroupDto
  index: number
}) {
  const { t } = useTranslation('projects')
  const { locale } = useFormatters()
  const reduce = useReducedMotion()
  const dateRange = formatDateRange(project.startDate, project.endDate, locale, t)

  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.05, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      whileHover={reduce ? undefined : { y: -5 }}
      className="min-w-0"
    >
      <Link
        to={`/projects/${project.id}/board`}
        className="group flex h-full flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-[0_20px_40px_-30px_rgb(0_0_0/0.45)]"
      >
        <div
          className="relative h-24"
          style={{ background: `linear-gradient(135deg, ${project.color}, color-mix(in srgb, ${project.color} 55%, #111827))` }}
        >
          <span aria-hidden="true" className="absolute -top-8 -right-6 size-28 rounded-full border-[18px] border-white/15" />
          <ArrowUpRight className="absolute top-4 right-4 size-5 text-white" aria-hidden="true" />
          {project.iconUrl ? (
            <img src={project.iconUrl} alt={project.name} className="absolute -bottom-6 left-5 size-14 rounded-2xl border-4 border-white object-cover" />
          ) : (
            <span className="absolute -bottom-6 left-5 grid size-14 place-items-center rounded-2xl bg-white text-sm font-extrabold shadow-lg" style={{ color: project.color }}>
              {project.key.slice(0, 4)}
            </span>
          )}
        </div>

        <div className="grid flex-1 content-start gap-2 px-5 pt-9 pb-4">
          <p className="text-xs font-bold text-text-muted">{project.key}</p>
          <h2 className="truncate text-lg font-extrabold tracking-tight group-hover:text-accent">{project.name}</h2>
          {project.description && <p className="line-clamp-2 text-sm text-text-muted">{project.description}</p>}
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone={project.status === 'Active' ? 'success' : project.status === 'Completed' ? 'accent' : 'neutral'}>
              {t(`enums.statuses.${project.status}`, { defaultValue: project.status })}
            </Badge>
            <Badge>{t(`enums.types.${project.type}`, { defaultValue: project.type })}</Badge>
            {group && <Badge>{group.code}</Badge>}
            {project.myRole && <Badge tone="accent">{t(`enums.roles.${project.myRole}`, { defaultValue: project.myRole })}</Badge>}
          </div>
        </div>

        {dateRange && (
          <p className="flex items-center gap-2 border-t border-line px-5 py-3 text-xs font-medium text-text-muted tabular-nums">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {dateRange}
          </p>
        )}
      </Link>
    </motion.li>
  )
}
