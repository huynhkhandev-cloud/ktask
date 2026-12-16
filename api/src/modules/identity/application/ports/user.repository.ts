import type {
  PlatformUserFilter,
  PlatformUsersStatsDto,
  SystemRole,
} from '@ktask/contracts';
import type { User, UserWithCredentials } from '../../domain/user.entity';

export interface PlatformUserRecord {
  readonly user: User;
  readonly hasPassword: boolean;
}

export interface CreateUserInput {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly emailVerifiedAt: Date | null;
  readonly passwordHash: string | null;
  readonly displayName: string;
  readonly avatarUrl?: string | null;
  readonly systemRole?: SystemRole;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByIds(ids: readonly string[]): Promise<User[]>;
  findByEmail(email: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findWithCredentialsById(id: string): Promise<UserWithCredentials | null>;
  findWithCredentialsByIdentifier(
    identifier: string,
  ): Promise<UserWithCredentials | null>;
  findWithCredentialsByEmail(
    email: string,
  ): Promise<UserWithCredentials | null>;
  create(input: CreateUserInput): Promise<User>;
  markEmailVerified(userId: string, email: string, at: Date): Promise<boolean>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  recordSuccessfulLogin(userId: string, at: Date): Promise<void>;
  recordFailedLogin(
    userId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void>;
  updateProfile(
    userId: string,
    patch: { displayName?: string; avatarUrl?: string | null },
  ): Promise<User | null>;
  updateLastWorkspaceId(
    userId: string,
    workspaceId: string | null,
  ): Promise<void>;
  searchByIds(options: {
    userIds: readonly string[];
    search?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: User[]; total: number }>;
  listPlatform(options: {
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
  }>;
  updatePlatform(
    userId: string,
    patch: {
      isActive?: boolean;
      systemRole?: SystemRole;
      emailVerifiedAt?: Date;
      unlock?: boolean;
    },
  ): Promise<PlatformUserRecord | null>;
}

export const USER_REPOSITORY = Symbol('UserRepository');
