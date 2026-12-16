import {
  METRIC_AGGREGATION_TYPES,
  METRIC_DIRECTIONS,
  METRIC_SOURCES,
  METRIC_UNITS,
  type MetricAggregationType,
  type MetricDirection,
  type MetricScope,
  type MetricSource,
  type MetricSpec,
  type MetricUnit,
  type MetricValueDto,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, Plus } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import { DateInput } from '../../../shared/ui/date-input'
import { metricKeys, metricsApi } from '../api/metrics-api'
import { KpiList } from './kpi-list'
import { MetricCatalog } from './metric-catalog'
import { formatMetricValue } from './metric-format'
import { ObjectiveList } from './objective-list'

/** "true" and "false" are typed as text but compared as booleans. */
const toLiteral = (value: string) => (value === 'true' ? true : value === 'false' ? false : value)

export function MeasurementPanel({
  scope,
  scopeId = null,
  canManage = false,
}: {
  scope: MetricScope
  scopeId?: string | null
  canManage?: boolean
}) {
  const { t } = useTranslation('metrics')
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<'kpis' | 'okrs' | 'builder'>('kpis')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  // KPI modal
  const [kpiOpen, setKpiOpen] = useState(false)
  const [kpiName, setKpiName] = useState('')
  const [kpiDefId, setKpiDefId] = useState('')
  const [kpiTarget, setKpiTarget] = useState('90')
  const [kpiWarn, setKpiWarn] = useState('75')
  const [kpiDir, setKpiDir] = useState<MetricDirection>('Increase')

  // Objective & KR modals
  const [objOpen, setObjOpen] = useState(false)
  const [objTitle, setObjTitle] = useState('')
  const [objStart, setObjStart] = useState(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [objEnd, setObjEnd] = useState(() =>
    new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10),
  )
  const [krForObjId, setKrForObjId] = useState<string | null>(null)
  const [krTitle, setKrTitle] = useState('')
  const [krDefId, setKrDefId] = useState('')
  const [krStart, setKrStart] = useState('0')
  const [krTarget, setKrTarget] = useState('100')

  // Dynamic Metric Builder state (switching source clears field choices!)
  const [bName, setBName] = useState('')
  const [bSource, setBSource] = useState<MetricSource>('WorkItems')
  const [bAggType, setBAggType] = useState<MetricAggregationType>('Count')
  const [bAggField, setBAggField] = useState('')
  const [bGroupBy, setBGroupBy] = useState('')
  const [bUnit, setBUnit] = useState<MetricUnit>('Count')
  const [bFilterField, setBFilterField] = useState('')
  const [bFilterVal, setBFilterVal] = useState('')
  const [bNumField, setBNumField] = useState('')
  const [bNumVal, setBNumVal] = useState('true')
  const [previewVal, setPreviewVal] = useState<MetricValueDto | null>(null)

  const defsQuery = useQuery({
    queryKey: metricKeys.definitions(workspaceId, scope, scopeId),
    queryFn: () => metricsApi.listDefinitions(scope, scopeId),
    enabled: Boolean(workspaceId),
  })

  const kpisQuery = useQuery({
    queryKey: metricKeys.kpis(workspaceId, scope, scopeId),
    queryFn: () => metricsApi.listKpis(scope, scopeId),
    enabled: Boolean(workspaceId),
  })

  const objsQuery = useQuery({
    queryKey: metricKeys.objectives(workspaceId, scope, scopeId),
    queryFn: () => metricsApi.listObjectives(scope, scopeId),
    enabled: Boolean(workspaceId),
  })

  const fieldsQuery = useQuery({
    queryKey: metricKeys.fields(bSource),
    queryFn: () => metricsApi.getFields(bSource),
    enabled: tab === 'builder',
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: metricKeys.definitions(workspaceId, scope, scopeId),
    })
    void queryClient.invalidateQueries({
      queryKey: metricKeys.kpis(workspaceId, scope, scopeId),
    })
    void queryClient.invalidateQueries({
      queryKey: metricKeys.objectives(workspaceId, scope, scopeId),
    })
  }

  const createKpiMutation = useMutation({
    mutationFn: () =>
      metricsApi.createKpi({
        name: kpiName.trim(),
        metricDefinitionId: kpiDefId || (defsQuery.data?.[0]?.id ?? ''),
        scope,
        scopeId,
        targetValue: Number(kpiTarget),
        warningValue: Number(kpiWarn),
        direction: kpiDir,
        reviewPeriod: 'month',
      }),
    onSuccess: () => {
      setKpiName('')
      setKpiOpen(false)
      setNotice({ tone: 'success', text: t('notices.kpiCreated') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.createKpiFailed'),
      }),
  })

  const deleteKpiMutation = useMutation({
    mutationFn: (id: string) => metricsApi.deleteKpi(id),
    onSuccess: invalidate,
  })

  const createObjMutation = useMutation({
    mutationFn: () =>
      metricsApi.createObjective({
        title: objTitle.trim(),
        scope,
        scopeId,
        startDate: new Date(`${objStart}T00:00:00Z`).toISOString(),
        endDate: new Date(`${objEnd}T23:59:59Z`).toISOString(),
      }),
    onSuccess: () => {
      setObjTitle('')
      setObjOpen(false)
      setNotice({ tone: 'success', text: t('notices.objectiveCreated') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.createObjectiveFailed'),
      }),
  })

  const deleteObjMutation = useMutation({
    mutationFn: (id: string) => metricsApi.deleteObjective(id),
    onSuccess: invalidate,
  })

  const addKrMutation = useMutation({
    mutationFn: () =>
      metricsApi.addKeyResult(krForObjId!, {
        title: krTitle.trim(),
        metricDefinitionId: krDefId || (defsQuery.data?.[0]?.id ?? ''),
        startValue: Number(krStart),
        targetValue: Number(krTarget),
        weight: 1,
      }),
    onSuccess: () => {
      setKrTitle('')
      setKrForObjId(null)
      setNotice({ tone: 'success', text: t('notices.keyResultAdded') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.addKeyResultFailed'),
      }),
  })

  const deleteKrMutation = useMutation({
    mutationFn: (krId: string) => metricsApi.deleteKeyResult(krId),
    onSuccess: invalidate,
  })

  function buildBuilderSpec(): MetricSpec {
    return {
      source: bSource,
      ...(bFilterField && bFilterVal
        ? {
            filter: {
              match: 'All',
              conditions: [
                {
                  field: bFilterField,
                  op: 'eq',
                  values: [toLiteral(bFilterVal)],
                },
              ],
            },
          }
        : {}),
      aggregation: {
        type: bAggType,
        ...(bAggField ? { field: bAggField } : {}),
        ...(bAggType === 'Percentile' ? { percentile: 95 } : {}),
        ...(bAggType === 'Ratio' && bNumField
          ? {
              numerator: {
                match: 'All',
                conditions: [
                  {
                    field: bNumField,
                    op: 'eq',
                    values: [toLiteral(bNumVal)],
                  },
                ],
              },
            }
          : {}),
      },
      groupBy: bGroupBy || null,
      unit: bUnit,
      includeArchived: false,
    }
  }

  const previewMutation = useMutation({
    mutationFn: () =>
      metricsApi.preview({
        scope,
        scopeId,
        spec: buildBuilderSpec(),
      }),
    onSuccess: (val) => {
      setPreviewVal(val)
      setNotice(null)
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.previewFailed'),
      }),
  })

  const saveDefMutation = useMutation({
    mutationFn: () =>
      metricsApi.createDefinition({
        name: bName.trim(),
        direction: 'Increase',
        scope,
        scopeId,
        isPublicApiEnabled: false,
        spec: buildBuilderSpec(),
      }),
    onSuccess: () => {
      setBName('')
      setNotice({ tone: 'success', text: t('notices.definitionSaved') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.saveMetricFailed'),
      }),
  })

  const fields = fieldsQuery.data ?? []
  const defs = defsQuery.data ?? []
  const openKpi = () => {
    setKpiDefId(defs[0]?.id ?? '')
    setKpiOpen(true)
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-0.5 rounded-[20px] bg-surface p-1">
          {(
            [
              ['kpis', t('tabs.kpis', { count: (kpisQuery.data ?? []).length })],
              ['okrs', t('tabs.okrs', { count: (objsQuery.data ?? []).length })],
              ['builder', t('tabs.builder', { count: defs.length })],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === id ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {canManage && (
          <div className="flex gap-2">
            {tab === 'kpis' && (
              <Button
                size="sm"
                onClick={openKpi}
              >
                <Plus className="size-3.5" />
                {t('actions.newKpi')}
              </Button>
            )}
            {tab === 'okrs' && (
              <Button size="sm" onClick={() => setObjOpen(true)}>
                <Plus className="size-3.5" />
                {t('actions.newObjective')}
              </Button>
            )}
          </div>
        )}
      </div>

      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      {tab === 'kpis' && (
        <KpiList kpis={kpisQuery.data ?? []} canManage={canManage} onCreate={openKpi} onDelete={(id) => deleteKpiMutation.mutate(id)} />
      )}

      {tab === 'okrs' && (
        <ObjectiveList
          objectives={objsQuery.data ?? []}
          canManage={canManage}
          onCreate={() => setObjOpen(true)}
          onAddKeyResult={(id) => {
            setKrDefId(defs[0]?.id ?? '')
            setKrForObjId(id)
          }}
          onDelete={(id) => deleteObjMutation.mutate(id)}
          onDeleteKeyResult={(id) => deleteKrMutation.mutate(id)}
        />
      )}

      {tab === 'builder' && (
        <div className="grid items-start gap-3 xl:grid-cols-[1fr_20rem]">
          <section className="grid gap-4 rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-base font-extrabold">
              {t('builder.heading')}
            </h2>
            <h3 className="text-xs font-bold text-text-muted">{t('builder.sourceHeading')}</h3>
            <div className="grid gap-3 rounded-xl bg-surface-muted p-3 sm:grid-cols-2 lg:grid-cols-4">
              <FormField id="mb-src" label={t('builder.dataSourceLabel')}>
                <Select
                  id="mb-src"
                  value={bSource}
                  onChange={(e) => {
                    // Switching source clears all source-specific field selections
                    setBSource(e.target.value as MetricSource)
                    setBAggField('')
                    setBGroupBy('')
                    setBFilterField('')
                    setBNumField('')
                    setPreviewVal(null)
                  }}
                >
                  {METRIC_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {t(`enums.sources.${s}`, { defaultValue: s })}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="mb-agg" label={t('builder.aggregationLabel')}>
                <Select
                  id="mb-agg"
                  value={bAggType}
                  onChange={(e) =>
                    setBAggType(e.target.value as MetricAggregationType)
                  }
                >
                  {METRIC_AGGREGATION_TYPES.map((a) => (
                    <option key={a} value={a}>
                      {t(`enums.aggregations.${a}`, { defaultValue: a })}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="mb-unit" label={t('builder.unitLabel')}>
                <Select
                  id="mb-unit"
                  value={bUnit}
                  onChange={(e) => setBUnit(e.target.value as MetricUnit)}
                >
                  {METRIC_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {t(`enums.units.${u}`, { defaultValue: u })}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="mb-grp" label={t('builder.groupByLabel')}>
                <Select
                  id="mb-grp"
                  value={bGroupBy}
                  onChange={(e) => setBGroupBy(e.target.value)}
                >
                  <option value="">{t('builder.noneOption')}</option>
                  {fields
                    .filter((f) => f.groupable)
                    .map((f) => (
                      <option key={f.field} value={f.field}>
                        {f.label}
                      </option>
                    ))}
                </Select>
              </FormField>
            </div>

            <h3 className="text-xs font-bold text-text-muted">{t('builder.filterHeading')}</h3>
            <div className="grid gap-3 rounded-xl bg-surface-muted p-3 sm:grid-cols-3">
              {bAggType !== 'Count' && bAggType !== 'Ratio' && (
                <FormField id="mb-af" label={t('builder.numericFieldLabel')}>
                  <Select
                    id="mb-af"
                    value={bAggField}
                    onChange={(e) => setBAggField(e.target.value)}
                  >
                    <option value="">{t('builder.selectFieldOption')}</option>
                    {fields
                      .filter((f) => f.aggregatable)
                      .map((f) => (
                        <option key={f.field} value={f.field}>
                          {f.label}
                        </option>
                      ))}
                  </Select>
                </FormField>
              )}

              {bAggType === 'Ratio' && (
                <>
                  <FormField id="mb-nf" label={t('builder.numeratorFieldLabel')}>
                    <Select
                      id="mb-nf"
                      value={bNumField}
                      onChange={(e) => setBNumField(e.target.value)}
                    >
                      <option value="">{t('builder.selectFieldOption')}</option>
                      {fields
                        .filter((f) => f.filterable)
                        .map((f) => (
                          <option key={f.field} value={f.field}>
                            {f.label}
                          </option>
                        ))}
                    </Select>
                  </FormField>
                  <FormField id="mb-nv" label={t('builder.numeratorEqualsLabel')}>
                    <Input
                      id="mb-nv"
                      value={bNumVal}
                      onChange={(e) => setBNumVal(e.target.value)}
                    />
                  </FormField>
                </>
              )}

              <FormField id="mb-ff" label={t('builder.filterFieldLabel')}>
                <Select
                  id="mb-ff"
                  value={bFilterField}
                  onChange={(e) => setBFilterField(e.target.value)}
                >
                  <option value="">{t('builder.noFilterOption')}</option>
                  {fields
                    .filter((f) => f.filterable)
                    .map((f) => (
                      <option key={f.field} value={f.field}>
                        {f.label}
                      </option>
                    ))}
                </Select>
              </FormField>

              {bFilterField && (
                <FormField id="mb-fv" label={t('builder.filterEqualsLabel')}>
                  <Input
                    id="mb-fv"
                    value={bFilterVal}
                    onChange={(e) => setBFilterVal(e.target.value)}
                    placeholder={t('builder.filterEqualsPlaceholder')}
                  />
                </FormField>
              )}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4">
              {canManage ? (
                <div className="flex flex-1 flex-wrap items-end gap-2">
                  <FormField id="mb-name" label={t('builder.saveAsLabel')}>
                    <Input
                      id="mb-name"
                      value={bName}
                      onChange={(e) => setBName(e.target.value)}
                      placeholder={t('builder.saveAsPlaceholder')}
                      className="w-64"
                    />
                  </FormField>
                  <Button
                    size="sm"
                    disabled={!bName.trim() || saveDefMutation.isPending}
                    onClick={() => saveDefMutation.mutate()}
                  >
                    {t('builder.saveMetricButton')}
                  </Button>
                </div>
              ) : (
                <div />
              )}
              <Button
                variant="secondary"
                size="sm"
                disabled={previewMutation.isPending}
                onClick={() => previewMutation.mutate()}
              >
                <Eye className="size-3.5" />
                {t('builder.previewButton')}
              </Button>
            </div>

            {previewVal && (
              <div className="rounded-xl border border-accent bg-surface-muted p-4 text-sm">
                <strong>{t('builder.previewLabel')}</strong>{' '}
                <span className="text-2xl font-extrabold tabular-nums">
                  {formatMetricValue(t, previewVal.value, previewVal.unit)}
                </span>{' '}
                <span className="text-xs text-text-muted">
                  ({t('builder.sampleSize', { count: previewVal.sampleSize })})
                </span>
              </div>
            )}
          </section>

          <MetricCatalog definitions={defs} />
        </div>
      )}

      {/* Create KPI Dialog */}
      <Dialog
        open={kpiOpen}
        onClose={() => setKpiOpen(false)}
        title={t('kpiDialog.title')}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!kpiName.trim()) return
            createKpiMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="kpi-name" label={t('kpiDialog.nameLabel')}>
            <Input
              id="kpi-name"
              value={kpiName}
              onChange={(e) => setKpiName(e.target.value)}
              placeholder={t('kpiDialog.namePlaceholder')}
              required
            />
          </FormField>
          <FormField id="kpi-def" label={t('kpiDialog.metricLabel')}>
            <Select
              id="kpi-def"
              value={kpiDefId}
              onChange={(e) => setKpiDefId(e.target.value)}
            >
              {defs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (
                  {t(`enums.units.${d.spec.unit}`, { defaultValue: d.spec.unit })}
                  )
                </option>
              ))}
            </Select>
          </FormField>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField id="kpi-dir" label={t('kpiDialog.directionLabel')}>
              <Select
                id="kpi-dir"
                value={kpiDir}
                onChange={(e) => setKpiDir(e.target.value as MetricDirection)}
              >
                {METRIC_DIRECTIONS.map((d) => (
                  <option key={d} value={d}>
                    {t(`enums.directions.${d}`, { defaultValue: d })}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="kpi-tgt" label={t('kpiDialog.targetLabel')}>
              <Input
                id="kpi-tgt"
                type="number"
                step="0.1"
                value={kpiTarget}
                onChange={(e) => setKpiTarget(e.target.value)}
                required
              />
            </FormField>
            <FormField id="kpi-wrn" label={t('kpiDialog.warningLabel')}>
              <Input
                id="kpi-wrn"
                type="number"
                step="0.1"
                value={kpiWarn}
                onChange={(e) => setKpiWarn(e.target.value)}
                required
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setKpiOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={createKpiMutation.isPending}>
              {t('kpiDialog.submit')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Create Objective Dialog */}
      <Dialog
        open={objOpen}
        onClose={() => setObjOpen(false)}
        title={t('objectiveDialog.title')}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!objTitle.trim()) return
            createObjMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="obj-title" label={t('objectiveDialog.titleLabel')}>
            <Input
              id="obj-title"
              value={objTitle}
              onChange={(e) => setObjTitle(e.target.value)}
              placeholder={t('objectiveDialog.titlePlaceholder')}
              required
            />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="obj-start" label={t('objectiveDialog.startDateLabel')}>
              <DateInput
                id="obj-start"
                value={objStart}
                onChange={(e) => setObjStart(e.target.value)}
                required
              />
            </FormField>
            <FormField id="obj-end" label={t('objectiveDialog.endDateLabel')}>
              <DateInput
                id="obj-end"
                value={objEnd}
                onChange={(e) => setObjEnd(e.target.value)}
                required
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setObjOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={createObjMutation.isPending}>
              {t('objectiveDialog.submit')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Key Result Dialog */}
      <Dialog
        open={Boolean(krForObjId)}
        onClose={() => setKrForObjId(null)}
        title={t('keyResultDialog.title')}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!krTitle.trim()) return
            addKrMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="kr-title" label={t('keyResultDialog.titleLabel')}>
            <Input
              id="kr-title"
              value={krTitle}
              onChange={(e) => setKrTitle(e.target.value)}
              placeholder={t('keyResultDialog.titlePlaceholder')}
              required
            />
          </FormField>
          <FormField id="kr-def" label={t('keyResultDialog.metricLabel')}>
            <Select
              id="kr-def"
              value={krDefId}
              onChange={(e) => setKrDefId(e.target.value)}
            >
              {defs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (
                  {t(`enums.units.${d.spec.unit}`, { defaultValue: d.spec.unit })}
                  )
                </option>
              ))}
            </Select>
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="kr-start" label={t('keyResultDialog.startValueLabel')}>
              <Input
                id="kr-start"
                type="number"
                step="0.1"
                value={krStart}
                onChange={(e) => setKrStart(e.target.value)}
              />
            </FormField>
            <FormField id="kr-tgt" label={t('keyResultDialog.targetValueLabel')}>
              <Input
                id="kr-tgt"
                type="number"
                step="0.1"
                value={krTarget}
                onChange={(e) => setKrTarget(e.target.value)}
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setKrForObjId(null)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={addKrMutation.isPending}>
              {t('keyResultDialog.submit')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
