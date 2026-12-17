import { Schema } from 'mongoose';
import type { OAuthProvider } from '@ktask/contracts';

export const USER_IDENTITY_MODEL_NAME = 'UserIdentity';

export interface UserIdentityDocument {
  _id: string;
  user_id: string;
  provider: OAuthProvider;
  provider_user_id: string;
  email: string | null;
  linked_at: Date;
}

export const UserIdentitySchema = new Schema<UserIdentityDocument>(
  {
    _id: { type: String, required: true },
    user_id: { type: String, required: true },
    provider: { type: String, enum: ['google', 'github', 'kauth'], required: true },
    provider_user_id: { type: String, required: true },
    email: { type: String, default: null },
    linked_at: { type: Date, required: true },
  },
  {
    collection: 'user_identities',
    versionKey: false,
  },
);

UserIdentitySchema.index(
  { provider: 1, provider_user_id: 1 },
  { unique: true, name: 'uq_user_identities_provider_provider_user_id' },
);
UserIdentitySchema.index(
  { user_id: 1, provider: 1 },
  { unique: true, name: 'uq_user_identities_user_id_provider' },
);
