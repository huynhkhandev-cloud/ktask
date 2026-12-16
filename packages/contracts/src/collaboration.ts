import { z } from 'zod';

export const AUDIT_ACTIONS = [
  'Created',
  'Updated',
  'StatusChanged',
  'AssigneeChanged',
  'Archived',
  'Restored',
  'Deleted',
  'MemberAdded',
  'MemberRemoved',
  'MemberRoleChanged',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_ENTITIES = ['WorkItem', 'Project'] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty.')
    .max(20_000, 'Comment must be at most 20,000 characters.'),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const updateCommentSchema = createCommentSchema;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;

export const listCommentsQuerySchema = z.object({
  skip: z.coerce.number().int().min(0).default(0),
  take: z.coerce.number().int().min(1).max(100).default(50),
});
export type ListCommentsQuery = z.infer<typeof listCommentsQuerySchema>;

export const listAuditQuerySchema = z.object({
  skip: z.coerce.number().int().min(0).default(0),
  take: z.coerce.number().int().min(1).max(100).default(50),
});
export type ListAuditQuery = z.infer<typeof listAuditQuerySchema>;

export interface CommentDto {
  id: string;
  workItemId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  body: string;
  mentionedUserIds: string[];
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PagedCommentsResponse {
  items: CommentDto[];
  total: number;
  skip: number;
  take: number;
}

export interface ActivityLogDto {
  id: string;
  workItemId: string;
  actorId: string;
  actorName: string;
  actorAvatarUrl: string | null;
  action: string;
  field: string | null;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
}

export interface AttachmentDto {
  id: string;
  workItemId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  isInlinePreviewable: boolean;
  downloadUrl: string;
  uploadedBy: string;
  uploadedByName: string;
  createdAt: string;
}

export interface AuditEntryDto {
  id: string;
  entityType: AuditEntity;
  entityId: string;
  projectId: string;
  action: AuditAction;
  actorId: string;
  actorName: string;
  summary: string;
  changes: Array<{
    field: string;
    oldValue: string | null;
    newValue: string | null;
  }>;
  createdAt: string;
}

export interface PagedAuditResponse {
  items: AuditEntryDto[];
  total: number;
  retentionDays: number | null;
}
