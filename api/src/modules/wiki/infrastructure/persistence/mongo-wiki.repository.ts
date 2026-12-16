import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { WikiRepository } from '../../application/ports/wiki.repository';
import type { WikiPage } from '../../domain/wiki.entity';
import { WIKI_PAGE_MODEL_NAME, type WikiPageDocument } from './wiki.schema';

const toPage = (doc: WikiPageDocument): WikiPage => ({
  id: doc._id,
  workspaceId: doc.workspace_id,
  projectId: doc.project_id,
  parentId: doc.parent_id,
  title: doc.title,
  content: doc.content,
  sortOrder: doc.sort_order,
  createdBy: doc.created_by,
  updatedBy: doc.updated_by,
  createdAt: doc.created_at,
  updatedAt: doc.updated_at,
});

@Injectable()
export class MongoWikiRepository implements WikiRepository {
  constructor(
    @InjectModel(WIKI_PAGE_MODEL_NAME)
    private readonly model: Model<WikiPageDocument>,
  ) {}

  async listByProject(projectId: string): Promise<WikiPage[]> {
    const docs = await this.model
      .find({ project_id: projectId })
      .sort({ sort_order: 1, created_at: 1 })
      .lean<WikiPageDocument[]>()
      .exec();
    return docs.map(toPage);
  }

  async findById(projectId: string, pageId: string): Promise<WikiPage | null> {
    const doc = await this.model
      .findOne({ _id: pageId, project_id: projectId })
      .lean<WikiPageDocument>()
      .exec();
    return doc ? toPage(doc) : null;
  }

  async maxSiblingSortOrder(
    projectId: string,
    parentId: string | null,
  ): Promise<number> {
    const doc = await this.model
      .findOne({ project_id: projectId, parent_id: parentId })
      .sort({ sort_order: -1 })
      .select({ sort_order: 1 })
      .lean<{ sort_order: number }>()
      .exec();
    return doc ? doc.sort_order : -1;
  }

  async create(input: {
    id: string;
    projectId: string;
    parentId: string | null;
    title: string;
    content: string;
    sortOrder: number;
    actorId: string;
  }): Promise<WikiPage> {
    const created = await this.model.create({
      _id: input.id,
      project_id: input.projectId,
      parent_id: input.parentId,
      title: input.title,
      content: input.content,
      sort_order: input.sortOrder,
      created_by: input.actorId,
      updated_by: input.actorId,
    });
    return toPage(created.toObject());
  }

  async update(
    projectId: string,
    pageId: string,
    patch: Partial<{
      title: string;
      content: string;
      parentId: string | null;
      sortOrder: number;
    }> & { actorId: string },
  ): Promise<WikiPage | null> {
    const set: Record<string, unknown> = { updated_by: patch.actorId };
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.content !== undefined) set.content = patch.content;
    if (patch.parentId !== undefined) set.parent_id = patch.parentId;
    if (patch.sortOrder !== undefined) set.sort_order = patch.sortOrder;

    const doc = await this.model
      .findOneAndUpdate(
        { _id: pageId, project_id: projectId },
        { $set: set },
        { returnDocument: 'after' },
      )
      .lean<WikiPageDocument>()
      .exec();
    return doc ? toPage(doc) : null;
  }

  async softDeleteMany(
    projectId: string,
    pageIds: readonly string[],
  ): Promise<void> {
    if (pageIds.length === 0) return;
    await this.model
      .updateMany(
        { project_id: projectId, _id: { $in: [...pageIds] } },
        { $set: { is_deleted: true, deleted_at: new Date() } },
      )
      .exec();
  }
}
