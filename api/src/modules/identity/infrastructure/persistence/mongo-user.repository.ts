import type {
  PlatformUserFilter,
  PlatformUsersStatsDto,
  SystemRole,
} from '@ktask/contracts';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, QueryFilter } from 'mongoose';
import { ConflictError } from '../../../../core/errors/app-error';
import type {
  CreateUserInput,
  PlatformUserRecord,
  UserRepository,
} from '../../application/ports/user.repository';
import type { User, UserWithCredentials } from '../../domain/user.entity';
import { USER_MODEL_NAME, type UserDocument } from './user.schema';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toUser(doc: UserDocument): User {
  return {
    id: doc._id,
    username: doc.username,
    email: doc.email,
    emailVerifiedAt: doc.email_verified_at ?? null,
    displayName: doc.display_name,
    avatarUrl: doc.avatar_url ?? null,
    systemRole: doc.system_role,
    isActive: doc.is_active,
    lastLoginAt: doc.last_login_at ?? null,
    lastWorkspaceId: doc.last_workspace_id ?? null,
    failedLoginAttempts: doc.failed_login_attempts ?? 0,
    lockedUntil: doc.locked_until ?? null,
    createdAt: doc.created_at,
    updatedAt: doc.updated_at,
  };
}

@Injectable()
export class MongoUserRepository implements UserRepository {
  constructor(
    @InjectModel(USER_MODEL_NAME) private readonly model: Model<UserDocument>,
  ) {}

  async findById(id: string): Promise<User | null> {
    const doc = await this.model.findById(id).lean<UserDocument>().exec();
    return doc ? toUser(doc) : null;
  }

  async findByIds(ids: readonly string[]): Promise<User[]> {
    if (ids.length === 0) return [];
    const docs = await this.model
      .find({ _id: { $in: [...ids] } })
      .lean<UserDocument[]>()
      .exec();
    return docs.map(toUser);
  }

  async findByEmail(email: string): Promise<User | null> {
    const doc = await this.model
      .findOne({ email: email.trim().toLowerCase() })
      .lean<UserDocument>()
      .exec();
    return doc ? toUser(doc) : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const doc = await this.model
      .findOne({ username: username.trim().toLowerCase() })
      .lean<UserDocument>()
      .exec();
    return doc ? toUser(doc) : null;
  }

  async findWithCredentialsById(
    id: string,
  ): Promise<UserWithCredentials | null> {
    const doc = await this.model.findById(id).lean<UserDocument>().exec();
    return doc
      ? { user: toUser(doc), passwordHash: doc.password_hash ?? null }
      : null;
  }

  async findWithCredentialsByIdentifier(
    identifier: string,
  ): Promise<UserWithCredentials | null> {
    const normalized = identifier.trim().toLowerCase();
    const doc = await this.model
      .findOne({
        $or: [{ username: normalized }, { email: normalized }],
      })
      .lean<UserDocument>()
      .exec();
    return doc
      ? { user: toUser(doc), passwordHash: doc.password_hash ?? null }
      : null;
  }

  async findWithCredentialsByEmail(
    email: string,
  ): Promise<UserWithCredentials | null> {
    const doc = await this.model
      .findOne({ email: email.trim().toLowerCase() })
      .lean<UserDocument>()
      .exec();
    return doc
      ? { user: toUser(doc), passwordHash: doc.password_hash ?? null }
      : null;
  }

  async create(input: CreateUserInput): Promise<User> {
    try {
      const created = await this.model.create({
        _id: input.id,
        username: input.username.trim().toLowerCase(),
        email: input.email.trim().toLowerCase(),
        email_verified_at: input.emailVerifiedAt,
        password_hash: input.passwordHash,
        display_name: input.displayName.trim(),
        avatar_url: input.avatarUrl ?? null,
        system_role: input.systemRole ?? 'User',
        is_active: true,
        last_login_at: null,
        last_workspace_id: null,
        failed_login_attempts: 0,
        locked_until: null,
      });
      return toUser(created.toObject());
    } catch (error) {
      const mongo = error as {
        code?: number;
        keyPattern?: Record<string, unknown>;
      };
      if (mongo?.code === 11000) {
        if (mongo.keyPattern?.username) {
          throw new ConflictError('That username is already taken.');
        }
        if (mongo.keyPattern?.email) {
          throw new ConflictError(
            'An account with that email already exists.',
          );
        }
        throw new ConflictError('That account already exists.');
      }
      throw error;
    }
  }

  async markEmailVerified(
    userId: string,
    email: string,
    at: Date,
  ): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: userId, email: email.trim().toLowerCase() },
        { $set: { email_verified_at: at } },
      )
      .exec();
    return res.matchedCount > 0;
  }

  async updatePasswordHash(
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    await this.model
      .updateOne(
        { _id: userId },
        {
          $set: {
            password_hash: passwordHash,
            failed_login_attempts: 0,
            locked_until: null,
          },
        },
      )
      .exec();
  }

  async recordSuccessfulLogin(userId: string, at: Date): Promise<void> {
    await this.model
      .updateOne(
        { _id: userId },
        {
          $set: {
            last_login_at: at,
            failed_login_attempts: 0,
            locked_until: null,
          },
        },
      )
      .exec();
  }

  async recordFailedLogin(
    userId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    await this.model
      .updateOne(
        { _id: userId },
        {
          $set: {
            failed_login_attempts: failedAttempts,
            locked_until: lockedUntil,
          },
        },
      )
      .exec();
  }

  async updateProfile(
    userId: string,
    patch: { displayName?: string; avatarUrl?: string | null },
  ): Promise<User | null> {
    const update: Record<string, unknown> = {};
    if (patch.displayName !== undefined) {
      update.display_name = patch.displayName.trim();
    }
    if (patch.avatarUrl !== undefined) {
      update.avatar_url = patch.avatarUrl;
    }
    const doc = await this.model
      .findByIdAndUpdate(userId, { $set: update }, { returnDocument: 'after' })
      .lean<UserDocument>()
      .exec();
    return doc ? toUser(doc) : null;
  }

  async updateLastWorkspaceId(
    userId: string,
    workspaceId: string | null,
  ): Promise<void> {
    await this.model
      .updateOne({ _id: userId }, { $set: { last_workspace_id: workspaceId } })
      .exec();
  }

  async searchByIds(options: {
    userIds: readonly string[];
    search?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: User[]; total: number }> {
    if (options.userIds.length === 0) return { items: [], total: 0 };
    const filter: Record<string, unknown> = {
      _id: { $in: [...options.userIds] },
      is_active: true,
    };
    const term = options.search?.trim();
    if (term) {
      const regex = new RegExp(escapeRegex(term), 'i');
      filter.$or = [
        { display_name: regex },
        { email: regex },
        { username: regex },
      ];
    }
    const skip = (options.page - 1) * options.pageSize;
    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ display_name: 1, _id: 1 })
        .skip(skip)
        .limit(options.pageSize)
        .lean<UserDocument[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { items: docs.map(toUser), total };
  }

  async listPlatform(options: {
    search?: string;
    status: PlatformUserFilter;
    page: number;
    pageSize: number;
    allowlistEmails: readonly string[];
    now: Date;
  }): Promise<{
    items: PlatformUserRecord[];
    total: number;
    stats: PlatformUsersStatsDto;
  }> {
    const adminCondition: QueryFilter<UserDocument> =
      options.allowlistEmails.length > 0
        ? {
            $or: [
              { system_role: 'SystemAdmin' },
              {
                email: { $in: [...options.allowlistEmails] },
                email_verified_at: { $ne: null },
              },
            ],
          }
        : { system_role: 'SystemAdmin' };

    const clauses: Record<string, unknown>[] = [];
    const term = options.search?.trim();
    if (term) {
      const regex = new RegExp(escapeRegex(term), 'i');
      clauses.push({
        $or: [
          { display_name: regex },
          { email: regex },
          { username: regex },
        ],
      });
    }

    if (options.status === 'active') {
      clauses.push({ is_active: true });
    } else if (options.status === 'inactive') {
      clauses.push({ is_active: false });
    } else if (options.status === 'unverified') {
      clauses.push({ email_verified_at: null });
    } else if (options.status === 'locked') {
      clauses.push({ locked_until: { $gt: options.now } });
    } else if (options.status === 'admins') {
      clauses.push(adminCondition);
    }

    const filter: QueryFilter<UserDocument> =
      clauses.length === 0
        ? {}
        : clauses.length === 1
          ? clauses[0]
          : { $and: clauses };

    const skip = (options.page - 1) * options.pageSize;

    const [
      docs,
      total,
      allCount,
      activeCount,
      inactiveCount,
      unverifiedCount,
      lockedCount,
      adminsCount,
    ] = await Promise.all([
      this.model
        .find(filter)
        .sort({ created_at: -1, _id: -1 })
        .skip(skip)
        .limit(options.pageSize)
        .lean<UserDocument[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
      this.model.countDocuments({}).exec(),
      this.model.countDocuments({ is_active: true }).exec(),
      this.model.countDocuments({ is_active: false }).exec(),
      this.model.countDocuments({ email_verified_at: null }).exec(),
      this.model.countDocuments({ locked_until: { $gt: options.now } }).exec(),
      this.model.countDocuments(adminCondition).exec(),
    ]);

    return {
      items: docs.map((doc) => ({
        user: toUser(doc),
        hasPassword: Boolean(doc.password_hash),
      })),
      total,
      stats: {
        total: allCount,
        active: activeCount,
        inactive: inactiveCount,
        unverified: unverifiedCount,
        locked: lockedCount,
        admins: adminsCount,
      },
    };
  }

  async updatePlatform(
    userId: string,
    patch: {
      isActive?: boolean;
      systemRole?: SystemRole;
      emailVerifiedAt?: Date;
      unlock?: boolean;
    },
  ): Promise<PlatformUserRecord | null> {
    const update: Record<string, unknown> = {};
    if (patch.isActive !== undefined) update.is_active = patch.isActive;
    if (patch.systemRole !== undefined) update.system_role = patch.systemRole;
    if (patch.emailVerifiedAt !== undefined) {
      update.email_verified_at = patch.emailVerifiedAt;
    }
    if (patch.unlock) {
      update.failed_login_attempts = 0;
      update.locked_until = null;
    }

    const doc =
      Object.keys(update).length > 0
        ? await this.model
            .findByIdAndUpdate(
              userId,
              { $set: update },
              { returnDocument: 'after' },
            )
            .lean<UserDocument>()
            .exec()
        : await this.model.findById(userId).lean<UserDocument>().exec();

    return doc
      ? { user: toUser(doc), hasPassword: Boolean(doc.password_hash) }
      : null;
  }
}
