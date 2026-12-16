import { Schema } from 'mongoose';
import type { SystemRole } from '@ktask/contracts';

export const USER_MODEL_NAME = 'User';

export interface UserDocument {
  _id: string;
  username: string;
  email: string;
  email_verified_at: Date | null;
  password_hash: string | null;
  display_name: string;
  avatar_url: string | null;
  system_role: SystemRole;
  is_active: boolean;
  last_login_at: Date | null;
  last_workspace_id: string | null;
  failed_login_attempts: number;
  locked_until: Date | null;
  created_at: Date;
  updated_at: Date;
}

export const UserSchema = new Schema<UserDocument>(
  {
    _id: { type: String, required: true },
    username: { type: String, required: true, trim: true, lowercase: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    email_verified_at: { type: Date, default: null },
    password_hash: { type: String, default: null },
    display_name: { type: String, required: true, trim: true },
    avatar_url: { type: String, default: null },
    system_role: {
      type: String,
      enum: ['SystemAdmin', 'User'],
      default: 'User',
    },
    is_active: { type: Boolean, default: true },
    last_login_at: { type: Date, default: null },
    last_workspace_id: { type: String, default: null },
    failed_login_attempts: { type: Number, default: 0 },
    locked_until: { type: Date, default: null },
  },
  {
    collection: 'users',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  },
);

UserSchema.index({ username: 1 }, { unique: true, name: 'uq_users_username' });
UserSchema.index({ email: 1 }, { unique: true, name: 'uq_users_email' });
