import type {
  AddProjectMemberInput,
  AssignProjectGroupInput,
  CreateLabelInput,
  CreateProjectGroupInput,
  CreateProjectInput,
  CreateWorkflowStatusInput,
  LabelDto,
  PagedProjectsResponse,
  ProjectDto,
  ProjectGroupDto,
  ProjectMemberDto,
  ReorderWorkflowStatusesInput,
  UpdateLabelInput,
  UpdateProjectGroupInput,
  UpdateProjectInput,
  UpdateProjectMemberRoleInput,
  UpdateWipLimitInput,
  UpdateWorkflowStatusInput,
  WorkflowDto,
  WorkflowStatusDto,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const projectKeys = {
  all: (workspaceId: string | null) => [workspaceId, 'projects'] as const,
  list: (workspaceId: string | null, status?: string) =>
    [workspaceId, 'projects', 'list', status ?? 'all'] as const,
  detail: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'projects', projectId] as const,
  members: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'projects', projectId, 'members'] as const,
  workflows: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'projects', projectId, 'workflows'] as const,
  labels: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'projects', projectId, 'labels'] as const,
  groups: (workspaceId: string | null) => [workspaceId, 'project-groups'] as const,
}

export const projectsApi = {
  list: (params?: { status?: string; page?: number; pageSize?: number }) => {
    const query = new URLSearchParams()
    if (params?.status) query.set('status', params.status)
    query.set('page', String(params?.page ?? 1))
    query.set('pageSize', String(params?.pageSize ?? 100))
    return apiFetch<PagedProjectsResponse>(`/projects?${query.toString()}`)
  },

  get: (projectId: string) =>
    apiFetch<ProjectDto>(`/projects/${encodeURIComponent(projectId)}`),

  create: (body: CreateProjectInput) =>
    apiFetch<ProjectDto>('/projects', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  update: (projectId: string, body: UpdateProjectInput) =>
    apiFetch<ProjectDto>(`/projects/${encodeURIComponent(projectId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  delete: (projectId: string) =>
    apiFetch<void>(`/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    }),

  uploadIcon: (projectId: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return apiFetch<ProjectDto>(`/projects/${encodeURIComponent(projectId)}/icon`, {
      method: 'POST',
      body: form,
    })
  },

  assignGroup: (projectId: string, body: AssignProjectGroupInput) =>
    apiFetch<ProjectDto>(`/projects/${encodeURIComponent(projectId)}/group`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  listMembers: (projectId: string) =>
    apiFetch<ProjectMemberDto[]>(`/projects/${encodeURIComponent(projectId)}/members`),

  addMember: (projectId: string, body: AddProjectMemberInput) =>
    apiFetch<ProjectMemberDto>(`/projects/${encodeURIComponent(projectId)}/members`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateMemberRole: (
    projectId: string,
    memberId: string,
    body: UpdateProjectMemberRoleInput,
  ) =>
    apiFetch<ProjectMemberDto>(
      `/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(memberId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    ),

  removeMember: (projectId: string, memberId: string) =>
    apiFetch<void>(
      `/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(memberId)}`,
      { method: 'DELETE' },
    ),

  listWorkflows: (projectId: string) =>
    apiFetch<WorkflowDto[]>(`/projects/${encodeURIComponent(projectId)}/workflows`),

  addWorkflowStatus: (
    projectId: string,
    workflowId: string,
    body: CreateWorkflowStatusInput,
  ) =>
    apiFetch<WorkflowStatusDto>(
      `/projects/${encodeURIComponent(projectId)}/workflows/${encodeURIComponent(workflowId)}/statuses`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  updateWorkflowStatus: (
    projectId: string,
    workflowId: string,
    statusId: string,
    body: UpdateWorkflowStatusInput,
  ) =>
    apiFetch<WorkflowStatusDto>(
      `/projects/${encodeURIComponent(projectId)}/workflows/${encodeURIComponent(workflowId)}/statuses/${encodeURIComponent(statusId)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteWorkflowStatus: (projectId: string, workflowId: string, statusId: string) =>
    apiFetch<void>(
      `/projects/${encodeURIComponent(projectId)}/workflows/${encodeURIComponent(workflowId)}/statuses/${encodeURIComponent(statusId)}`,
      { method: 'DELETE' },
    ),

  reorderWorkflowStatuses: (
    projectId: string,
    workflowId: string,
    body: ReorderWorkflowStatusesInput,
  ) =>
    apiFetch<WorkflowDto>(
      `/projects/${encodeURIComponent(projectId)}/workflows/${encodeURIComponent(workflowId)}/statuses/reorder`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  updateWipLimit: (
    projectId: string,
    workflowId: string,
    statusId: string,
    body: UpdateWipLimitInput,
  ) =>
    apiFetch<WorkflowStatusDto>(
      `/projects/${encodeURIComponent(projectId)}/workflows/${encodeURIComponent(workflowId)}/statuses/${encodeURIComponent(statusId)}/wip-limit`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  listLabels: (projectId: string) =>
    apiFetch<LabelDto[]>(`/projects/${encodeURIComponent(projectId)}/labels`),

  createLabel: (projectId: string, body: CreateLabelInput) =>
    apiFetch<LabelDto>(`/projects/${encodeURIComponent(projectId)}/labels`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateLabel: (projectId: string, labelId: string, body: UpdateLabelInput) =>
    apiFetch<LabelDto>(
      `/projects/${encodeURIComponent(projectId)}/labels/${encodeURIComponent(labelId)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteLabel: (projectId: string, labelId: string) =>
    apiFetch<void>(
      `/projects/${encodeURIComponent(projectId)}/labels/${encodeURIComponent(labelId)}`,
      { method: 'DELETE' },
    ),

  listGroups: () => apiFetch<ProjectGroupDto[]>('/project-groups'),

  createGroup: (body: CreateProjectGroupInput) =>
    apiFetch<ProjectGroupDto>('/project-groups', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateGroup: (groupId: string, body: UpdateProjectGroupInput) =>
    apiFetch<ProjectGroupDto>(`/project-groups/${encodeURIComponent(groupId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteGroup: (groupId: string) =>
    apiFetch<void>(`/project-groups/${encodeURIComponent(groupId)}`, {
      method: 'DELETE',
    }),
}
