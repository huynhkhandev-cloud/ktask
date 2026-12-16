import type { TestCaseDto, TestResultDto, TestRunDto } from '@ktask/contracts'
import { Bug, FlaskConical, ListChecks, Play, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Badge } from '../../../shared/ui/display'
import { StatusBar, StatusTile } from './result-status'

const LIST = 'grid gap-2 rounded-2xl bg-surface-muted p-3'
const ROW = 'flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3'
const TRASH = 'grid size-8 shrink-0 place-items-center rounded-full text-text-muted hover:bg-surface-muted hover:text-red-600'

function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 rounded-2xl bg-surface-muted px-4 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-surface text-accent">
        <FlaskConical className="size-6" aria-hidden="true" />
      </span>
      <p className="text-sm font-bold">{title}</p>
      {hint && <p className="max-w-sm text-xs text-text-muted">{hint}</p>}
      {action}
    </div>
  )
}

export function CaseList({
  cases,
  total,
  canWrite,
  canDelete,
  onRun,
  onDelete,
  onCreate,
}: {
  cases: readonly TestCaseDto[]
  total: number
  canWrite: boolean
  canDelete: boolean
  onRun: (id: string) => void
  onDelete: (id: string) => void
  onCreate: () => void
}) {
  const { t } = useTranslation('testing')

  if (total === 0) {
    return (
      <Empty
        title={t('cases.empty')}
        hint={t('cases.emptyHint')}
        action={canWrite && <Button size="sm" onClick={onCreate}>{t('cases.createFirst')}</Button>}
      />
    )
  }
  if (cases.length === 0) return <Empty title={t('cases.noMatch')} />

  return (
    <ul className={LIST}>
      {cases.map((tc) => (
        <li key={tc.id} className={ROW}>
          <StatusTile status={tc.latestStatus} />
          <div className="grid min-w-0 flex-1 gap-1">
            <p className="text-sm font-bold">
              <span className="mr-2 text-xs text-text-muted">{tc.key}</span>
              {tc.title}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
              <Badge>{t(`enums.types.${tc.type}`, { defaultValue: tc.type })}</Badge>
              <Badge>{t(`enums.priorities.${tc.priority}`, { defaultValue: tc.priority })}</Badge>
              <Badge>{t(`enums.automation.${tc.automationStatus}`, { defaultValue: tc.automationStatus })}</Badge>
              <span>
                {tc.estimatedMinutes
                  ? t('cases.metaWithDuration', { steps: tc.steps.length, executions: tc.executionCount, minutes: tc.estimatedMinutes })
                  : t('cases.meta', { steps: tc.steps.length, executions: tc.executionCount })}
              </span>
            </div>
          </div>
          <Badge tone={tc.latestStatus === 'Passed' ? 'success' : tc.latestStatus === 'Failed' ? 'danger' : tc.latestStatus === 'Blocked' ? 'warning' : 'neutral'}>
            {t(`enums.resultStatuses.${tc.latestStatus}`, { defaultValue: tc.latestStatus })}
          </Badge>
          {canWrite && (
            <Button variant="secondary" size="sm" onClick={() => onRun(tc.id)}>
              <Play className="size-3.5" />
              {t('actions.run')}
            </Button>
          )}
          {canDelete && (
            <button type="button" className={TRASH} aria-label={t('cases.deleteAria', { key: tc.key })} onClick={() => onDelete(tc.id)}>
              <Trash2 className="size-3.5" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

export function RunList({
  runs,
  canWrite,
  canDelete,
  onDelete,
  onCreate,
}: {
  runs: readonly TestRunDto[]
  canWrite: boolean
  canDelete: boolean
  onDelete: (id: string) => void
  onCreate: () => void
}) {
  const { t } = useTranslation('testing')

  if (runs.length === 0) {
    return <Empty title={t('runs.empty')} action={canWrite && <Button size="sm" onClick={onCreate}>{t('runs.createFirst')}</Button>} />
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {runs.map((run) => {
        const { passed, failed, blocked, skipped, notRun, passRate } = run.totals
        return (
          <li key={run.id} className="grid content-start gap-3 rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-muted text-accent">
                <ListChecks className="size-4" aria-hidden="true" />
              </span>
              <div className="grid min-w-0 flex-1 gap-1">
                <h3 className="truncate text-sm font-extrabold">
                  <span className="mr-2 text-xs text-text-muted">{run.key}</span>
                  {run.name}
                </h3>
                <div className="flex gap-1.5">
                  <Badge>{t(`enums.environments.${run.environment}`, { defaultValue: run.environment })}</Badge>
                  <Badge tone={run.status === 'Active' ? 'accent' : 'neutral'}>
                    {t(`enums.runStatuses.${run.status}`, { defaultValue: run.status })}
                  </Badge>
                </div>
              </div>
              {canDelete && (
                <button type="button" className={TRASH} aria-label={t('runs.deleteAria', { key: run.key })} onClick={() => onDelete(run.id)}>
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
            <p className="text-sm font-extrabold tabular-nums">{t('runs.passRate', { rate: passRate !== null ? `${passRate}%` : '—' })}</p>
            <StatusBar counts={{ Passed: passed, Failed: failed, Blocked: blocked, Skipped: skipped, NotRun: notRun }} />
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-muted">
              <span>{t('runs.totals.passed', { count: passed })}</span>
              <span>{t('runs.totals.failed', { count: failed })}</span>
              <span>{t('runs.totals.blocked', { count: blocked })}</span>
              <span>{t('runs.totals.skipped', { count: skipped })}</span>
              <span>{t('runs.totals.notRun', { count: notRun })}</span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function HistoryList({ results }: { results: readonly TestResultDto[] }) {
  const { t } = useTranslation('testing')
  const { formatDateTime } = useFormatters()

  if (results.length === 0) return <Empty title={t('history.empty')} />

  return (
    <ul className={LIST}>
      {results.map((result) => (
        <li key={result.id} className={ROW}>
          <StatusTile status={result.status} />
          <div className="grid min-w-0 flex-1 gap-1">
            <p className="text-sm font-bold">
              <span className="mr-2 text-xs text-text-muted">
                {result.testCaseKey} #{result.executionSequence}
              </span>
              {result.testCaseTitle}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold">{t(`enums.resultStatuses.${result.status}`, { defaultValue: result.status })}</span>
              <Badge>{t(`enums.environments.${result.environment}`, { defaultValue: result.environment })}</Badge>
              {result.bugWorkItemId && (
                <Badge tone="danger">
                  <Bug className="mr-1 size-3" />
                  {t('history.linkedBug')}
                </Badge>
              )}
            </div>
          </div>
          <span className="text-xs text-text-muted tabular-nums">
            {result.executedByName} · {formatDateTime(result.finishedAt)}
          </span>
        </li>
      ))}
    </ul>
  )
}
