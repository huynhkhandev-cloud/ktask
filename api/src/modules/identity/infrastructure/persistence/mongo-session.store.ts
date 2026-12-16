import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { SessionRecord, SessionStore } from '@nestjs/authentication';
import type { Model } from 'mongoose';
import { uuidv7 } from 'uuidv7';
import { SESSION_MODEL_NAME, type SessionDocument } from './session.schema';

function toSessionRecord(doc: SessionDocument): SessionRecord {
  const record: SessionRecord = {
    id: doc.token_hash,
    userId: doc.user_id,
    createdAt: doc.created_at,
    expiresAt: doc.expires_at,
    lastActiveAt: doc.last_seen_at,
  };
  if (doc.mfa === 'pending' || doc.mfa === 'verified') {
    record.mfa = doc.mfa;
  }
  if (doc.metadata !== undefined) {
    record.metadata = doc.metadata;
  } else if (doc.user_agent !== null || doc.ip !== null) {
    record.metadata = {
      ...(doc.user_agent ? { userAgent: doc.user_agent } : {}),
      ...(doc.ip ? { ip: doc.ip } : {}),
    };
  }
  return record;
}

@Injectable()
export class MongoSessionStore implements SessionStore {
  constructor(
    @InjectModel(SESSION_MODEL_NAME)
    private readonly model: Model<SessionDocument>,
  ) {}

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const doc = await this.model
      .findOne({ token_hash: id })
      .lean<SessionDocument>()
      .exec();
    return doc ? toSessionRecord(doc) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    const userAgent =
      typeof record.metadata?.userAgent === 'string'
        ? record.metadata.userAgent
        : null;
    const ip =
      typeof record.metadata?.ip === 'string' ? record.metadata.ip : null;

    await this.model.create({
      _id: uuidv7(),
      token_hash: record.id,
      user_id: record.userId,
      user_agent: userAgent,
      ip,
      metadata: record.metadata,
      mfa: record.mfa,
      created_at: record.createdAt,
      expires_at: record.expiresAt,
      last_seen_at: record.lastActiveAt,
    });
    // Opportunistically purge expired rows to keep collection bounded.
    await this.model
      .deleteMany({ expires_at: { $lte: record.createdAt } })
      .exec();
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.model
      .updateOne(
        { token_hash: id, last_seen_at: { $lt: lastActiveAt } },
        { $set: { last_seen_at: lastActiveAt } },
      )
      .exec();
  }

  async deleteSession(id: string): Promise<boolean> {
    const res = await this.model.deleteOne({ token_hash: id }).exec();
    return res.deletedCount > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const docs = await this.model
      .find({ user_id: userId })
      .lean<SessionDocument[]>()
      .exec();
    return docs.map(toSessionRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.model.deleteMany({ user_id: userId }).exec();
  }
}
