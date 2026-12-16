import { Schema } from 'mongoose';

export const AUTH_TOKEN_MODEL_NAME = 'AuthToken';

export interface AuthTokenDocument {
  _id: string;
  purpose: string;
  token_hash: string;
  user_id: string | null;
  payload: Record<string, unknown>;
  expires_at: Date;
  consumed_at: Date | null;
  created_at: Date;
}

export const AuthTokenSchema = new Schema<AuthTokenDocument>(
  {
    _id: { type: String, required: true },
    purpose: { type: String, required: true },
    token_hash: { type: String, required: true },
    user_id: { type: String, default: null },
    payload: { type: Schema.Types.Mixed, default: {} },
    expires_at: { type: Date, required: true },
    consumed_at: { type: Date, default: null },
    created_at: { type: Date, required: true },
  },
  {
    collection: 'auth_tokens',
    versionKey: false,
  },
);

AuthTokenSchema.index(
  { token_hash: 1 },
  { unique: true, name: 'uq_auth_tokens_token_hash' },
);
AuthTokenSchema.index(
  { user_id: 1, purpose: 1 },
  { name: 'idx_auth_tokens_user_id_purpose' },
);
AuthTokenSchema.index(
  { expires_at: 1 },
  { expireAfterSeconds: 0, name: 'idx_auth_tokens_expires_at' },
);
