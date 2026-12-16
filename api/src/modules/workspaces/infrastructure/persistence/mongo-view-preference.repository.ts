import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ViewPreferencesDto } from '@ktask/contracts';
import type { Model } from 'mongoose';
import type { ViewPreferenceRepository } from '../../application/ports/view-preference.repository';
import type { ViewPreference } from '../../domain/workspace.entity';
import {
  VIEW_PREFERENCE_MODEL_NAME,
  type ViewPreferenceDocument,
} from './view-preference.schema';

function toViewPreference(doc: ViewPreferenceDocument): ViewPreference {
  return {
    id: doc._id,
    workspaceId: doc.workspace_id,
    userId: doc.user_id,
    projectId: doc.project_id ?? null,
    filters: doc.filters,
    updatedAt: doc.updated_at,
  };
}

@Injectable()
export class MongoViewPreferenceRepository implements ViewPreferenceRepository {
  constructor(
    @InjectModel(VIEW_PREFERENCE_MODEL_NAME)
    private readonly model: Model<ViewPreferenceDocument>,
  ) {}

  async listForUser(userId: string): Promise<ViewPreference[]> {
    const docs = await this.model
      .find({ user_id: userId })
      .sort({ updated_at: -1 })
      .lean<ViewPreferenceDocument[]>()
      .exec();
    return docs.map(toViewPreference);
  }

  async upsert(input: {
    id: string;
    userId: string;
    projectId: string | null;
    filters: ViewPreferencesDto;
    updatedAt: Date;
  }): Promise<ViewPreference> {
    const existing = await this.model
      .findOneAndUpdate(
        { user_id: input.userId, project_id: input.projectId },
        {
          $set: {
            filters: input.filters,
            updated_at: input.updatedAt,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<ViewPreferenceDocument>()
      .exec();

    if (existing) return toViewPreference(existing);

    try {
      const created = await this.model.create({
        _id: input.id,
        user_id: input.userId,
        project_id: input.projectId,
        filters: input.filters,
        updated_at: input.updatedAt,
      });
      return toViewPreference(created.toObject());
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        const raced = await this.model
          .findOneAndUpdate(
            { user_id: input.userId, project_id: input.projectId },
            {
              $set: {
                filters: input.filters,
                updated_at: input.updatedAt,
              },
            },
            { returnDocument: 'after' },
          )
          .lean<ViewPreferenceDocument>()
          .exec();
        if (raced) return toViewPreference(raced);
      }
      throw error;
    }
  }

  async deleteForScope(
    userId: string,
    projectId: string | null,
  ): Promise<void> {
    await this.model
      .deleteOne({ user_id: userId, project_id: projectId })
      .exec();
  }
}
