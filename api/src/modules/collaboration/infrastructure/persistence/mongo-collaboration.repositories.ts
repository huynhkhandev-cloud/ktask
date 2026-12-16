import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { bypassWorkspaceIsolation } from '../../../../core/context/request-context';
import type {
  ActivityLogRepository,
  AttachmentRepository,
  CommentRepository,
} from '../../application/ports/collaboration.repositories';
import type {
  ActivityLog,
  Attachment,
  Comment,
} from '../../domain/collaboration.entity';
import {
  ACTIVITY_LOG_MODEL_NAME,
  type ActivityLogDocument,
  ATTACHMENT_MODEL_NAME,
  type AttachmentDocument,
  COMMENT_MODEL_NAME,
  type CommentDocument,
} from './collaboration.schemas';

const toComment = (doc: CommentDocument): Comment => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  workItemId: doc.work_item_id,
  projectId: doc.project_id,
  authorId: doc.author_id,
  body: doc.body,
  mentionedUserIds: [...doc.mentioned_user_ids],
  isEdited: doc.is_edited,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

const toActivity = (doc: ActivityLogDocument): ActivityLog => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  workItemId: doc.work_item_id,
  projectId: doc.project_id,
  actorId: doc.actor_id,
  action: doc.action,
  field: doc.field,
  oldValue: doc.old_value,
  newValue: doc.new_value,
  createdAt: doc.created_at,
});

const toAttachment = (doc: AttachmentDocument): Attachment => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  workItemId: doc.work_item_id,
  projectId: doc.project_id,
  fileName: doc.file_name,
  storageKey: doc.storage_key,
  contentType: doc.content_type,
  sizeBytes: doc.size_bytes,
  uploadedBy: doc.uploaded_by,
  createdAt: doc.created_at,
});

@Injectable()
export class MongoCommentRepository implements CommentRepository {
  constructor(
    @InjectModel(COMMENT_MODEL_NAME)
    private readonly model: Model<CommentDocument>,
  ) {}

  async listByWorkItem(
    workItemId: string,
    skip: number,
    take: number,
  ): Promise<{ items: Comment[]; total: number }> {
    const [docs, total] = await Promise.all([
      this.model
        .find({ work_item_id: workItemId })
        .sort({ created_at: 1 })
        .skip(skip)
        .limit(take)
        .lean<CommentDocument[]>()
        .exec(),
      this.model.countDocuments({ work_item_id: workItemId }).exec(),
    ]);
    return { items: docs.map(toComment), total };
  }

  async findById(id: string): Promise<Comment | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<CommentDocument>()
      .exec();
    return doc ? toComment(doc) : null;
  }

  async create(input: {
    id: string;
    workItemId: string;
    projectId: string;
    authorId: string;
    body: string;
    mentionedUserIds: readonly string[];
  }): Promise<Comment> {
    const created = await this.model.create({
      _id: input.id,
      work_item_id: input.workItemId,
      project_id: input.projectId,
      author_id: input.authorId,
      body: input.body,
      mentioned_user_ids: [...input.mentionedUserIds],
      is_edited: false,
    });
    return toComment(created.toObject());
  }

  async update(
    id: string,
    body: string,
    mentionedUserIds: readonly string[],
  ): Promise<Comment | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id },
        {
          $set: {
            body,
            mentioned_user_ids: [...mentionedUserIds],
            is_edited: true,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<CommentDocument>()
      .exec();
    return doc ? toComment(doc) : null;
  }

  async softDelete(id: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id },
        { $set: { is_deleted: true, deleted_at: new Date() } },
      )
      .exec();
    return res.modifiedCount > 0;
  }
}

@Injectable()
export class MongoActivityLogRepository implements ActivityLogRepository {
  constructor(
    @InjectModel(ACTIVITY_LOG_MODEL_NAME)
    private readonly model: Model<ActivityLogDocument>,
  ) {}

  async listByWorkItem(workItemId: string, limit = 200): Promise<ActivityLog[]> {
    const docs = await this.model
      .find({ work_item_id: workItemId })
      .sort({ created_at: -1 })
      .limit(limit)
      .lean<ActivityLogDocument[]>()
      .exec();
    return docs.map(toActivity);
  }

  async createMany(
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
  ): Promise<void> {
    if (entries.length === 0) return;
    await this.model.insertMany(
      entries.map((e) => ({
        _id: e.id,
        work_item_id: e.workItemId,
        project_id: e.projectId,
        actor_id: e.actorId,
        action: e.action,
        field: e.field,
        old_value: e.oldValue,
        new_value: e.newValue,
        created_at: e.createdAt,
      })),
    );
  }
}

@Injectable()
export class MongoAttachmentRepository implements AttachmentRepository {
  constructor(
    @InjectModel(ATTACHMENT_MODEL_NAME)
    private readonly model: Model<AttachmentDocument>,
  ) {}

  async listByWorkItem(workItemId: string): Promise<Attachment[]> {
    const docs = await this.model
      .find({ work_item_id: workItemId })
      .sort({ created_at: -1 })
      .lean<AttachmentDocument[]>()
      .exec();
    return docs.map(toAttachment);
  }

  async findById(id: string): Promise<Attachment | null> {
    const doc = await this.model
      .findOne({ _id: id })
      .lean<AttachmentDocument>()
      .exec();
    return doc ? toAttachment(doc) : null;
  }

  async findByIdUnscoped(id: string): Promise<Attachment | null> {
    const doc = await bypassWorkspaceIsolation(() =>
      this.model.findOne({ _id: id }).lean<AttachmentDocument>().exec(),
    );
    return doc ? toAttachment(doc) : null;
  }

  async sumSizeBytes(): Promise<number> {
    const docs = await this.model
      .find({})
      .select({ size_bytes: 1 })
      .lean<Array<{ size_bytes: number }>>()
      .exec();
    return docs.reduce((acc, doc) => acc + (doc.size_bytes ?? 0), 0);
  }

  async create(input: {
    id: string;
    workItemId: string;
    projectId: string;
    fileName: string;
    storageKey: string;
    contentType: string;
    sizeBytes: number;
    uploadedBy: string;
  }): Promise<Attachment> {
    const created = await this.model.create({
      _id: input.id,
      work_item_id: input.workItemId,
      project_id: input.projectId,
      file_name: input.fileName,
      storage_key: input.storageKey,
      content_type: input.contentType,
      size_bytes: input.sizeBytes,
      uploaded_by: input.uploadedBy,
      created_at: new Date(),
    });
    return toAttachment(created.toObject());
  }

  async softDelete(id: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id },
        { $set: { is_deleted: true, deleted_at: new Date() } },
      )
      .exec();
    return res.modifiedCount > 0;
  }
}
