import { z } from 'zod';
import { displayNameSchema, emailSchema, type OAuthProvider } from './auth.js';
import {
  SYSTEM_ROLES,
  WORKSPACE_ROLES,
  type SystemRole,
  type WorkspaceRole,
} from './permissions.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const idSchema = z.string().trim().min(1, 'ID is required.');

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Workspace name must be 2 to 200 characters.')
    .max(200, 'Workspace name must be 2 to 200 characters.'),
});
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const selectWorkspaceSchema = z.object({
  workspaceId: idSchema,
});
export type SelectWorkspaceInput = z.infer<typeof selectWorkspaceSchema>;

export const updateProfileSchema = z.object({
  displayName: displayNameSchema,
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const workspaceRoleSchema = z.enum(WORKSPACE_ROLES);
export const systemRoleSchema = z.enum(SYSTEM_ROLES);

export const addMemberSchema = z.object({
  userId: idSchema,
  role: workspaceRoleSchema.refine(
    (role) => role !== 'WorkspaceOwner',
    'Cannot assign the WorkspaceOwner role directly.',
  ),
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;

export const updateMemberRoleSchema = z.object({
  role: workspaceRoleSchema.refine(
    (role) => role !== 'WorkspaceOwner',
    'Cannot assign the WorkspaceOwner role here.',
  ),
});
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

export const inviteMemberSchema = z.object({
  email: emailSchema,
  displayName: z
    .string()
    .trim()
    .max(200, 'Display name must be at most 200 characters.')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  role: workspaceRoleSchema
    .default('WorkspaceStakeholder')
    .refine(
      (role) => role !== 'WorkspaceOwner',
      'Cannot invite someone as WorkspaceOwner.',
    ),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(1, 'Invitation token is required.'),
});
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  excludeMembers: z.stringbool().default(false),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const VIEW_PREF_KNOWN_TYPES = [
  'Epic',
  'Story',
  'Task',
  'Bug',
  'Subtask',
] as const;
export const VIEW_PREF_KNOWN_PRIORITIES = [
  'Critical',
  'High',
  'Medium',
  'Low',
] as const;
export const VIEW_PREF_KNOWN_TABS = ['all', 'today', 'overdue', 'no-date'] as const;

export const UNASSIGNED_TOKEN = '__unassigned__';
export const ACTIVE_SPRINT_TOKEN = '__active__';
export const BACKLOG_SPRINT_TOKEN = '__backlog__';

const MAX_PREF_LIST_LENGTH = 50;

const matchesIgnoreCase = (list: readonly string[], value: string): boolean =>
  list.some((item) => item.toLowerCase() === value.trim().toLowerCase());

const isValidAssigneeToken = (value: string): boolean => {
  const trimmed = value.trim();
  return trimmed === UNASSIGNED_TOKEN || UUID_REGEX.test(trimmed);
};

const isValidSprintToken = (value: string): boolean => {
  const trimmed = value.trim();
  return (
    trimmed === ACTIVE_SPRINT_TOKEN ||
    trimmed === BACKLOG_SPRINT_TOKEN ||
    UUID_REGEX.test(trimmed)
  );
};

export const viewPreferencesDtoSchema = z.object({
  hideDoneItems: z.boolean().default(false),
  assignedToMe: z.boolean().default(false),
  types: z
    .array(z.string())
    .max(MAX_PREF_LIST_LENGTH, `At most ${MAX_PREF_LIST_LENGTH} types may be saved.`)
    .refine(
      (values) => values.every((v) => matchesIgnoreCase(VIEW_PREF_KNOWN_TYPES, v)),
      'Unknown work item type.',
    )
    .default([]),
  priorities: z
    .array(z.string())
    .max(
      MAX_PREF_LIST_LENGTH,
      `At most ${MAX_PREF_LIST_LENGTH} priorities may be saved.`,
    )
    .refine(
      (values) =>
        values.every((v) => matchesIgnoreCase(VIEW_PREF_KNOWN_PRIORITIES, v)),
      'Unknown priority.',
    )
    .default([]),
  assigneeIds: z
    .array(z.string())
    .max(
      MAX_PREF_LIST_LENGTH,
      `At most ${MAX_PREF_LIST_LENGTH} assignees may be saved.`,
    )
    .refine(
      (values) => values.every(isValidAssigneeToken),
      'Assignee must be a user id or the unassigned token.',
    )
    .default([]),
  sprint: z
    .string()
    .nullable()
    .optional()
    .refine(
      (value) => !value || !value.trim() || isValidSprintToken(value),
      'Sprint must be a sprint id or a known board token.',
    )
    .transform((value) => (value && value.trim().length > 0 ? value.trim() : null)),
  hiddenStatusIds: z
    .array(z.string().regex(UUID_REGEX, 'Hidden status id must be a UUID.'))
    .max(
      MAX_PREF_LIST_LENGTH,
      `At most ${MAX_PREF_LIST_LENGTH} hidden statuses may be saved.`,
    )
    .default([]),
  defaultTab: z
    .string()
    .nullable()
    .optional()
    .refine(
      (value) =>
        !value ||
        !value.trim() ||
        matchesIgnoreCase(VIEW_PREF_KNOWN_TABS, value),
      'Unknown My Tasks tab.',
    )
    .transform((value) => (value && value.trim().length > 0 ? value.trim() : null)),
});
export type ViewPreferencesDto = z.infer<typeof viewPreferencesDtoSchema>;

export const saveViewPreferenceSchema = z.object({
  projectId: z.string().regex(UUID_REGEX, 'Invalid project id.').nullable().optional(),
  preferences: viewPreferencesDtoSchema,
});
export type SaveViewPreferenceInput = z.infer<typeof saveViewPreferenceSchema>;

export const deleteViewPreferenceQuerySchema = z.object({
  projectId: z.string().regex(UUID_REGEX, 'Invalid project id.').optional(),
});

export interface UserWorkspaceDto {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

export const WORKSPACE_CREATE_BLOCKED_REASONS = [
  'emailNotVerified',
  'limitReached',
] as const;
export type WorkspaceCreateBlockedReason =
  (typeof WORKSPACE_CREATE_BLOCKED_REASONS)[number];

export interface CurrentUserResponse {
  id: string;
  username: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
  systemRole: SystemRole;
  workspaceRole: WorkspaceRole | null;
  lastLoginAt: string | null;
  isActive: boolean;
  workspaces: UserWorkspaceDto[];
  currentWorkspaceId: string | null;
  lastWorkspaceId: string | null;
  canCreateWorkspace: boolean;
  workspaceCreateBlockedReason?: WorkspaceCreateBlockedReason | null;
  maxOwnedWorkspaces?: number;
  isPlatformAdmin: boolean;
}

export interface UserSummaryDto {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
}

export interface UserProfileResponse extends UserSummaryDto {
  workspaceRole: WorkspaceRole;
  joinedAt: string;
  isActive: boolean;
}

export interface PagedUsersResponse {
  items: UserSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface WorkspaceMemberDto {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  role: WorkspaceRole;
  joinedAt: string;
}

export interface PendingInvitationDto {
  id: string;
  email: string;
  displayName: string | null;
  role: WorkspaceRole;
  invitedAt: string;
  expiresAt: string;
  invitedByDisplayName: string;
  /** Only set when the invitation mail was not delivered, so the admin can share it. */
  undeliveredInviteUrl?: string;
}

export interface InvitationPreviewResponse {
  workspaceName: string;
  email: string;
  role: WorkspaceRole;
  expiresAt: string;
  expired: boolean;
  accepted: boolean;
}

export interface ViewPreferenceEntryDto {
  projectId: string | null;
  preferences: ViewPreferencesDto;
  updatedAt: string;
}

export const PLATFORM_USER_FILTERS = [
  'all',
  'active',
  'inactive',
  'unverified',
  'locked',
  'admins',
] as const;
export type PlatformUserFilter = (typeof PLATFORM_USER_FILTERS)[number];

export const listPlatformUsersQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(PLATFORM_USER_FILTERS).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListPlatformUsersQuery = z.infer<
  typeof listPlatformUsersQuerySchema
>;

export const updatePlatformUserSchema = z.object({
  isActive: z.boolean().optional(),
  systemRole: z.enum(SYSTEM_ROLES).optional(),
  verifyEmail: z.boolean().optional(),
  unlock: z.boolean().optional(),
});
export type UpdatePlatformUserInput = z.infer<typeof updatePlatformUserSchema>;

export interface PlatformUserWorkspaceDto {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

export interface PlatformUserDto {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  systemRole: SystemRole;
  isPlatformAdmin: boolean;
  isAllowlistAdmin: boolean;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  isActive: boolean;
  isLocked: boolean;
  lockedUntil: string | null;
  failedLoginAttempts: number;
  hasPassword: boolean;
  providers: OAuthProvider[];
  workspaceCount: number;
  ownedWorkspaceCount: number;
  workspaces: PlatformUserWorkspaceDto[];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PlatformUsersStatsDto {
  total: number;
  active: number;
  inactive: number;
  unverified: number;
  locked: number;
  admins: number;
}

export interface PagedPlatformUsersResponse {
  items: PlatformUserDto[];
  total: number;
  page: number;
  pageSize: number;
  stats: PlatformUsersStatsDto;
}
