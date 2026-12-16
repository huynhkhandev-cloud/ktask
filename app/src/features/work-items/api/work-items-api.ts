import type {
  AnyWorkItemType,
  AssignWorkItemInput,
  BatchCreateChildWorkItemsInput,
  CreateTimeLogInput,
  CreateWorkItemInput,
  CreateWorkItemLinkInput,
  MoveWorkItemInput,
  PagedWorkItemsResponse,
  ReparentWorkItemInput,
  SaveWorkItemTemplateInput,
  SetWorkItemLabelsInput,
  TimeLogDto,
  UpdateTimeLogInput,
  UpdateWorkItemInput,
  WorkItemDetailDto,
  WorkItemLinkDto,
  WorkItemSummaryDto,
  WorkItemTemplateDto,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const workItemKeys = {
  all: (workspaceId: string | null) => [workspaceId, 'work-items'] as const,
  projectList: (
    workspaceId: string | null,
    projectId: string,
    opts?: { archived?: boolean; type?: string; sprintId?: string },
  ) =>
    [
      workspaceId,
      'work-items',
      'project',
      projectId,
      opts?.archived ? 'archived' : 'active',
      opts?.type ?? 'all',
      opts?.sprintId ?? 'any',
    ] as const,
  myTasks: (workspaceId: string | null) => [workspaceId, 'work-items', 'my-tasks'] as const,
  detail: (workspaceId: string | null, workItemId: string) =>
    [workspaceId, 'work-items', 'detail', workItemId] as const,
  children: (workspaceId: string | null, parentId: string) =>
    [workspaceId, 'work-items', 'children', parentId] as const,
  links: (workspaceId: string | null, workItemId: string) =>
    [workspaceId, 'work-items', 'links', workItemId] as const,
  projectLinks: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'work-items', 'project-links', projectId] as const,
  timeLogs: (workspaceId: string | null, workItemId: string) =>
    [workspaceId, 'work-items', 'time-logs', workItemId] as const,
  templates: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'work-items', 'templates', projectId] as const,
}

/** The largest page the API accepts (`listWorkItemsQuerySchema`). */
const MAX_PAGE_SIZE = 200

/**
 * Boards, backlogs and child lists show a project's work items as a whole, so
 * a request without an explicit `page` reads every page, not just the first.
 */
async function fetchAllPages(
  fetchPage: (page: number) => Promise<PagedWorkItemsResponse>,
): Promise<PagedWorkItemsResponse> {
  const first = await fetchPage(1)
  const pageCount = Math.ceil(first.total / first.pageSize)
  if (pageCount <= 1) return first
  const rest = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) => fetchPage(index + 2)),
  )
  return { ...first, items: [first, ...rest].flatMap((result) => result.items) }
}

export const workItemsApi = {
  listByProject: (
    projectId: string,
    params?: {
      sprintId?: string
      assigneeId?: string
      type?: AnyWorkItemType
      parentId?: string
      archived?: boolean
      page?: number
      pageSize?: number
    },
  ) => {
    const fetchPage = (page: number) => {
      const query = new URLSearchParams()
      if (params?.sprintId) query.set('sprintId', params.sprintId)
      if (params?.assigneeId) query.set('assigneeId', params.assigneeId)
      if (params?.type) query.set('type', params.type)
      if (params?.parentId) query.set('parentId', params.parentId)
      if (params?.archived !== undefined) query.set('archived', String(params.archived))
      query.set('page', String(page))
      query.set('pageSize', String(params?.pageSize ?? MAX_PAGE_SIZE))
      return apiFetch<PagedWorkItemsResponse>(
        `/work-items/project/${encodeURIComponent(projectId)}?${query.toString()}`,
      )
    }
    return params?.page !== undefined ? fetchPage(params.page) : fetchAllPages(fetchPage)
  },

  listMyTasks: () => apiFetch<WorkItemSummaryDto[]>('/work-items/my-tasks'),

  search: (q: string, limit = 20) => {
    const query = new URLSearchParams({ q, limit: String(limit) })
    return apiFetch<WorkItemSummaryDto[]>(`/work-items/search?${query.toString()}`)
  },

  get: (workItemId: string) =>
    apiFetch<WorkItemDetailDto>(`/work-items/${encodeURIComponent(workItemId)}`),

  create: (body: CreateWorkItemInput) =>
    apiFetch<WorkItemDetailDto>('/work-items', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  batchCreateChildren: (parentId: string, body: BatchCreateChildWorkItemsInput) =>
    apiFetch<WorkItemDetailDto[]>(
      `/work-items/${encodeURIComponent(parentId)}/children/batch`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),

  update: (workItemId: string, body: UpdateWorkItemInput) =>
    apiFetch<WorkItemDetailDto>(`/work-items/${encodeURIComponent(workItemId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  move: (workItemId: string, body: MoveWorkItemInput) =>
    apiFetch<WorkItemDetailDto>(`/work-items/${encodeURIComponent(workItemId)}/move`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  reparent: (workItemId: string, body: ReparentWorkItemInput) =>
    apiFetch<WorkItemDetailDto>(
      `/work-items/${encodeURIComponent(workItemId)}/parent`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    ),

  assign: (workItemId: string, body: AssignWorkItemInput) =>
    apiFetch<WorkItemDetailDto>(
      `/work-items/${encodeURIComponent(workItemId)}/assign`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    ),

  delete: (workItemId: string) =>
    apiFetch<void>(`/work-items/${encodeURIComponent(workItemId)}`, {
      method: 'DELETE',
    }),

  archive: (workItemId: string) =>
    apiFetch<WorkItemDetailDto>(
      `/work-items/${encodeURIComponent(workItemId)}/archive`,
      { method: 'POST' },
    ),

  unarchive: (workItemId: string) =>
    apiFetch<WorkItemDetailDto>(
      `/work-items/${encodeURIComponent(workItemId)}/unarchive`,
      { method: 'POST' },
    ),

  setLabels: (workItemId: string, body: SetWorkItemLabelsInput) =>
    apiFetch<WorkItemDetailDto>(
      `/work-items/${encodeURIComponent(workItemId)}/labels`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    ),

  listLinks: (workItemId: string) =>
    apiFetch<WorkItemLinkDto[]>(`/work-items/${encodeURIComponent(workItemId)}/links`),

  listProjectLinks: (projectId: string) =>
    apiFetch<WorkItemLinkDto[]>(
      `/work-items/project/${encodeURIComponent(projectId)}/links`,
    ),

  addLink: (workItemId: string, body: CreateWorkItemLinkInput) =>
    apiFetch<WorkItemLinkDto>(`/work-items/${encodeURIComponent(workItemId)}/links`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteLink: (workItemId: string, linkId: string) =>
    apiFetch<void>(
      `/work-items/${encodeURIComponent(workItemId)}/links/${encodeURIComponent(linkId)}`,
      { method: 'DELETE' },
    ),

  listTimeLogs: (workItemId: string) =>
    apiFetch<TimeLogDto[]>(`/work-items/${encodeURIComponent(workItemId)}/time-logs`),

  createTimeLog: (workItemId: string, body: CreateTimeLogInput) =>
    apiFetch<TimeLogDto>(`/work-items/${encodeURIComponent(workItemId)}/log-time`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateTimeLog: (workItemId: string, logId: string, body: UpdateTimeLogInput) =>
    apiFetch<TimeLogDto>(
      `/work-items/${encodeURIComponent(workItemId)}/time-logs/${encodeURIComponent(logId)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteTimeLog: (workItemId: string, logId: string) =>
    apiFetch<void>(
      `/work-items/${encodeURIComponent(workItemId)}/time-logs/${encodeURIComponent(logId)}`,
      { method: 'DELETE' },
    ),

  listTemplates: (projectId: string) =>
    apiFetch<WorkItemTemplateDto[]>(
      `/work-items/templates?projectId=${encodeURIComponent(projectId)}`,
    ),

  saveTemplate: (body: SaveWorkItemTemplateInput) =>
    apiFetch<WorkItemTemplateDto>('/work-items/templates', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteTemplate: (projectId: string, type: AnyWorkItemType) =>
    apiFetch<void>(
      `/work-items/templates?projectId=${encodeURIComponent(projectId)}&type=${encodeURIComponent(type)}`,
      { method: 'DELETE' },
    ),
}
