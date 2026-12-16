import type {
  AddRetroItemInput,
  BatchAddSprintItemsInput,
  BatchAddSprintItemsResponse,
  BoardDto,
  CreateBoardInput,
  CreateRetroInput,
  CreateSprintInput,
  RetroDto,
  SetSprintCapacityInput,
  SprintDto,
  SprintMemberCapacityDto,
  SprintStatus,
  UpdateSprintInput,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const planningKeys = {
  boards: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'planning', 'boards', projectId] as const,
  sprints: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'planning', 'sprints', projectId] as const,
  sprintDetail: (workspaceId: string | null, sprintId: string) =>
    [workspaceId, 'planning', 'sprint', sprintId] as const,
  retros: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'planning', 'retros', projectId] as const,
  retroDetail: (workspaceId: string | null, retroId: string) =>
    [workspaceId, 'planning', 'retro', retroId] as const,
}

export const planningApi = {
  listBoards: (projectId: string) =>
    apiFetch<BoardDto[]>(`/boards/project/${encodeURIComponent(projectId)}`),

  createBoard: (body: CreateBoardInput) =>
    apiFetch<BoardDto>('/boards', { method: 'POST', body: JSON.stringify(body) }),

  listSprints: (projectId: string, status?: SprintStatus) => {
    const q = status ? `?status=${encodeURIComponent(status)}` : ''
    return apiFetch<SprintDto[]>(
      `/sprints/project/${encodeURIComponent(projectId)}${q}`,
    )
  },

  getSprint: (sprintId: string) =>
    apiFetch<SprintDto>(`/sprints/${encodeURIComponent(sprintId)}`),

  createSprint: (projectId: string, body: CreateSprintInput) =>
    apiFetch<SprintDto>(`/sprints?projectId=${encodeURIComponent(projectId)}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateSprint: (sprintId: string, body: UpdateSprintInput) =>
    apiFetch<SprintDto>(`/sprints/${encodeURIComponent(sprintId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  startSprint: (sprintId: string) =>
    apiFetch<SprintDto>(`/sprints/${encodeURIComponent(sprintId)}/start`, {
      method: 'POST',
    }),

  closeSprint: (sprintId: string) =>
    apiFetch<SprintDto>(`/sprints/${encodeURIComponent(sprintId)}/close`, {
      method: 'POST',
    }),

  addSprintItem: (sprintId: string, workItemId: string) =>
    apiFetch<void>(`/sprints/${encodeURIComponent(sprintId)}/items`, {
      method: 'POST',
      body: JSON.stringify({ workItemId }),
    }),

  batchAddSprintItems: (sprintId: string, body: BatchAddSprintItemsInput) =>
    apiFetch<BatchAddSprintItemsResponse>(
      `/sprints/${encodeURIComponent(sprintId)}/items/batch`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  removeSprintItem: (sprintId: string, workItemId: string) =>
    apiFetch<void>(
      `/sprints/${encodeURIComponent(sprintId)}/items/${encodeURIComponent(workItemId)}`,
      { method: 'DELETE' },
    ),

  setSprintCapacity: (sprintId: string, body: SetSprintCapacityInput) =>
    apiFetch<SprintMemberCapacityDto[]>(
      `/sprints/${encodeURIComponent(sprintId)}/capacity`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  listRetros: (projectId: string) =>
    apiFetch<RetroDto[]>(`/retros/project/${encodeURIComponent(projectId)}`),

  createRetro: (projectId: string, body: CreateRetroInput) =>
    apiFetch<RetroDto>(`/retros?projectId=${encodeURIComponent(projectId)}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  closeRetro: (retroId: string) =>
    apiFetch<RetroDto>(`/retros/${encodeURIComponent(retroId)}/close`, {
      method: 'POST',
    }),

  addRetroItem: (retroId: string, body: AddRetroItemInput) =>
    apiFetch<RetroDto>(`/retros/${encodeURIComponent(retroId)}/items`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteRetroItem: (retroId: string, itemId: string) =>
    apiFetch<RetroDto>(
      `/retros/${encodeURIComponent(retroId)}/items/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
    ),

  voteRetroItem: (retroId: string, itemId: string) =>
    apiFetch<RetroDto>(
      `/retros/${encodeURIComponent(retroId)}/items/${encodeURIComponent(itemId)}/vote`,
      { method: 'POST' },
    ),
}
