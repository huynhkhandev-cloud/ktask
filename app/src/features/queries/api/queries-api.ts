import type {
  AdHocQueryInput,
  CreateDashboardWidgetInput,
  CreateReportInput,
  CreateSavedQueryInput,
  DashboardWidgetDto,
  QueryPresetDto,
  QueryRunResultDto,
  ReportDto,
  SavedQueryDto,
  UpdateReportInput,
  UpdateSavedQueryInput,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const queryKeys = {
  presets: ['queries', 'presets'] as const,
  saved: (workspaceId: string | null, projectId?: string | null) =>
    [workspaceId, 'queries', 'saved', projectId ?? 'all'] as const,
  runSaved: (workspaceId: string | null, id: string) =>
    [workspaceId, 'queries', 'run', id] as const,
  widgets: (workspaceId: string | null, projectId?: string | null) =>
    [workspaceId, 'queries', 'widgets', projectId ?? 'all'] as const,
  reports: (workspaceId: string | null, projectId?: string | null) =>
    [workspaceId, 'queries', 'reports', projectId ?? 'all'] as const,
}

export const queriesApi = {
  listPresets: () =>
    apiFetch<QueryPresetDto[]>('/work-items/saved-queries/presets'),

  runAdHoc: (body: AdHocQueryInput) =>
    apiFetch<QueryRunResultDto>('/work-items/query', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listSaved: (projectId?: string) => {
    const q = projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''
    return apiFetch<SavedQueryDto[]>(`/work-items/saved-queries${q}`)
  },

  createSaved: (body: CreateSavedQueryInput) =>
    apiFetch<SavedQueryDto>('/work-items/saved-queries', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateSaved: (id: string, body: UpdateSavedQueryInput) =>
    apiFetch<SavedQueryDto>(
      `/work-items/saved-queries/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteSaved: (id: string) =>
    apiFetch<void>(`/work-items/saved-queries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  runSaved: (id: string, page = 1, pageSize = 50) =>
    apiFetch<QueryRunResultDto>(
      `/work-items/saved-queries/${encodeURIComponent(id)}/run?page=${page}&pageSize=${pageSize}`,
    ),

  listWidgets: (projectId?: string) => {
    const q = projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''
    return apiFetch<DashboardWidgetDto[]>(`/work-items/dashboard-widgets${q}`)
  },

  createWidget: (body: CreateDashboardWidgetInput) =>
    apiFetch<DashboardWidgetDto>('/work-items/dashboard-widgets', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteWidget: (id: string) =>
    apiFetch<void>(`/work-items/dashboard-widgets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listReports: (projectId?: string) => {
    const q = projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''
    return apiFetch<ReportDto[]>(`/work-items/reports${q}`)
  },

  createReport: (body: CreateReportInput) =>
    apiFetch<ReportDto>('/work-items/reports', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateReport: (id: string, body: UpdateReportInput) =>
    apiFetch<ReportDto>(`/work-items/reports/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteReport: (id: string) =>
    apiFetch<void>(`/work-items/reports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
}
