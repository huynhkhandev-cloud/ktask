import type { DashboardWidgetDto } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { Badge } from '../../../shared/ui/display'
import {
  SimpleBarChart,
  SimpleLineChart,
  SimplePieChart,
} from '../../../shared/ui/simple-charts'
import { queriesApi, queryKeys } from '../api/queries-api'

export function DashboardWidgetsPanel() {
  const { t } = useTranslation('queries')
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const queryClient = useQueryClient()

  const widgetsQuery = useQuery({
    queryKey: queryKeys.widgets(workspaceId),
    queryFn: () => queriesApi.listWidgets(),
    enabled: Boolean(workspaceId),
  })

  const removeMutation = useMutation({
    mutationFn: (id: string) => queriesApi.deleteWidget(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: queryKeys.widgets(workspaceId),
      }),
  })

  const widgets = widgetsQuery.data ?? []
  if (widgets.length === 0) return null

  return (
    <section className="grid gap-4">
      <h2 className="text-lg font-extrabold tracking-tight">{t('widgets.title')}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {widgets.map((widget) => (
          <PinnedWidgetCard
            key={widget.id}
            widget={widget}
            workspaceId={workspaceId}
            canRemove={widget.ownerId === user?.id}
            onRemove={() => removeMutation.mutate(widget.id)}
          />
        ))}
      </div>
    </section>
  )
}

function PinnedWidgetCard({
  widget,
  workspaceId,
  canRemove,
  onRemove,
}: {
  widget: DashboardWidgetDto
  workspaceId: string | null
  canRemove: boolean
  onRemove: () => void
}) {
  const { t } = useTranslation('queries')
  const runQuery = useQuery({
    queryKey: queryKeys.runSaved(workspaceId, widget.savedQueryId),
    queryFn: () => queriesApi.runSaved(widget.savedQueryId, 1, 10),
    enabled: Boolean(workspaceId),
  })

  const chartData = (runQuery.data?.groups ?? []).map((g) => ({
    label: g.label,
    value: runQuery.data?.groupByAxis === 'timeLog' ? g.value : g.count,
  }))

  return (
    <div className="grid content-start gap-3 rounded-3xl border border-line bg-surface p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold">{widget.title}</h3>
          <Badge>{runQuery.data?.total ?? 0}</Badge>
        </div>
        {canRemove && (
          <button
            type="button"
            aria-label={t('widgets.removeAria', { title: widget.title })}
            onClick={onRemove}
            className="text-text-muted hover:text-red-600"
          >
            <Trash2 className="size-3.5" />
          </button>
        )}
      </div>

      {runQuery.isPending ? (
        <p className="text-xs text-text-muted">{t('widgets.loading')}</p>
      ) : widget.chartType === 'pie' && chartData.length > 0 ? (
        <SimplePieChart data={chartData} />
      ) : widget.chartType === 'line' && chartData.length > 0 ? (
        <SimpleLineChart data={chartData} />
      ) : chartData.length > 0 ? (
        <SimpleBarChart data={chartData} />
      ) : (
        <p className="text-xs text-text-muted">
          {t('widgets.matchingItems', { count: runQuery.data?.total ?? 0 })}
        </p>
      )}
    </div>
  )
}
