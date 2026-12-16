import type {
  CfdPointDto,
  FlowMetricsDto,
  MemberActivityEntryDto,
  MemberPerformanceScoreDto,
  MemberWorkloadDto,
  PerformancePeriod,
  PerformanceSettingsDto,
  PerformanceTrendPointDto,
  ProjectBreakdownDto,
  ProjectHealthDto,
  ProjectTargetsDto,
  SprintHealthDto,
  UpdatePerformanceSettingsInput,
  UpdateProjectTargetsInput,
  VelocitySprintDto,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const analyticsKeys = {
  projectHealth: (wsId: string | null, projectId: string) =>
    [wsId, 'analytics', 'health', projectId] as const,
  velocity: (wsId: string | null, projectId: string) =>
    [wsId, 'analytics', 'velocity', projectId] as const,
  breakdown: (wsId: string | null, projectId: string) =>
    [wsId, 'analytics', 'breakdown', projectId] as const,
  flow: (wsId: string | null, projectId: string) =>
    [wsId, 'analytics', 'flow', projectId] as const,
  cfd: (wsId: string | null, projectId: string) =>
    [wsId, 'analytics', 'cfd', projectId] as const,
  workload: (wsId: string | null, projectId: string) =>
    [wsId, 'analytics', 'workload', projectId] as const,
  trend: (wsId: string | null, projectId: string, period: string) =>
    [wsId, 'analytics', 'trend', projectId, period] as const,
  projectMemberPerf: (wsId: string | null, projectId: string, period: string) =>
    [wsId, 'analytics', 'project-member-perf', projectId, period] as const,
  memberActivity: (wsId: string | null, projectId: string, memberId?: string) =>
    [wsId, 'analytics', 'activity', projectId, memberId ?? 'all'] as const,
  myPerf: (wsId: string | null, period: string) =>
    [wsId, 'analytics', 'my-perf', period] as const,
  allPerf: (wsId: string | null, period: string) =>
    [wsId, 'analytics', 'all-perf', period] as const,
  settings: (wsId: string | null) => [wsId, 'analytics', 'settings'] as const,
  targets: (wsId: string | null, projectId: string) =>
    [wsId, 'analytics', 'targets', projectId] as const,
}

export const analyticsApi = {
  getProjectHealth: (projectId: string) =>
    apiFetch<ProjectHealthDto>(
      `/analytics/project/${encodeURIComponent(projectId)}/health`,
    ),

  getVelocity: (projectId: string) =>
    apiFetch<VelocitySprintDto[]>(
      `/analytics/project/${encodeURIComponent(projectId)}/velocity`,
    ),

  getBreakdown: (projectId: string) =>
    apiFetch<ProjectBreakdownDto>(
      `/analytics/project/${encodeURIComponent(projectId)}/breakdown`,
    ),

  getFlowMetrics: (projectId: string, days = 30) =>
    apiFetch<FlowMetricsDto>(
      `/analytics/project/${encodeURIComponent(projectId)}/flow-metrics?days=${days}`,
    ),

  getCfd: (projectId: string, days = 30) =>
    apiFetch<CfdPointDto[]>(
      `/analytics/project/${encodeURIComponent(projectId)}/cfd?days=${days}`,
    ),

  getSprintHealth: (sprintId: string) =>
    apiFetch<SprintHealthDto>(
      `/analytics/sprint/${encodeURIComponent(sprintId)}/health`,
    ),

  getWorkload: (projectId: string) =>
    apiFetch<MemberWorkloadDto[]>(
      `/analytics/project/${encodeURIComponent(projectId)}/workload`,
    ),

  getTrend: (projectId: string, period: PerformancePeriod = 'week') =>
    apiFetch<PerformanceTrendPointDto[]>(
      `/analytics/project/${encodeURIComponent(projectId)}/performance-trend?period=${period}`,
    ),

  getProjectMemberPerformance: (projectId: string, period: PerformancePeriod) =>
    apiFetch<MemberPerformanceScoreDto[]>(
      `/analytics/project/${encodeURIComponent(projectId)}/member-performance?period=${period}`,
    ),

  getMemberActivity: (projectId: string, memberId?: string) => {
    const q = memberId ? `?memberId=${encodeURIComponent(memberId)}` : ''
    return apiFetch<MemberActivityEntryDto[]>(
      `/analytics/project/${encodeURIComponent(projectId)}/member-activity${q}`,
    )
  },

  getMyPerformance: (period: PerformancePeriod) =>
    apiFetch<MemberPerformanceScoreDto>(
      `/analytics/me/performance?period=${period}`,
    ),

  listAllPerformance: (period: PerformancePeriod) =>
    apiFetch<MemberPerformanceScoreDto[]>(
      `/analytics/members/performance?period=${period}`,
    ),

  getSettings: () =>
    apiFetch<PerformanceSettingsDto>('/analytics/performance-settings'),

  updateSettings: (body: UpdatePerformanceSettingsInput) =>
    apiFetch<PerformanceSettingsDto>('/analytics/performance-settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  getTargets: (projectId: string) =>
    apiFetch<ProjectTargetsDto>(
      `/analytics/project/${encodeURIComponent(projectId)}/targets`,
    ),

  updateTargets: (projectId: string, body: UpdateProjectTargetsInput) =>
    apiFetch<ProjectTargetsDto>(
      `/analytics/project/${encodeURIComponent(projectId)}/targets`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),
}
