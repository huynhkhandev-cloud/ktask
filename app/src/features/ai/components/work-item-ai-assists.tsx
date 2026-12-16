import { ERROR_CODES, type WorkItemDetailDto } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ApiError, apiFetch } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { aiApi } from '../api/ai-api'

export function WorkItemAiAssists({
  projectId,
  workItemId,
}: {
  projectId: string
  workItemId: string
}) {
  const { t } = useTranslation('ai')
  const queryClient = useQueryClient()
  const [result, setResult] = useState<{
    kind: 'summarize' | 'enhance' | 'ac'
    text: string
  } | null>(null)
  const [applied, setApplied] = useState(false)
  const [errorState, setErrorState] = useState<{
    message: string
    isQuota: boolean
  } | null>(null)

  const itemQuery = useQuery({
    queryKey: ['ai-work-item-ctx', workItemId],
    queryFn: () => apiFetch<WorkItemDetailDto>(`/work-items/${workItemId}`),
  })

  const runAssist = useMutation({
    mutationFn: async (kind: 'summarize' | 'enhance' | 'ac') => {
      const item = itemQuery.data
      if (kind === 'summarize') {
        const r = await aiApi.summarizeWorkItem({ workItemId })
        return { kind, text: r.text }
      }
      if (kind === 'enhance') {
        const r = await aiApi.enhanceDescription({
          projectId,
          title: item?.title ?? t('assists.defaultWorkItemTitle'),
          description: item?.description ?? '',
          type:
            item?.type === 'Story' ||
            item?.type === 'Bug' ||
            item?.type === 'Epic'
              ? item.type
              : 'Task',
        })
        return { kind, text: r.text }
      }
      const r = await aiApi.generateAc({
        projectId,
        title: item?.title ?? t('assists.defaultWorkItemTitle'),
        description: item?.description ?? '',
      })
      return { kind, text: r.text }
    },
    onSuccess: (data) => {
      setErrorState(null)
      setApplied(false)
      setResult(data)
    },
    onError: (err) => {
      setErrorState({
        message:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('assists.errors.failed'),
        isQuota:
          err instanceof ApiError &&
          (err.code === ERROR_CODES.quotaExceeded ||
            err.code === ERROR_CODES.featureNotInPlan),
      })
    },
  })

  const applyMutation = useMutation({
    mutationFn: async (text: string) => {
      const currentDesc = itemQuery.data?.description ?? ''
      const nextDesc =
        result?.kind === 'ac' && currentDesc
          ? `${currentDesc}\n\n### ${t('agent.acceptanceCriteriaHeading')}\n${text}`
          : text
      await apiFetch(`/work-items/${workItemId}`, {
        method: 'PUT',
        body: JSON.stringify({ description: nextDesc }),
      })
    },
    onSuccess: () => {
      setApplied(true)
      void queryClient.invalidateQueries()
    },
  })

  return (
    <section className="grid gap-3 min-w-0 rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Sparkles className="h-4 w-4 text-accent" />
          {t('assists.title')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={runAssist.isPending}
            onClick={() => runAssist.mutate('summarize')}
          >
            {t('assists.actions.summarize')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={runAssist.isPending}
            onClick={() => runAssist.mutate('enhance')}
          >
            {t('assists.actions.enhance')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={runAssist.isPending}
            onClick={() => runAssist.mutate('ac')}
          >
            {t('assists.actions.generateAc')}
          </Button>
        </div>
      </div>

      {errorState && (
        <Banner tone="error">
          <div>{errorState.message}</div>
          {errorState.isQuota && (
            <div className="mt-1">
              <Link to="/billing" className="font-semibold underline">
                {t('quota.upgradeLink')}
              </Link>
            </div>
          )}
        </Banner>
      )}

      {result && (
        <div className="grid gap-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ink">
              {t(`assists.results.${result.kind}`)}
            </span>
            {result.kind !== 'summarize' && (
              <Button
                type="button"
                size="sm"
                disabled={applied || applyMutation.isPending}
                onClick={() => applyMutation.mutate(result.text)}
              >
                {applied
                  ? t('assists.actions.applied')
                  : t('assists.actions.applyToDescription')}
              </Button>
            )}
          </div>
          <pre className="whitespace-pre-wrap font-sans text-ink">
            {result.text}
          </pre>
        </div>
      )}
    </section>
  )
}
