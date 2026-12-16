import {
  QUERY_CHART_TYPES,
  type QueryChartType,
  type ReportDto,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import {
  SimpleBarChart,
  SimpleLineChart,
  SimplePieChart,
} from '../../../shared/ui/simple-charts'
import { queriesApi, queryKeys } from '../api/queries-api'
import { ReportsEmpty } from './reports-empty'

export function ReportsView({
  projectId,
  canManage = true,
}: {
  projectId?: string
  canManage?: boolean
}) {
  const { t } = useTranslation('queries')
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const queryClient = useQueryClient()

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [panelQueryId, setPanelQueryId] = useState('')
  const [panelTitle, setPanelTitle] = useState('')
  const [panelChart, setPanelChart] = useState<QueryChartType>('bar')
  const [error, setError] = useState<string | null>(null)

  const reportsQuery = useQuery({
    queryKey: queryKeys.reports(workspaceId, projectId),
    queryFn: () => queriesApi.listReports(projectId),
    enabled: Boolean(workspaceId),
  })

  const savedQueries = useQuery({
    queryKey: queryKeys.saved(workspaceId, projectId),
    queryFn: () => queriesApi.listSaved(projectId),
    enabled: Boolean(workspaceId),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      queriesApi.createReport({
        projectId: projectId ?? null,
        name: name.trim(),
        panels: panelQueryId
          ? [
              {
                savedQueryId: panelQueryId,
                title: panelTitle.trim() || t('reports.defaultPanelTitle'),
                chartType: panelChart,
                width: 'half',
              },
            ]
          : [],
      }),
    onSuccess: (created) => {
      setName('')
      setPanelTitle('')
      setCreateOpen(false)
      setSelectedId(created.id)
      setError(null)
      void queryClient.invalidateQueries({
        queryKey: queryKeys.reports(workspaceId, projectId),
      })
    },
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, t)
          : t('errors.createReportFailed'),
      ),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => queriesApi.deleteReport(id),
    onSuccess: () => {
      setSelectedId(null)
      void queryClient.invalidateQueries({
        queryKey: queryKeys.reports(workspaceId, projectId),
      })
    },
  })

  const reports = reportsQuery.data ?? []
  const active: ReportDto | null =
    reports.find((r) => r.id === selectedId) ?? reports[0] ?? null

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {reports.length > 0 && (
          <div className="flex flex-wrap gap-0.5 rounded-[20px] bg-surface p-1">
            {reports.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={active?.id === r.id}
                onClick={() => setSelectedId(r.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                  active?.id === r.id ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        )}
        {canManage && (
          <div className="ml-auto">
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              {t('reports.newReport')}
            </Button>
          </div>
        )}
      </div>

      {error && <Banner tone="error">{error}</Banner>}

      {reportsQuery.isPending ? (
        <p className="text-sm text-text-muted">{t('reports.loading')}</p>
      ) : !active ? (
        <ReportsEmpty projectId={projectId} canManage={canManage} onCreate={() => setCreateOpen(true)} />
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-extrabold">{active.name}</h2>
              {active.description && <p className="text-xs text-text-muted">{active.description}</p>}
            </div>
            {canManage && (
              <Button variant="danger" size="sm" onClick={() => deleteMutation.mutate(active.id)}>
                <Trash2 className="size-3.5" />
                {t('actions.delete')}
              </Button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {active.panels.map((panel) => (
              <ReportPanelCard
                key={panel.id}
                workspaceId={workspaceId}
                savedQueryId={panel.savedQueryId}
                title={panel.title}
                chartType={panel.chartType}
                fullWidth={panel.width === 'full'}
              />
            ))}
          </div>
        </div>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('reports.createDialogTitle')}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!name.trim()) return
            createMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="rep-name" label={t('reports.nameLabel')}>
            <Input
              id="rep-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('reports.namePlaceholder')}
              required
            />
          </FormField>
          <FormField id="rep-sq" label={t('reports.initialPanelLabel')}>
            <Select
              id="rep-sq"
              value={panelQueryId}
              onChange={(e) => setPanelQueryId(e.target.value)}
            >
              <option value="">{t('reports.noneOption')}</option>
              {(savedQueries.data ?? []).map((sq) => (
                <option key={sq.id} value={sq.id}>
                  {sq.name}
                </option>
              ))}
            </Select>
          </FormField>
          {savedQueries.data?.length === 0 && (
            <p className="rounded-xl bg-surface-muted px-3 py-2 text-xs text-text-muted">{t('reports.noSavedQueries')}</p>
          )}
          {panelQueryId && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="rep-pt" label={t('reports.panelTitleLabel')}>
                <Input
                  id="rep-pt"
                  value={panelTitle}
                  onChange={(e) => setPanelTitle(e.target.value)}
                  placeholder={t('reports.panelTitlePlaceholder')}
                />
              </FormField>
              <FormField id="rep-ct" label={t('reports.visualizationLabel')}>
                <Select
                  id="rep-ct"
                  value={panelChart}
                  onChange={(e) => setPanelChart(e.target.value as QueryChartType)}
                >
                  {QUERY_CHART_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {t(`chartTypes.${ct}`, { defaultValue: ct })}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
          )}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {t('reports.createSubmit')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}

function ReportPanelCard({
  workspaceId,
  savedQueryId,
  title,
  chartType,
  fullWidth,
}: {
  workspaceId: string | null
  savedQueryId: string
  title: string
  chartType: QueryChartType
  fullWidth: boolean
}) {
  const { t } = useTranslation('queries')
  const runQuery = useQuery({
    queryKey: queryKeys.runSaved(workspaceId, savedQueryId),
    queryFn: () => queriesApi.runSaved(savedQueryId, 1, 20),
    enabled: Boolean(workspaceId),
  })

  const data = (runQuery.data?.groups ?? []).map((g) => ({
    label: g.label,
    value: runQuery.data?.groupByAxis === 'timeLog' ? g.value : g.count,
  }))

  return (
    <section
      className={`grid content-start gap-3 rounded-2xl border border-line bg-surface p-4 ${
        fullWidth ? 'md:col-span-2' : ''
      }`}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold">{title}</h3>
        <p className="flex items-baseline gap-1">
          <span className="text-2xl font-extrabold tabular-nums">{runQuery.data?.total ?? 0}</span>
          <span className="text-xs text-text-muted">{t('reports.total')}</span>
        </p>
      </div>
      {runQuery.isPending ? (
        <p className="text-xs text-text-muted">{t('reports.runningQuery')}</p>
      ) : chartType === 'pie' && data.length > 0 ? (
        <SimplePieChart data={data} />
      ) : chartType === 'line' && data.length > 0 ? (
        <SimpleLineChart data={data} />
      ) : data.length > 0 ? (
        <SimpleBarChart data={data} />
      ) : (
        <p className="text-xs text-text-muted">
          {t('reports.matchingWorkItems', { count: runQuery.data?.total ?? 0 })}
        </p>
      )}
    </section>
  )
}
