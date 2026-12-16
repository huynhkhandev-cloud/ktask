import type {
  AcceptInvitationInput,
  AddMemberInput,
  CreateWorkspaceInput,
  CurrentUserResponse,
  InvitationPreviewResponse,
  InviteMemberInput,
  PagedPlatformUsersResponse,
  PagedUsersResponse,
  PendingInvitationDto,
  PlatformUserDto,
  PlatformUserFilter,
  SaveViewPreferenceInput,
  UpdateMemberRoleInput,
  UpdatePlatformUserInput,
  UpdateProfileInput,
  UserProfileResponse,
  UserWorkspaceDto,
  ViewPreferenceEntryDto,
  WorkspaceMemberDto,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const workspaceKeys = {
  members: (workspaceId: string | null) => [workspaceId, 'members'] as const,
  invitations: (workspaceId: string | null) => [workspaceId, 'invitations'] as const,
  formerUsers: (workspaceId: string | null) => [workspaceId, 'users', 'former'] as const,
  userProfile: (workspaceId: string | null, userId: string) =>
    [workspaceId, 'users', userId] as const,
  invitationPreview: (token: string) => ['invitations', 'preview', token] as const,
  viewPreferences: (workspaceId: string | null) =>
    [workspaceId, 'view-preferences'] as const,
  platformUsers: (params: {
    search: string
    status: PlatformUserFilter
    page: number
  }) => ['platform', 'users', params.status, params.search, params.page] as const,
}

export const workspacesApi = {
  selectLastWorkspace: (workspaceId: string) =>
    apiFetch<void>('/identity/me/last-workspace', {
      method: 'PUT',
      body: JSON.stringify({ workspaceId }),
    }),

  createWorkspace: (body: CreateWorkspaceInput) =>
    apiFetch<UserWorkspaceDto>('/identity/workspaces', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateProfile: (body: UpdateProfileInput) =>
    apiFetch<CurrentUserResponse>('/identity/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  uploadAvatar: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return apiFetch<CurrentUserResponse>('/identity/me/avatar', {
      method: 'POST',
      body: form,
    })
  },

  listMembers: () => apiFetch<WorkspaceMemberDto[]>('/identity/members'),

  addMember: (body: AddMemberInput) =>
    apiFetch<WorkspaceMemberDto>('/identity/members', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateMemberRole: (memberId: string, body: UpdateMemberRoleInput) =>
    apiFetch<WorkspaceMemberDto>(`/identity/members/${encodeURIComponent(memberId)}/role`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  removeMember: (memberId: string) =>
    apiFetch<void>(`/identity/members/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    }),

  listInvitations: () => apiFetch<PendingInvitationDto[]>('/identity/invitations'),

  createInvitation: (body: InviteMemberInput) =>
    apiFetch<PendingInvitationDto>('/identity/invitations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  revokeInvitation: (id: string) =>
    apiFetch<void>(`/identity/invitations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  previewInvitation: (token: string) =>
    apiFetch<InvitationPreviewResponse>(
      `/identity/invitations/preview/${encodeURIComponent(token)}`,
      { skipUnauthorizedHandler: true },
    ),

  acceptInvitation: (body: AcceptInvitationInput) =>
    apiFetch<UserWorkspaceDto>('/identity/invitations/accept', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listFormerUsers: (search?: string) => {
    const params = new URLSearchParams({ excludeMembers: 'true', pageSize: '50' })
    if (search) params.set('search', search)
    return apiFetch<PagedUsersResponse>(`/identity/users?${params.toString()}`)
  },

  getUserProfile: (userId: string) =>
    apiFetch<UserProfileResponse>(`/identity/users/${encodeURIComponent(userId)}`),

  listViewPreferences: () =>
    apiFetch<ViewPreferenceEntryDto[]>('/identity/me/view-preferences'),

  saveViewPreference: (body: SaveViewPreferenceInput) =>
    apiFetch<ViewPreferenceEntryDto>('/identity/me/view-preferences', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteViewPreference: (projectId?: string) => {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''
    return apiFetch<void>(`/identity/me/view-preferences${query}`, {
      method: 'DELETE',
    })
  },

  listPlatformUsers: (options: {
    search?: string
    status?: PlatformUserFilter
    page?: number
    pageSize?: number
  }) => {
    const params = new URLSearchParams()
    if (options.search?.trim()) params.set('search', options.search.trim())
    if (options.status && options.status !== 'all') params.set('status', options.status)
    if (options.page && options.page > 1) params.set('page', String(options.page))
    if (options.pageSize) params.set('pageSize', String(options.pageSize))
    const query = params.toString()
    return apiFetch<PagedPlatformUsersResponse>(
      `/platform/users${query ? `?${query}` : ''}`,
    )
  },

  updatePlatformUser: (userId: string, body: UpdatePlatformUserInput) =>
    apiFetch<PlatformUserDto>(`/platform/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  revokePlatformUserSessions: (userId: string) =>
    apiFetch<void>(
      `/platform/users/${encodeURIComponent(userId)}/revoke-sessions`,
      { method: 'POST' },
    ),
}
