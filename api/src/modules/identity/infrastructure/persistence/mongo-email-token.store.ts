import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type {
  EmailTokenPurpose,
  EmailTokenRecord,
  EmailTokenStore,
} from '@nestjs/authentication';
import type { Model } from 'mongoose';
import { uuidv7 } from 'uuidv7';
import {
  AUTH_TOKEN_MODEL_NAME,
  type AuthTokenDocument,
} from './auth-token.schema';

const EMAIL_TOKEN_CAP = 10_000;

@Injectable()
export class MongoEmailTokenStore implements EmailTokenStore {
  constructor(
    @InjectModel(AUTH_TOKEN_MODEL_NAME)
    private readonly model: Model<AuthTokenDocument>,
  ) {}

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.model.create({
      _id: uuidv7(),
      purpose: record.purpose,
      token_hash: record.id,
      user_id: record.userId,
      payload: {
        email: record.email,
        ...(record.fingerprint !== undefined
          ? { fingerprint: record.fingerprint }
          : {}),
      },
      created_at: record.createdAt,
      expires_at: record.expiresAt,
      consumed_at: null,
    });
    await this.model
      .deleteMany({
        purpose: record.purpose,
        expires_at: { $lte: record.createdAt },
      })
      .exec();
    const count = await this.model
      .countDocuments({ purpose: record.purpose })
      .exec();
    if (count > EMAIL_TOKEN_CAP) {
      const oldest = await this.model
        .find({ purpose: record.purpose })
        .sort({ expires_at: 1 })
        .limit(count - EMAIL_TOKEN_CAP)
        .select({ _id: 1 })
        .lean<Array<{ _id: string }>>()
        .exec();
      if (oldest.length > 0) {
        await this.model
          .deleteMany({ _id: { $in: oldest.map((d) => d._id) } })
          .exec();
      }
    }
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    const doc = await this.model
      .findOneAndDelete({ token_hash: id, purpose })
      .lean<AuthTokenDocument>()
      .exec();
    if (!doc || !doc.user_id) return undefined;
    const payload = doc.payload as { email?: string; fingerprint?: string };
    const record: EmailTokenRecord = {
      id: doc.token_hash,
      purpose,
      userId: doc.user_id,
      email: payload.email ?? '',
      createdAt: doc.created_at,
      expiresAt: doc.expires_at,
    };
    if (typeof payload.fingerprint === 'string') {
      record.fingerprint = payload.fingerprint;
    }
    return record;
  }

  async deleteUserEmailTokens(
    userId: string,
    purpose: EmailTokenPurpose,
  ): Promise<void> {
    await this.model.deleteMany({ user_id: userId, purpose }).exec();
  }
}
