import type { ProjectDto, WorkItemSummaryDto } from '@ktask/contracts'
import { ArrowRight, ArrowUpRight, FolderPlus, type LucideIcon, PartyPopper } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const MAX_TASKS = 6

const PRIORITY_TONE: Record<string, string> = {
  Critical: 'bg-red-500/12 text-red-700 dark:text-red-300',
  High: 'bg-orange-500/14 text-orange-700 dark:text-orange-300',
  Medium: 'bg-amber-500/14 text-amber-700 dark:text-amber-300',
  Low: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
}

/** A tilted glass note that straightens up when pointed at. */
export function StatNote({
  to,
  icon: Icon,
  label,
  value,
  tilt,
  delay,
}: {
  to: string
  icon: LucideIcon
  label: string
  value: string
  tilt: string
  delay: string
}) {
  return (
    <div className="dash-float" style={{ animationDelay: delay }}>
      <Link to={to} className="lg lg-strong dash-note block w-44 rounded-[28px] p-5" style={{ '--tilt': tilt } as CSSProperties}>
        <div className="flex items-center justify-between">
          <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <ArrowUpRight className="size-4 text-text-muted" aria-hidden="true" />
        </div>
        <p className="mt-4 text-5xl font-extrabold tracking-tighter tabular-nums">{value}</p>
        <p className="mt-1 text-xs font-bold text-text-muted">{label}</p>
      </Link>
    </div>
  )
}

function Panel({ title, to, linkText, children }: { title: string; to: string; linkText: string; children: ReactNode }) {
  return (
    <section className="lg lg-strong flex min-h-72 flex-col rounded-[28px] p-5">
      <div aria-hidden="true" className="mb-4 flex gap-1.5">
        <span className="size-3 rounded-full bg-[#ff5f57]" />
        <span className="size-3 rounded-full bg-[#febc2e]" />
        <span className="size-3 rounded-full bg-[#28c840]" />
      </div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
        <Link to={to} className="text-xs font-bold text-accent hover:underline">
          {linkText}
        </Link>
      </div>
      {children}
    </section>
  )
}

function Empty({ icon: Icon, title, hint, children }: { icon: LucideIcon; title: string; hint: string; children?: ReactNode }) {
  return (
    <div className="grid flex-1 place-content-center justify-items-center gap-2 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-accent-soft text-accent">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="text-sm font-extrabold">{title}</p>
      <p className="max-w-[32ch] text-xs text-text-muted">{hint}</p>
      {children}
    </div>
  )
}

export function TaskPanel({ tasks }: { tasks: WorkItemSummaryDto[] }) {
  const { t } = useTranslation('shell')
  return (
    <Panel title={t('dashboard.myRecentTasks')} to="/my-tasks" linkText={t('dashboard.viewAll')}>
      {tasks.length === 0 ? (
        <Empty icon={PartyPopper} title={t('dashboard.noTasksTitle')} hint={t('dashboard.noTasks')} />
      ) : (
        <ul className="grid gap-1">
          {tasks.slice(0, MAX_TASKS).map((item) => (
            <li key={item.id}>
              <Link
                to={`/projects/${item.projectId}/work-items/${item.id}`}
                className="flex items-center gap-3 rounded-2xl px-3 py-3 text-sm transition-colors hover:bg-surface-muted"
              >
                <span className="shrink-0 rounded-lg bg-surface-muted px-2 py-1 text-xs font-bold text-text-muted tabular-nums">
                  {item.key}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${PRIORITY_TONE[item.priority] ?? 'bg-surface-muted'}`}>
                  {t(`dashboard.priorities.${item.priority}`, { defaultValue: item.priority })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function ProjectPanel({ projects }: { projects: ProjectDto[] }) {
  const { t } = useTranslation('shell')
  return (
    <Panel title={t('dashboard.pillars')} to="/projects" linkText={t('dashboard.viewAll')}>
      {projects.length === 0 ? (
        <Empty icon={FolderPlus} title={t('dashboard.noProjectsTitle')} hint={t('dashboard.createProjectHint')}>
          <Link to="/projects" className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#d63a00] px-4 py-2 text-sm font-bold text-white hover:bg-[#b83200]">
            {t('dashboard.openProjects')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Empty>
      ) : (
        <ul className="grid gap-1">
          {projects.map((project) => (
            <li key={project.id}>
              <Link to={`/projects/${project.id}/board`} className="flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-surface-muted">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-xl text-sm font-extrabold text-white uppercase"
                  style={{ backgroundColor: project.color }}
                >
                  {project.name.charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{project.name}</span>
                  <span className="block text-xs text-text-muted">{project.key}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
