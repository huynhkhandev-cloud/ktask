import { useQuery } from '@tanstack/react-query'
import { ExternalLink, GitCommitHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../../shared/ui/display'
import { integrationKeys, integrationsApi } from '../api/integrations-api'

export function WorkItemExternalRefsPanel({
  workItemId,
}: {
  workItemId: string
}) {
  const { t } = useTranslation('integrations')
  const refsQuery = useQuery({
    queryKey: integrationKeys.externalRefs(workItemId),
    queryFn: () => integrationsApi.listExternalRefs(workItemId),
  })

  const refs = refsQuery.data ?? []
  if (refs.length === 0) return null

  return (
    <section className="grid gap-3 min-w-0 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center gap-2">
        <GitCommitHorizontal className="h-4 w-4 text-accent" />
        <h3 className="text-sm font-semibold text-ink">
          {t('externalRefs.title', { count: refs.length })}
        </h3>
      </div>
      <div className="divide-y divide-line rounded-lg border border-line">
        {refs.map((ref) => (
          <div
            key={ref.id}
            className="flex flex-wrap items-center justify-between gap-2 p-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">{ref.provider}</Badge>
              <Badge tone="neutral">
                {t(`externalRefs.kinds.${ref.kind}`, {
                  defaultValue: ref.kind,
                })}
              </Badge>
              {ref.buildStatus && (
                <Badge
                  tone={
                    ref.buildStatus === 'Success'
                      ? 'success'
                      : ref.buildStatus === 'Failed'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {t(`externalRefs.buildStatuses.${ref.buildStatus}`, {
                    defaultValue: ref.buildStatus,
                  })}
                </Badge>
              )}
              <span className="font-medium text-ink">{ref.title}</span>
              {ref.author && (
                <span className="text-ink-muted">
                  {t('externalRefs.byAuthor', { author: ref.author })}
                </span>
              )}
            </div>
            {ref.url && (
              <a
                href={ref.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-accent hover:underline"
              >
                {t('externalRefs.open')} <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
