import type {
  CreateWikiPageInput,
  MoveWikiPageInput,
  UpdateWikiPageInput,
  WikiPageDetailDto,
  WikiPageTreeNodeDto,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const wikiKeys = {
  tree: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'wiki', 'tree', projectId] as const,
  page: (workspaceId: string | null, projectId: string, pageId: string) =>
    [workspaceId, 'wiki', 'page', projectId, pageId] as const,
}

export const wikiApi = {
  getTree: (projectId: string) =>
    apiFetch<WikiPageTreeNodeDto[]>(
      `/projects/${encodeURIComponent(projectId)}/wiki`,
    ),

  getPage: (projectId: string, pageId: string) =>
    apiFetch<WikiPageDetailDto>(
      `/projects/${encodeURIComponent(projectId)}/wiki/${encodeURIComponent(pageId)}`,
    ),

  createPage: (projectId: string, body: CreateWikiPageInput) =>
    apiFetch<WikiPageDetailDto>(
      `/projects/${encodeURIComponent(projectId)}/wiki`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  updatePage: (projectId: string, pageId: string, body: UpdateWikiPageInput) =>
    apiFetch<WikiPageDetailDto>(
      `/projects/${encodeURIComponent(projectId)}/wiki/${encodeURIComponent(pageId)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  movePage: (projectId: string, pageId: string, body: MoveWikiPageInput) =>
    apiFetch<WikiPageDetailDto>(
      `/projects/${encodeURIComponent(projectId)}/wiki/${encodeURIComponent(pageId)}/move`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  deletePage: (projectId: string, pageId: string) =>
    apiFetch<void>(
      `/projects/${encodeURIComponent(projectId)}/wiki/${encodeURIComponent(pageId)}`,
      { method: 'DELETE' },
    ),
}
