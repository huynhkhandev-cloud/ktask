import type {
  ActivityLog,
  Attachment,
  Comment,
} from '../../domain/collaboration.entity';

export const COMMENT_REPOSITORY = Symbol('CommentRepository');
export const ACTIVITY_LOG_REPOSITORY = Symbol('ActivityLogRepository');
export const ATTACHMENT_REPOSITORY = Symbol('AttachmentRepository');

export interface CommentRepository {
  listByWorkItem(
    workItemId: string,
    skip: number,
    take: number,
  ): Promise<{ items: Comment[]; total: number }>;
  findById(id: string): Promise<Comment | null>;
  create(input: {
    id: string;
    workItemId: string;
    projectId: string;
    authorId: string;
    body: string;
    mentionedUserIds: readonly string[];
  }): Promise<Comment>;
  update(
    id: string,
    body: string,
    mentionedUserIds: readonly string[],
  ): Promise<Comment | null>;
  softDelete(id: string): Promise<boolean>;
}

export interface ActivityLogRepository {
  listByWorkItem(workItemId: string, limit?: number): Promise<ActivityLog[]>;
  createMany(
    entries: ReadonlyArray<{
      id: string;
      workItemId: string;
      projectId: string;
      actorId: string;
      action: string;
      field: string | null;
      oldValue: string | null;
      newValue: string | null;
      createdAt: Date;
    }>,
  ): Promise<void>;
}

export interface AttachmentRepository {
  listByWorkItem(workItemId: string): Promise<Attachment[]>;
  findById(id: string): Promise<Attachment | null>;
  findByIdUnscoped(id: string): Promise<Attachment | null>;
  sumSizeBytes(): Promise<number>;
  create(input: {
    id: string;
    workItemId: string;
    projectId: string;
    fileName: string;
    storageKey: string;
    contentType: string;
    sizeBytes: number;
    uploadedBy: string;
  }): Promise<Attachment>;
  softDelete(id: string): Promise<boolean>;
}
