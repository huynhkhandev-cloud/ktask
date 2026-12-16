import type {
  ActivityLogDto,
  AttachmentDto,
  CommentDto,
  CreateCommentInput,
  PagedAuditResponse,
  PagedCommentsResponse,
  UpdateCommentInput,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const collaborationKeys = {
  comments: (workspaceId: string | null, workItemId: string) =>
    [workspaceId, 'collaboration', 'comments', workItemId] as const,
  activity: (workspaceId: string | null, workItemId: string) =>
    [workspaceId, 'collaboration', 'activity', workItemId] as const,
  attachments: (workspaceId: string | null, workItemId: string) =>
    [workspaceId, 'collaboration', 'attachments', workItemId] as const,
  workItemAudit: (workspaceId: string | null, workItemId: string) =>
    [workspaceId, 'collaboration', 'audit', 'work-item', workItemId] as const,
  projectAudit: (workspaceId: string | null, projectId: string) =>
    [workspaceId, 'collaboration', 'audit', 'project', projectId] as const,
}

export const collaborationApi = {
  listComments: (workItemId: string, skip = 0, take = 50) =>
    apiFetch<PagedCommentsResponse>(
      `/work-items/${encodeURIComponent(workItemId)}/comments?skip=${skip}&take=${take}`,
    ),

  createComment: (workItemId: string, body: CreateCommentInput) =>
    apiFetch<CommentDto>(
      `/work-items/${encodeURIComponent(workItemId)}/comments`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  updateComment: (
    workItemId: string,
    commentId: string,
    body: UpdateCommentInput,
  ) =>
    apiFetch<CommentDto>(
      `/work-items/${encodeURIComponent(workItemId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteComment: (workItemId: string, commentId: string) =>
    apiFetch<void>(
      `/work-items/${encodeURIComponent(workItemId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' },
    ),

  listActivity: (workItemId: string) =>
    apiFetch<ActivityLogDto[]>(
      `/work-items/${encodeURIComponent(workItemId)}/activity`,
    ),

  listAttachments: (workItemId: string) =>
    apiFetch<AttachmentDto[]>(
      `/work-items/${encodeURIComponent(workItemId)}/attachments`,
    ),

  uploadAttachment: (workItemId: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return apiFetch<AttachmentDto>(
      `/work-items/${encodeURIComponent(workItemId)}/attachments`,
      { method: 'POST', body: form },
    )
  },

  deleteAttachment: (workItemId: string, attachmentId: string) =>
    apiFetch<void>(
      `/work-items/${encodeURIComponent(workItemId)}/attachments/${encodeURIComponent(attachmentId)}`,
      { method: 'DELETE' },
    ),

  listWorkItemAudit: (workItemId: string, skip = 0, take = 50) =>
    apiFetch<PagedAuditResponse>(
      `/work-items/${encodeURIComponent(workItemId)}/audit?skip=${skip}&take=${take}`,
    ),

  listProjectAudit: (projectId: string, skip = 0, take = 50) =>
    apiFetch<PagedAuditResponse>(
      `/projects/${encodeURIComponent(projectId)}/audit?skip=${skip}&take=${take}`,
    ),
}
