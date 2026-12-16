import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  CreatePendingAuthTokenInput,
  PendingAuthTokenRepository,
} from '../../application/ports/pending-auth-token.repository';
import type {
  PendingAuthTokenPurpose,
  PendingAuthTokenRecord,
} from '../../domain/user.entity';
import {
  AUTH_TOKEN_MODEL_NAME,
  type AuthTokenDocument,
} from './auth-token.schema';

function toRecord<TPayload>(
  doc: AuthTokenDocument,
): PendingAuthTokenRecord<TPayload> {
  return {
    id: doc._id,
    purpose: doc.purpose as PendingAuthTokenPurpose,
    tokenHash: doc.token_hash,
    userId: doc.user_id ?? null,
    payload: doc.payload as TPayload,
    expiresAt: doc.expires_at,
    consumedAt: doc.consumed_at ?? null,
    createdAt: doc.created_at,
  };
}

@Injectable()
export class MongoPendingAuthTokenRepository
  implements PendingAuthTokenRepository
{
  constructor(
    @InjectModel(AUTH_TOKEN_MODEL_NAME)
    private readonly model: Model<AuthTokenDocument>,
  ) {}

  async create<TPayload extends Record<string, unknown>>(
    input: CreatePendingAuthTokenInput<TPayload>,
  ): Promise<PendingAuthTokenRecord<TPayload>> {
    const created = await this.model.create({
      _id: input.id,
      purpose: input.purpose,
      token_hash: input.tokenHash,
      user_id: input.userId,
      payload: input.payload,
      expires_at: input.expiresAt,
      consumed_at: null,
      created_at: new Date(),
    });
    return toRecord<TPayload>(created.toObject());
  }

  async findActiveByHash<TPayload extends Record<string, unknown>>(
    tokenHash: string,
    purpose: PendingAuthTokenPurpose,
    now: Date,
  ): Promise<PendingAuthTokenRecord<TPayload> | null> {
    const doc = await this.model
      .findOne({
        token_hash: tokenHash,
        purpose,
        consumed_at: null,
        expires_at: { $gt: now },
      })
      .lean<AuthTokenDocument>()
      .exec();
    return doc ? toRecord<TPayload>(doc) : null;
  }

  async consumeByHash<TPayload extends Record<string, unknown>>(
    tokenHash: string,
    purpose: PendingAuthTokenPurpose,
    now: Date,
  ): Promise<PendingAuthTokenRecord<TPayload> | null> {
    const doc = await this.model
      .findOneAndUpdate(
        {
          token_hash: tokenHash,
          purpose,
          consumed_at: null,
          expires_at: { $gt: now },
        },
        { $set: { consumed_at: now } },
        { returnDocument: 'after' },
      )
      .lean<AuthTokenDocument>()
      .exec();
    return doc ? toRecord<TPayload>(doc) : null;
  }
}
