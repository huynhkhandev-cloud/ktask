import {
  QUERY_CHART_TYPES,
  type QueryChartType,
  type QueryCondition,
  type QueryDefinition,
  type QueryMatchMode,
  type QueryRunResultDto,
  type QueryScope,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Play, Plus, Save, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import { queriesApi, queryKeys } from '../api/queries-api'
import { QueryLibrary } from './query-library'
import { QueryResults } from './query-results'

const FIELDS = [
  'type',
  'priority',
  'status',
  'assignee',
  'reporter',
  'sprint',
  'title',
  'dueDate',
  'createdAt',
  'storyPoints',
  'estimateHours',
  'spentHours',
  'loggedAt',
  'loggedBy',
]
const OPERATORS = ['eq', 'neq', 'in', 'lt', 'lte', 'gt', 'gte', 'contains', 'isempty', 'isnotempty']
const GROUP_OPTIONS = [
  '',
  'type',
  'priority',
  'status',
  'assignee',
  'sprint',
  'loggedBy',
  'loggedWeek',
  'loggedMonth',
]

export function ProjectQueriesView() {
  const { t } = useTranslation('queries')
  const { project, hasPermission, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()

  const [match, setMatch] = useState<QueryMatchMode>('all')
  const [conditions, setConditions] = useState<QueryCondition[]>([
    { field: 'type', op: 'eq', values: ['Bug'] },
  ])
  const [groupBy, setGroupBy] = useState<string>('priority')
  const [chartType, setChartType] = useState<QueryChartType>('bar')
  const [result, setResult] = useState<QueryRunResultDto | null>(null)
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [saveScope, setSaveScope] = useState<QueryScope>('Personal')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const presetsQuery = useQuery({
    queryKey: queryKeys.presets,
    queryFn: () => queriesApi.listPresets(),
  })

  const savedQuery = useQuery({
    queryKey: queryKeys.saved(workspaceId, project.id),
    queryFn: () => queriesApi.listSaved(project.id),
    enabled: Boolean(workspaceId),
  })

  const currentDefinition = (): QueryDefinition => ({
    match,
    conditions: conditions.filter((c) => c.field.trim()),
    sort: [{ field: 'updatedAt', direction: 'desc' }],
    groupBy: groupBy || null,
    secondaryGroupBy: null,
    chartType,
    includeArchived: false,
  })

  const runMutation = useMutation({
    mutationFn: (def: QueryDefinition) =>
      queriesApi.runAdHoc({
        projectId: project.id,
        definition: def,
        page: 1,
        pageSize: 100,
      }),
    onSuccess: (res) => {
      setResult(res)
      setNotice(null)
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.queryFailed'),
      }),
  })

  const saveMutation = useMutation({
    mutationFn: () =>
      queriesApi.createSaved({
        projectId: project.id,
        name: saveName.trim(),
        scope: saveScope,
        definition: currentDefinition(),
      }),
    onSuccess: () => {
      setSaveName('')
      setSaveOpen(false)
      setNotice({ tone: 'success', text: t('notices.savedCreated') })
      void queryClient.invalidateQueries({
        queryKey: queryKeys.saved(workspaceId, project.id),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.saveFailed'),
      }),
  })

  const pinMutation = useMutation({
    mutationFn: (savedQueryId: string) =>
      queriesApi.createWidget({
        savedQueryId,
        projectId: project.id,
        scope: 'Personal',
        chartType,
        order: 0,
      }),
    onSuccess: () => {
      setNotice({ tone: 'success', text: t('notices.pinnedToDashboard') })
      void queryClient.invalidateQueries({
        queryKey: queryKeys.widgets(workspaceId),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.pinFailed'),
      }),
  })

  const deleteSavedMutation = useMutation({
    mutationFn: (id: string) => queriesApi.deleteSaved(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: queryKeys.saved(workspaceId, project.id),
      }),
  })

  function applyDefinition(def: QueryDefinition) {
    setMatch(def.match)
    setConditions(def.conditions.length > 0 ? def.conditions : [])
    setGroupBy(def.groupBy ?? '')
    setChartType(def.chartType)
    runMutation.mutate(def)
  }

  return (
    <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[16rem_1fr]">
      <QueryLibrary
        presets={presetsQuery.data ?? []}
        saved={savedQuery.data ?? []}
        onApply={applyDefinition}
        onPin={(id) => pinMutation.mutate(id)}
        onDelete={(id) => deleteSavedMutation.mutate(id)}
      />

      <div className="grid min-w-0 gap-3">
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <section className="grid gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={t('builder.matchModeAria')}
              value={match}
              onChange={(e) => setMatch(e.target.value as QueryMatchMode)}
              className="!w-auto h-9 !rounded-full !px-3.5 !py-0 text-xs font-bold"
            >
              <option value="all">{t('builder.matchAll')}</option>
              <option value="any">{t('builder.matchAny')}</option>
            </Select>
            <Select
              aria-label={t('builder.groupByAria')}
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value)}
              className="!w-auto h-9 !rounded-full !px-3.5 !py-0 text-xs font-bold"
            >
              {GROUP_OPTIONS.map((opt) => (
                <option key={opt || 'none'} value={opt}>
                  {opt
                    ? t('builder.groupByOption', {
                        field: t(`fields.${opt}`, { defaultValue: opt }),
                      })
                    : t('builder.noGrouping')}
                </option>
              ))}
            </Select>
            <Select
              aria-label={t('builder.chartTypeAria')}
              value={chartType}
              onChange={(e) => setChartType(e.target.value as QueryChartType)}
              className="!w-auto h-9 !rounded-full !px-3.5 !py-0 text-xs font-bold"
            >
              {QUERY_CHART_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {t(`chartTypes.${ct}`, { defaultValue: ct })}
                </option>
              ))}
            </Select>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSaveOpen(true)}>
              <Save className="size-3.5" />
              {t('builder.saveQuery')}
            </Button>
            <Button size="sm" disabled={runMutation.isPending} onClick={() => runMutation.mutate(currentDefinition())}>
              <Play className="size-3.5" />
              {t('builder.runQuery')}
            </Button>
          </div>
        </div>

        <h2 className="text-xs font-bold text-text-muted">{t('builder.conditionsHeading')}</h2>
        {conditions.length === 0 && <p className="text-xs text-text-muted">{t('builder.noConditions')}</p>}
        <div className="grid gap-2">
          {conditions.map((cond, idx) => (
            <div
              key={idx}
              className="grid gap-2 rounded-xl bg-surface-muted p-2 sm:grid-cols-[160px_130px_1fr_auto]"
            >
              <Select
                aria-label={t('builder.conditionFieldAria', { index: idx + 1 })}
                value={cond.field}
                onChange={(e) =>
                  setConditions((prev) =>
                    prev.map((c, i) =>
                      i === idx ? { ...c, field: e.target.value } : c,
                    ),
                  )
                }
              >
                {FIELDS.map((f) => (
                  <option key={f} value={f}>
                    {t(`fields.${f}`, { defaultValue: f })}
                  </option>
                ))}
              </Select>
              <Select
                aria-label={t('builder.conditionOperatorAria', { index: idx + 1 })}
                value={cond.op}
                onChange={(e) =>
                  setConditions((prev) =>
                    prev.map((c, i) =>
                      i === idx ? { ...c, op: e.target.value } : c,
                    ),
                  )
                }
              >
                {OPERATORS.map((op) => (
                  <option key={op} value={op}>
                    {t(`operators.${op}`, { defaultValue: op })}
                  </option>
                ))}
              </Select>
              <Input
                aria-label={t('builder.conditionValuesAria', { index: idx + 1 })}
                disabled={cond.op === 'isempty' || cond.op === 'isnotempty'}
                value={cond.values.map(String).join(', ')}
                onChange={(e) =>
                  setConditions((prev) =>
                    prev.map((c, i) =>
                      i === idx
                        ? {
                            ...c,
                            values: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          }
                        : c,
                    ),
                  )
                }
                placeholder={t('builder.conditionValuesPlaceholder')}
              />
              <Button
                variant="danger"
                size="sm"
                aria-label={t('builder.removeConditionAria')}
                onClick={() =>
                  setConditions((prev) => prev.filter((_, i) => i !== idx))
                }
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setConditions((prev) => [...prev, { field: 'priority', op: 'eq', values: ['High'] }])}
          className="flex items-center gap-1.5 justify-self-start text-xs font-bold text-accent"
        >
          <Plus className="size-3.5" />
          {t('builder.addCondition')}
        </button>
      </section>

      {result ? (
        <QueryResults result={result} chartType={chartType} projectKey={project.key} />
      ) : (
        <p className="rounded-2xl border-2 border-dashed border-line px-4 py-10 text-center text-sm text-text-muted">
          {t('results.idle')}
        </p>
      )}
      </div>

      <Dialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title={t('saveDialog.title')}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!saveName.trim()) return
            saveMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="sq-name" label={t('saveDialog.nameLabel')}>
            <Input
              id="sq-name"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder={t('saveDialog.namePlaceholder')}
              required
            />
          </FormField>
          <FormField id="sq-scope" label={t('saveDialog.visibilityLabel')}>
            <Select
              id="sq-scope"
              value={saveScope}
              onChange={(e) => setSaveScope(e.target.value as QueryScope)}
            >
              <option value="Personal">{t('saveDialog.scopePersonal')}</option>
              {hasPermission('WorkItemWrite') && (
                <option value="Project">{t('saveDialog.scopeProject')}</option>
              )}
            </Select>
          </FormField>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setSaveOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {t('actions.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
