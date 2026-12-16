import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { OAuthProvider } from '@ktask/contracts';
import type { Model } from 'mongoose';
import { ConflictError } from '../../../../core/errors/app-error';
import type {
  CreateExternalIdentityInput,
  ExternalIdentityRepository,
} from '../../application/ports/external-identity.repository';
import type { ExternalIdentity } from '../../domain/user.entity';
import {
  USER_IDENTITY_MODEL_NAME,
  type UserIdentityDocument,
} from './user-identity.schema';

function toIdentity(doc: UserIdentityDocument): ExternalIdentity {
  return {
    id: doc._id,
    userId: doc.user_id,
    provider: doc.provider,
    providerUserId: doc.provider_user_id,
    email: doc.email ?? null,
    linkedAt: doc.linked_at,
  };
}

@Injectable()
export class MongoExternalIdentityRepository
  implements ExternalIdentityRepository
{
  constructor(
    @InjectModel(USER_IDENTITY_MODEL_NAME)
    private readonly model: Model<UserIdentityDocument>,
  ) {}

  async findByProviderUser(
    provider: OAuthProvider,
    providerUserId: string,
  ): Promise<ExternalIdentity | null> {
    const doc = await this.model
      .findOne({ provider, provider_user_id: providerUserId })
      .lean<UserIdentityDocument>()
      .exec();
    return doc ? toIdentity(doc) : null;
  }

  async listByUserId(userId: string): Promise<ExternalIdentity[]> {
    const docs = await this.model
      .find({ user_id: userId })
      .sort({ linked_at: 1 })
      .lean<UserIdentityDocument[]>()
      .exec();
    return docs.map(toIdentity);
  }

  async listByUserIds(userIds: readonly string[]): Promise<ExternalIdentity[]> {
    if (userIds.length === 0) return [];
    const docs = await this.model
      .find({ user_id: { $in: [...userIds] } })
      .sort({ linked_at: 1 })
      .lean<UserIdentityDocument[]>()
      .exec();
    return docs.map(toIdentity);
  }

  async create(input: CreateExternalIdentityInput): Promise<ExternalIdentity> {
    try {
      const created = await this.model.create({
        _id: input.id,
        user_id: input.userId,
        provider: input.provider,
        provider_user_id: input.providerUserId,
        email: input.email,
        linked_at: input.linkedAt,
      });
      return toIdentity(created.toObject());
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ConflictError('That provider account is already linked.');
      }
      throw error;
    }
  }

  async deleteByUserAndProvider(
    userId: string,
    provider: OAuthProvider,
  ): Promise<boolean> {
    const res = await this.model
      .deleteOne({ user_id: userId, provider })
      .exec();
    return res.deletedCount > 0;
  }
}
