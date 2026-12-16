import type {
  CreateTestCaseInput,
  CreateTestResultInput,
  CreateTestRunInput,
  TestCaseDto,
  TestResultDto,
  TestRunDto,
  TestRunStatus,
  UpdateTestCaseInput,
  UpdateTestRunInput,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const testingKeys = {
  cases: (workspaceId: string | null, projectId: string, workItemId?: string) =>
    [workspaceId, 'testing', 'cases', projectId, workItemId ?? 'all'] as const,
  runs: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'testing', 'runs', projectId] as const,
  results: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'testing', 'results', projectId] as const,
}

export const testingApi = {
  listCases: (projectId: string, workItemId?: string) => {
    const q = workItemId ? `?workItemId=${encodeURIComponent(workItemId)}` : ''
    return apiFetch<TestCaseDto[]>(
      `/projects/${encodeURIComponent(projectId)}/test-cases${q}`,
    )
  },

  createCase: (projectId: string, body: CreateTestCaseInput) =>
    apiFetch<TestCaseDto>(
      `/projects/${encodeURIComponent(projectId)}/test-cases`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  updateCase: (projectId: string, id: string, body: UpdateTestCaseInput) =>
    apiFetch<TestCaseDto>(
      `/projects/${encodeURIComponent(projectId)}/test-cases/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteCase: (projectId: string, id: string) =>
    apiFetch<void>(
      `/projects/${encodeURIComponent(projectId)}/test-cases/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),

  listRuns: (projectId: string, status?: TestRunStatus) => {
    const q = status ? `?status=${encodeURIComponent(status)}` : ''
    return apiFetch<TestRunDto[]>(
      `/projects/${encodeURIComponent(projectId)}/test-runs${q}`,
    )
  },

  createRun: (projectId: string, body: CreateTestRunInput) =>
    apiFetch<TestRunDto>(
      `/projects/${encodeURIComponent(projectId)}/test-runs`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  updateRun: (projectId: string, id: string, body: UpdateTestRunInput) =>
    apiFetch<TestRunDto>(
      `/projects/${encodeURIComponent(projectId)}/test-runs/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteRun: (projectId: string, id: string) =>
    apiFetch<void>(
      `/projects/${encodeURIComponent(projectId)}/test-runs/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),

  listResults: (
    projectId: string,
    filters?: { testCaseId?: string; testRunId?: string },
  ) => {
    const params = new URLSearchParams()
    if (filters?.testCaseId) params.set('testCaseId', filters.testCaseId)
    if (filters?.testRunId) params.set('testRunId', filters.testRunId)
    const qs = params.toString() ? `?${params.toString()}` : ''
    return apiFetch<TestResultDto[]>(
      `/projects/${encodeURIComponent(projectId)}/test-results${qs}`,
    )
  },

  recordResult: (projectId: string, body: CreateTestResultInput) =>
    apiFetch<TestResultDto>(
      `/projects/${encodeURIComponent(projectId)}/test-results`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  deleteResult: (projectId: string, id: string) =>
    apiFetch<void>(
      `/projects/${encodeURIComponent(projectId)}/test-results/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
}
