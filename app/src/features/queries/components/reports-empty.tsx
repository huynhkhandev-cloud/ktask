import { BarChart3, Filter, FileChartColumn, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const STEPS = [
  { key: 'step1', icon: Filter, color: '#2a78d6' },
  { key: 'step2', icon: FileChartColumn, color: '#4a3aa7' },
  { key: 'step3', icon: BarChart3, color: '#e8590c' },
] as const

/** Explains how a report comes to be, since it needs a saved query first. */
export function ReportsEmpty({
  projectId,
  canManage,
  onCreate,
}: {
  projectId?: string
  canManage: boolean
  onCreate: () => void
}) {
  const { t } = useTranslation('queries')

  return (
    <div className="grid justify-items-center gap-6 rounded-2xl bg-surface-muted px-4 py-10 text-center">
      <h2 className="text-lg font-extrabold">{t('reports.emptyTitle')}</h2>
      <ol className="grid w-full max-w-3xl gap-3 sm:grid-cols-3">
        {STEPS.map(({ key, icon: Icon, color }) => (
          <li key={key} className="grid justify-items-center gap-2 rounded-2xl border border-line bg-surface p-4">
            <span className="grid size-11 place-items-center rounded-2xl text-white" style={{ backgroundColor: color }}>
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold">{t(`reports.${key}`)}</span>
            <span className="text-xs text-text-muted">{t(`reports.${key}Hint`)}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap justify-center gap-2">
        {projectId && (
          <Link
            to={`/projects/${projectId}/queries`}
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-xs font-bold hover:border-accent"
          >
            {t('reports.goToQueries')}
          </Link>
        )}
        {canManage && (
          <button type="button" onClick={onCreate} className="inline-flex h-9 items-center gap-1.5 px-3 text-xs font-bold text-accent">
            <Plus className="size-3.5" aria-hidden="true" />
            {t('reports.createDialogTitle')}
          </button>
        )}
      </div>
    </div>
  )
}
