import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { ConflictError } from '../../../../core/errors/app-error';
import type {
  CreateWorkspaceRecordInput,
  WorkspaceRepository,
} from '../../application/ports/workspace.repository';
import type { Workspace } from '../../domain/workspace.entity';
import {
  WORKSPACE_MODEL_NAME,
  type WorkspaceDocument,
} from './workspace.schema';

function toWorkspace(doc: WorkspaceDocument): Workspace {
  return {
    id: doc._id,
    name: doc.name,
    slug: doc.slug,
    isActive: doc.is_active,
    createdAt: doc.created_at,
    createdBy: doc.created_by,
  };
}

@Injectable()
export class MongoWorkspaceRepository implements WorkspaceRepository {
  constructor(
    @InjectModel(WORKSPACE_MODEL_NAME)
    private readonly model: Model<WorkspaceDocument>,
  ) {}

  async findById(id: string): Promise<Workspace | null> {
    const doc = await this.model.findById(id).lean<WorkspaceDocument>().exec();
    return doc ? toWorkspace(doc) : null;
  }

  async findByIds(ids: readonly string[]): Promise<Workspace[]> {
    if (ids.length === 0) return [];
    const docs = await this.model
      .find({ _id: { $in: [...ids] } })
      .lean<WorkspaceDocument[]>()
      .exec();
    return docs.map(toWorkspace);
  }

  async listAllActive(): Promise<Workspace[]> {
    const docs = await this.model
      .find({ is_active: true })
      .lean<WorkspaceDocument[]>()
      .exec();
    return docs.map(toWorkspace);
  }

  async existsBySlug(slug: string): Promise<boolean> {
    const found = await this.model
      .exists({ slug: slug.trim().toLowerCase() })
      .exec();
    return found !== null;
  }

  async create(input: CreateWorkspaceRecordInput): Promise<Workspace> {
    try {
      const created = await this.model.create({
        _id: input.id,
        name: input.name,
        slug: input.slug,
        is_active: true,
        created_by: input.createdBy,
      });
      return toWorkspace(created.toObject());
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ConflictError('A workspace with that slug already exists.');
      }
      throw error;
    }
  }
}
