import { Schema } from 'mongoose';

export const SESSION_MODEL_NAME = 'Session';

export interface SessionDocument {
  _id: string;
  token_hash: string;
  user_id: string;
  user_agent: string | null;
  ip: string | null;
  metadata?: Record<string, unknown>;
  mfa?: string;
  expires_at: Date;
  last_seen_at: Date;
  created_at: Date;
}

export const SessionSchema = new Schema<SessionDocument>(
  {
    _id: { type: String, required: true },
    token_hash: { type: String, required: true },
    user_id: { type: String, required: true },
    user_agent: { type: String, default: null },
    ip: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: undefined },
    mfa: { type: String, default: undefined },
    expires_at: { type: Date, required: true },
    last_seen_at: { type: Date, required: true },
    created_at: { type: Date, required: true },
  },
  {
    collection: 'sessions',
    versionKey: false,
  },
);

SessionSchema.index(
  { token_hash: 1 },
  { unique: true, name: 'uq_sessions_token_hash' },
);
SessionSchema.index({ user_id: 1 }, { name: 'idx_sessions_user_id' });
SessionSchema.index(
  { expires_at: 1 },
  { expireAfterSeconds: 0, name: 'idx_sessions_expires_at' },
);
