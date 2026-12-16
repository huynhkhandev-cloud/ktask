import { useQuery } from '@tanstack/react-query'
import { FlaskConical } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useProjectContext } from '../../projects'
import { Badge } from '../../../shared/ui/display'
import { testingApi, testingKeys } from '../api/testing-api'

function resultTone(status: string): 'success' | 'danger' | 'warning' | 'neutral' {
  if (status === 'Passed') return 'success'
  if (status === 'Failed') return 'danger'
  if (status === 'Blocked') return 'warning' // Blocked is amber, never red
  return 'neutral' // Skipped & NotRun are neutral/grey
}

export function WorkItemTestCasesPanel({ workItemId }: { workItemId: string }) {
  const { t } = useTranslation('testing')
  const { project, workspaceId } = useProjectContext()

  const casesQuery = useQuery({
    queryKey: testingKeys.cases(workspaceId, project.id, workItemId),
    queryFn: () => testingApi.listCases(project.id, workItemId),
    enabled: Boolean(workspaceId),
  })

  const cases = casesQuery.data ?? []

  return (
    <section className="grid gap-3 min-w-0 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold">
          <FlaskConical className="size-4 text-accent" />
          {t('workItemPanel.title', { count: cases.length })}
        </h2>
        <Link
          to={`/projects/${project.id}/tests`}
          className="text-xs text-accent hover:underline"
        >
          {t('workItemPanel.manageLink')}
        </Link>
      </div>
      {cases.length === 0 ? (
        <p className="text-xs text-text-muted">{t('workItemPanel.empty')}</p>
      ) : (
        <div className="divide-y divide-line border border-line text-xs">
          {cases.map((tc) => (
            <div
              key={tc.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-text-muted">{tc.key}</span>
                <span className="font-medium">{tc.title}</span>
              </div>
              <Badge tone={resultTone(tc.latestStatus)}>
                {t(`enums.resultStatuses.${tc.latestStatus}`, {
                  defaultValue: tc.latestStatus,
                })}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
