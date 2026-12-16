import { extname } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { uuidv7 } from 'uuidv7';
import type {
  ActivityLogDto,
  AttachmentDto,
  CommentDto,
  CreateCommentInput,
  PagedCommentsResponse,
  UpdateCommentInput,
} from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import {
  getWorkspaceId,
  runInWorkspace,
} from '../../../../core/context/request-context';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import {
  FILE_STORAGE,
  type FileStorage,
  type StoredFileStream,
} from '../../../../core/ports/file-storage';
import { IdentityFacade } from '../../../identity';
import { ProjectsFacade } from '../../../projects';
import {
  WORK_ITEM_EVENTS,
  type WorkItemEventPayload,
  WorkItemsFacade,
} from '../../../work-items';
import { WorkspacesFacade } from '../../../workspaces';
import {
  COLLABORATION_EVENTS,
  type ActivityRecordedEvent,
  type CommentChangedEvent,
  type MentionsAddedEvent,
} from '../../domain/collaboration.events';
import type { Attachment, Comment } from '../../domain/collaboration.entity';
import {
  diffAddedMentions,
  isInlinePreviewableMime,
  parseMentionUserIds,
  sanitizeAttachmentFilename,
  validateAttachmentSize,
} from '../../domain/collaboration.policy';
import {
  ACTIVITY_LOG_REPOSITORY,
  type ActivityLogRepository,
  ATTACHMENT_REPOSITORY,
  type AttachmentRepository,
  COMMENT_REPOSITORY,
  type CommentRepository,
} from '../ports/collaboration.repositories';

export interface UploadedAttachmentFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

@Injectable()
export class CollaborationUseCase {
  private readonly maxAttachmentMb: number;

  constructor(
    @Inject(COMMENT_REPOSITORY) private readonly comments: CommentRepository,
    @Inject(ACTIVITY_LOG_REPOSITORY)
    private readonly activities: ActivityLogRepository,
    @Inject(ATTACHMENT_REPOSITORY)
    private readonly attachments: AttachmentRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly workspaces: WorkspacesFacade,
    private readonly identity: IdentityFacade,
    private readonly events: EventEmitter2,
    config: ConfigService<Env, true>,
  ) {
    this.maxAttachmentMb = config.get('ATTACHMENT_MAX_MB', { infer: true });
  }

  // ---- Comments ----

  async listComments(
    actorId: string,
    workItemId: string,
    skip = 0,
    take = 50,
  ): Promise<PagedCommentsResponse> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, actorId, 'ProjectRead');

    const { items, total } = await this.comments.listByWorkItem(
      workItemId,
      skip,
      take,
    );
    const dtos = await this.toCommentDtos(items);
    return { items: dtos, total, skip, take };
  }

  async createComment(
    actorId: string,
    workItemId: string,
    input: CreateCommentInput,
  ): Promise<CommentDto> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      actorId,
      'CommentWrite',
    );
    const workspaceId = getWorkspaceId();
    if (!workspaceId) throw new ForbiddenError('Workspace required.');

    const validMentions = await this.filterWorkspaceMembers(
      workspaceId,
      parseMentionUserIds(input.body),
    );
    const created = await this.comments.create({
      id: uuidv7(),
      workItemId: item.id,
      projectId: item.projectId,
      authorId: actorId,
      body: input.body,
      mentionedUserIds: validMentions,
    });

    this.events.emit(COLLABORATION_EVENTS.commentChanged, {
      workspaceId,
      projectId: item.projectId,
      workItemId: item.id,
      commentId: created.id,
      action: 'created',
      actorId,
    } satisfies CommentChangedEvent);

    const newlyMentioned = diffAddedMentions([], validMentions, actorId);
    if (newlyMentioned.length > 0) {
      this.events.emit(COLLABORATION_EVENTS.mentionsAdded, {
        workspaceId,
        projectId: item.projectId,
        workItemId: item.id,
        workItemKey: item.key,
        workItemTitle: item.title,
        commentId: created.id,
        actorId,
        mentionedUserIds: newlyMentioned,
        excerpt: input.body.slice(0, 240),
      } satisfies MentionsAddedEvent);
    }

    const [dto] = await this.toCommentDtos([created]);
    return dto;
  }

  async updateComment(
    actorId: string,
    workItemId: string,
    commentId: string,
    input: UpdateCommentInput,
  ): Promise<CommentDto> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      actorId,
      'CommentWrite',
    );
    const existing = await this.comments.findById(commentId);
    if (!existing || existing.workItemId !== item.id) {
      throw new NotFoundError('Comment not found.');
    }
    if (existing.authorId !== actorId) {
      throw new ForbiddenError('You can only edit your own comments.');
    }
    const workspaceId = getWorkspaceId()!;

    const validMentions = await this.filterWorkspaceMembers(
      workspaceId,
      parseMentionUserIds(input.body),
    );
    const updated = await this.comments.update(
      existing.id,
      input.body,
      validMentions,
    );
    if (!updated) throw new NotFoundError('Comment not found.');

    this.events.emit(COLLABORATION_EVENTS.commentChanged, {
      workspaceId,
      projectId: item.projectId,
      workItemId: item.id,
      commentId: updated.id,
      action: 'updated',
      actorId,
    } satisfies CommentChangedEvent);

    const newlyMentioned = diffAddedMentions(
      existing.mentionedUserIds,
      validMentions,
      actorId,
    );
    if (newlyMentioned.length > 0) {
      this.events.emit(COLLABORATION_EVENTS.mentionsAdded, {
        workspaceId,
        projectId: item.projectId,
        workItemId: item.id,
        workItemKey: item.key,
        workItemTitle: item.title,
        commentId: updated.id,
        actorId,
        mentionedUserIds: newlyMentioned,
        excerpt: input.body.slice(0, 240),
      } satisfies MentionsAddedEvent);
    }

    const [dto] = await this.toCommentDtos([updated]);
    return dto;
  }

  async deleteComment(
    actorId: string,
    workItemId: string,
    commentId: string,
  ): Promise<void> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      actorId,
      'CommentWrite',
    );
    const existing = await this.comments.findById(commentId);
    if (!existing || existing.workItemId !== item.id) {
      throw new NotFoundError('Comment not found.');
    }
    if (existing.authorId !== actorId) {
      throw new ForbiddenError('You can only delete your own comments.');
    }
    await this.comments.softDelete(existing.id);

    this.events.emit(COLLABORATION_EVENTS.commentChanged, {
      workspaceId: existing.workspaceId,
      projectId: item.projectId,
      workItemId: item.id,
      commentId: existing.id,
      action: 'deleted',
      actorId,
    } satisfies CommentChangedEvent);
  }

  // ---- Activity ----

  async listActivity(
    actorId: string,
    workItemId: string,
  ): Promise<ActivityLogDto[]> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, actorId, 'ProjectRead');

    const logs = await this.activities.listByWorkItem(workItemId, 200);
    const actorIds = Array.from(new Set(logs.map((l) => l.actorId)));
    const users =
      actorIds.length > 0 ? await this.identity.findUsersByIds(actorIds) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return logs.map((l) => {
      const actor = userMap.get(l.actorId);
      return {
        id: l.id,
        workItemId: l.workItemId,
        actorId: l.actorId,
        actorName: actor?.displayName ?? 'User',
        actorAvatarUrl: actor?.avatarUrl ?? null,
        action: l.action,
        field: l.field,
        oldValue: l.oldValue,
        newValue: l.newValue,
        createdAt: l.createdAt.toISOString(),
      };
    });
  }

  @OnEvent(WORK_ITEM_EVENTS.created)
  async onWorkItemCreated(payload: WorkItemEventPayload): Promise<void> {
    await this.recordActivity(payload, 'Created', null, null, payload.workItemTitle);
  }

  @OnEvent(WORK_ITEM_EVENTS.updated)
  async onWorkItemUpdated(payload: WorkItemEventPayload): Promise<void> {
    const changes = payload.changes ?? [];
    if (changes.length === 0) return;
    await runInWorkspace(payload.workspaceId, async () => {
      const now = new Date();
      await this.activities.createMany(
        changes.map((c) => ({
          id: uuidv7(),
          workItemId: payload.workItemId,
          projectId: payload.projectId,
          actorId: payload.actorId,
          action: 'Updated',
          field: c.field,
          oldValue: c.oldValue,
          newValue: c.newValue,
          createdAt: now,
        })),
      );
      this.events.emit(COLLABORATION_EVENTS.activityRecorded, {
        workspaceId: payload.workspaceId,
        projectId: payload.projectId,
        workItemId: payload.workItemId,
        actorId: payload.actorId,
        action: 'Updated',
      } satisfies ActivityRecordedEvent);
    });
  }

  @OnEvent(WORK_ITEM_EVENTS.statusChanged)
  async onWorkItemStatusChanged(payload: WorkItemEventPayload): Promise<void> {
    await this.recordActivity(
      payload,
      'StatusChanged',
      'status',
      payload.fromStatusName ?? payload.fromStatusId ?? null,
      payload.toStatusName ?? payload.toStatusId ?? null,
    );
  }

  @OnEvent(WORK_ITEM_EVENTS.assigned)
  async onWorkItemAssigned(payload: WorkItemEventPayload): Promise<void> {
    await this.recordActivity(
      payload,
      'AssigneeChanged',
      'assigneeId',
      payload.previousAssigneeId ?? null,
      payload.assigneeId ?? null,
    );
  }

  @OnEvent(WORK_ITEM_EVENTS.archived)
  async onWorkItemArchived(payload: WorkItemEventPayload): Promise<void> {
    await this.recordActivity(payload, 'Archived', null, null, null);
  }

  @OnEvent(WORK_ITEM_EVENTS.unarchived)
  async onWorkItemUnarchived(payload: WorkItemEventPayload): Promise<void> {
    await this.recordActivity(payload, 'Restored', null, null, null);
  }

  // ---- Attachments ----

  async listAttachments(
    actorId: string,
    workItemId: string,
  ): Promise<AttachmentDto[]> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(item.projectId, actorId, 'ProjectRead');
    const list = await this.attachments.listByWorkItem(workItemId);
    return this.toAttachmentDtos(list);
  }

  async uploadAttachment(
    actorId: string,
    workItemId: string,
    file: UploadedAttachmentFile | undefined,
  ): Promise<AttachmentDto> {
    if (!file) throw new BadRequestError('No file provided.');
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      actorId,
      'WorkItemWrite',
    );

    const sizeErr = validateAttachmentSize(file.size, this.maxAttachmentMb);
    if (sizeErr) throw new BadRequestError(sizeErr);

    const workspaceId = getWorkspaceId()!;
    const deltaMb = Math.max(1, Math.ceil(file.size / (1024 * 1024)));
    await this.entitlements.ensureCanAdd('StorageMb', deltaMb);

    const safeName = sanitizeAttachmentFilename(file.originalname);
    const ext = extname(safeName).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const id = uuidv7();
    const storageKey = `attachments/${workspaceId}/${item.projectId}/${id}${ext}`;
    const contentType =
      file.mimetype && file.mimetype.includes('/')
        ? file.mimetype
        : 'application/octet-stream';

    await this.storage.put({
      key: storageKey,
      body: file.buffer,
      contentType,
    });

    const created = await this.attachments.create({
      id,
      workItemId: item.id,
      projectId: item.projectId,
      fileName: safeName,
      storageKey,
      contentType,
      sizeBytes: file.size,
      uploadedBy: actorId,
    });

    const [dto] = await this.toAttachmentDtos([created]);
    return dto;
  }

  async downloadAttachmentSigned(
    workItemId: string,
    attachmentId: string,
    expRaw: string | undefined,
    sig: string | undefined,
  ): Promise<{
    attachment: Attachment;
    stream: StoredFileStream;
    inline: boolean;
  }> {
    const exp = Number(expRaw);
    if (!expRaw || !sig || !Number.isFinite(exp)) {
      throw new ForbiddenError('Invalid or expired download link.');
    }
    const attachment = await this.attachments.findByIdUnscoped(attachmentId);
    if (!attachment || attachment.workItemId !== workItemId) {
      throw new NotFoundError('Attachment not found.');
    }
    const valid = this.storage.verifyDownloadSignature(
      attachment.storageKey,
      exp,
      sig,
    );
    if (!valid) {
      throw new ForbiddenError('Invalid or expired download link.');
    }
    const stream = await this.storage.getStream(attachment.storageKey);
    if (!stream) throw new NotFoundError('Attachment file missing.');
    return {
      attachment,
      stream,
      inline: isInlinePreviewableMime(attachment.contentType),
    };
  }

  async deleteAttachment(
    actorId: string,
    workItemId: string,
    attachmentId: string,
  ): Promise<void> {
    const item = await this.workItems.findById(workItemId);
    if (!item) throw new NotFoundError('Work item not found.');
    await this.projects.ensurePermission(
      item.projectId,
      actorId,
      'WorkItemWrite',
    );
    const attachment = await this.attachments.findById(attachmentId);
    if (!attachment || attachment.workItemId !== item.id) {
      throw new NotFoundError('Attachment not found.');
    }
    await this.attachments.softDelete(attachment.id);
    await this.storage.delete(attachment.storageKey);
  }

  // ---- Internal helpers ----

  private async recordActivity(
    payload: WorkItemEventPayload,
    action: string,
    field: string | null,
    oldValue: string | null,
    newValue: string | null,
  ): Promise<void> {
    await runInWorkspace(payload.workspaceId, async () => {
      await this.activities.createMany([
        {
          id: uuidv7(),
          workItemId: payload.workItemId,
          projectId: payload.projectId,
          actorId: payload.actorId,
          action,
          field,
          oldValue,
          newValue,
          createdAt: new Date(),
        },
      ]);
      this.events.emit(COLLABORATION_EVENTS.activityRecorded, {
        workspaceId: payload.workspaceId,
        projectId: payload.projectId,
        workItemId: payload.workItemId,
        actorId: payload.actorId,
        action,
      } satisfies ActivityRecordedEvent);
    });
  }

  private async filterWorkspaceMembers(
    workspaceId: string,
    candidateIds: readonly string[],
  ): Promise<string[]> {
    if (candidateIds.length === 0) return [];
    const results: string[] = [];
    for (const uid of candidateIds) {
      const ok = await this.workspaces.isActiveMember(workspaceId, uid);
      if (ok) results.push(uid);
    }
    return results;
  }

  private async toCommentDtos(
    comments: readonly Comment[],
  ): Promise<CommentDto[]> {
    const authorIds = Array.from(new Set(comments.map((c) => c.authorId)));
    const users =
      authorIds.length > 0 ? await this.identity.findUsersByIds(authorIds) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return comments.map((c) => {
      const author = userMap.get(c.authorId);
      return {
        id: c.id,
        workItemId: c.workItemId,
        authorId: c.authorId,
        authorName: author?.displayName ?? 'User',
        authorAvatarUrl: author?.avatarUrl ?? null,
        body: c.body,
        mentionedUserIds: [...c.mentionedUserIds],
        isEdited: c.isEdited,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      };
    });
  }

  private async toAttachmentDtos(
    attachments: readonly Attachment[],
  ): Promise<AttachmentDto[]> {
    const uploaderIds = Array.from(new Set(attachments.map((a) => a.uploadedBy)));
    const users =
      uploaderIds.length > 0
        ? await this.identity.findUsersByIds(uploaderIds)
        : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return attachments.map((a) => {
      const signed = this.storage.signDownload(a.storageKey);
      const downloadUrl =
        `/api/work-items/${encodeURIComponent(a.workItemId)}` +
        `/attachments/${encodeURIComponent(a.id)}/download` +
        `?exp=${signed.expiresAt}&sig=${signed.signature}`;
      return {
        id: a.id,
        workItemId: a.workItemId,
        fileName: a.fileName,
        contentType: a.contentType,
        sizeBytes: a.sizeBytes,
        isInlinePreviewable: isInlinePreviewableMime(a.contentType),
        downloadUrl,
        uploadedBy: a.uploadedBy,
        uploadedByName: userMap.get(a.uploadedBy)?.displayName ?? 'User',
        createdAt: a.createdAt.toISOString(),
      };
    });
  }
}
