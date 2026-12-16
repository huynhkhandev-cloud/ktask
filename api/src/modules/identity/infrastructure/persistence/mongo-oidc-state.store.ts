import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { OidcStateStore, OidcTransaction } from '@nestjs/authentication';
import type { Model } from 'mongoose';
import { uuidv7 } from 'uuidv7';
import {
  AUTH_TOKEN_MODEL_NAME,
  type AuthTokenDocument,
} from './auth-token.schema';

const PURPOSE = 'oidc_state';
const OIDC_STATE_CAP = 5_000;

@Injectable()
export class MongoOidcStateStore implements OidcStateStore {
  constructor(
    @InjectModel(AUTH_TOKEN_MODEL_NAME)
    private readonly model: Model<AuthTokenDocument>,
  ) {}

  async saveOidcState(transaction: OidcTransaction): Promise<void> {
    await this.model.create({
      _id: uuidv7(),
      purpose: PURPOSE,
      token_hash: transaction.state,
      user_id: transaction.link?.userId ?? null,
      payload: {
        provider: transaction.provider,
        codeVerifier: transaction.codeVerifier,
        ...(transaction.nonce !== undefined ? { nonce: transaction.nonce } : {}),
        ...(transaction.redirectTo !== undefined
          ? { redirectTo: transaction.redirectTo }
          : {}),
        ...(transaction.link !== undefined ? { link: transaction.link } : {}),
      },
      created_at: transaction.createdAt,
      expires_at: transaction.expiresAt,
      consumed_at: null,
    });
    await this.model
      .deleteMany({
        purpose: PURPOSE,
        expires_at: { $lte: transaction.createdAt },
      })
      .exec();
    const count = await this.model.countDocuments({ purpose: PURPOSE }).exec();
    if (count > OIDC_STATE_CAP) {
      const oldest = await this.model
        .find({ purpose: PURPOSE })
        .sort({ expires_at: 1 })
        .limit(count - OIDC_STATE_CAP)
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

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const doc = await this.model
      .findOneAndDelete({ token_hash: state, purpose: PURPOSE })
      .lean<AuthTokenDocument>()
      .exec();
    if (!doc) return undefined;
    const payload = doc.payload as {
      provider: string;
      codeVerifier: string;
      nonce?: string;
      redirectTo?: string;
      link?: { userId: string; sessionId: string };
    };
    const tx: OidcTransaction = {
      state: doc.token_hash,
      provider: payload.provider,
      codeVerifier: payload.codeVerifier,
      createdAt: doc.created_at,
      expiresAt: doc.expires_at,
    };
    if (payload.nonce !== undefined) tx.nonce = payload.nonce;
    if (payload.redirectTo !== undefined) tx.redirectTo = payload.redirectTo;
    if (payload.link !== undefined) tx.link = payload.link;
    return tx;
  }
}
