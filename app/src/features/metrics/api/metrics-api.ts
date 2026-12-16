import type {
  CreateKeyResultInput,
  CreateKpiInput,
  CreateMetricDefinitionInput,
  CreateObjectiveInput,
  KpiDto,
  MetricDefinitionDto,
  MetricFieldDescriptorDto,
  MetricScope,
  MetricSource,
  MetricTrendPointDto,
  MetricValueDto,
  ObjectiveDto,
  PreviewMetricInput,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const metricKeys = {
  fields: (source: MetricSource) => ['metrics', 'fields', source] as const,
  definitions: (wsId: string | null, scope?: string, scopeId?: string | null) =>
    [wsId, 'metrics', 'defs', scope ?? 'all', scopeId ?? ''] as const,
  kpis: (wsId: string | null, scope?: string, scopeId?: string | null) =>
    [wsId, 'metrics', 'kpis', scope ?? 'all', scopeId ?? ''] as const,
  objectives: (wsId: string | null, scope?: string, scopeId?: string | null) =>
    [wsId, 'metrics', 'objectives', scope ?? 'all', scopeId ?? ''] as const,
  trend: (wsId: string | null, defId: string, scope: string, scopeId?: string | null) =>
    [wsId, 'metrics', 'trend', defId, scope, scopeId ?? ''] as const,
}

export const metricsApi = {
  getFields: (source: MetricSource) =>
    apiFetch<MetricFieldDescriptorDto[]>(
      `/metrics/fields?source=${encodeURIComponent(source)}`,
    ),

  listDefinitions: (scope?: MetricScope, scopeId?: string | null) => {
    const q = new URLSearchParams()
    if (scope) q.set('scope', scope)
    if (scopeId) q.set('scopeId', scopeId)
    const qs = q.toString() ? `?${q.toString()}` : ''
    return apiFetch<MetricDefinitionDto[]>(`/metrics/definitions${qs}`)
  },

  createDefinition: (body: CreateMetricDefinitionInput) =>
    apiFetch<MetricDefinitionDto>('/metrics/definitions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteDefinition: (id: string) =>
    apiFetch<void>(`/metrics/definitions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  preview: (body: PreviewMetricInput) =>
    apiFetch<MetricValueDto>('/metrics/preview', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getDefinitionTrend: (
    defId: string,
    scope: MetricScope,
    scopeId?: string | null,
  ) => {
    const q = new URLSearchParams({ scope })
    if (scopeId) q.set('scopeId', scopeId)
    return apiFetch<MetricTrendPointDto[]>(
      `/metrics/definitions/${encodeURIComponent(defId)}/trend?${q.toString()}`,
    )
  },

  listKpis: (scope?: MetricScope, scopeId?: string | null) => {
    const q = new URLSearchParams()
    if (scope) q.set('scope', scope)
    if (scopeId) q.set('scopeId', scopeId)
    const qs = q.toString() ? `?${q.toString()}` : ''
    return apiFetch<KpiDto[]>(`/metrics/kpis${qs}`)
  },

  createKpi: (body: CreateKpiInput) =>
    apiFetch<KpiDto>('/metrics/kpis', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteKpi: (id: string) =>
    apiFetch<void>(`/metrics/kpis/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listObjectives: (scope?: MetricScope, scopeId?: string | null) => {
    const q = new URLSearchParams()
    if (scope) q.set('scope', scope)
    if (scopeId) q.set('scopeId', scopeId)
    const qs = q.toString() ? `?${q.toString()}` : ''
    return apiFetch<ObjectiveDto[]>(`/metrics/objectives${qs}`)
  },

  createObjective: (body: CreateObjectiveInput) =>
    apiFetch<ObjectiveDto>('/metrics/objectives', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteObjective: (id: string) =>
    apiFetch<void>(`/metrics/objectives/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  addKeyResult: (objectiveId: string, body: CreateKeyResultInput) =>
    apiFetch<ObjectiveDto>(
      `/metrics/objectives/${encodeURIComponent(objectiveId)}/key-results`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  deleteKeyResult: (keyResultId: string) =>
    apiFetch<void>(`/metrics/key-results/${encodeURIComponent(keyResultId)}`, {
      method: 'DELETE',
    }),
}
