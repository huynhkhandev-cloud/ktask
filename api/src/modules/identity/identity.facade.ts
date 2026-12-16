import type {
  PlatformUserFilter,
  PlatformUsersStatsDto,
  SystemRole,
} from '@ktask/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SessionService } from '@nestjs/authentication';
import type { Env } from '../../core/config/env';
import {
  EXTERNAL_IDENTITY_REPOSITORY,
  type ExternalIdentityRepository,
} from './application/ports/external-identity.repository';
import {
  type PlatformUserRecord,
  USER_REPOSITORY,
  type UserRepository,
} from './application/ports/user.repository';
import {
  computeIsPlatformAdmin,
  type ExternalIdentity,
  type User,
} from './domain/user.entity';

/** Public surface of the Identity module for sibling modules. */
@Injectable()
export class IdentityFacade {
  private readonly platformAdminEmails: readonly string[];

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(EXTERNAL_IDENTITY_REPOSITORY)
    private readonly externalIdentities: ExternalIdentityRepository,
    private readonly sessions: SessionService,
    config: ConfigService<Env, true>,
  ) {
    this.platformAdminEmails = config.get('PLATFORM_ADMIN_EMAIL_LIST', {
      infer: true,
    });
  }

  findUserById(id: string): Promise<User | null> {
    return this.users.findById(id);
  }

  findUsersByIds(ids: readonly string[]): Promise<User[]> {
    return this.users.findByIds(ids);
  }

  findUserByEmail(email: string): Promise<User | null> {
    return this.users.findByEmail(email);
  }

  searchUsersByIds(options: {
    userIds: readonly string[];
    search?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: User[]; total: number }> {
    return this.users.searchByIds(options);
  }

  updateProfile(
    userId: string,
    patch: { displayName?: string; avatarUrl?: string | null },
  ): Promise<User | null> {
    return this.users.updateProfile(userId, patch);
  }

  updateLastWorkspaceId(
    userId: string,
    workspaceId: string | null,
  ): Promise<void> {
    return this.users.updateLastWorkspaceId(userId, workspaceId);
  }

  isPlatformAdmin(user: User): boolean {
    return computeIsPlatformAdmin(user, this.platformAdminEmails);
  }

  isAllowlistAdmin(email: string): boolean {
    return this.platformAdminEmails.includes(email.toLowerCase());
  }

  listUsersPlatform(options: {
    search?: string;
    status: PlatformUserFilter;
    page: number;
    pageSize: number;
    now: Date;
  }): Promise<{
    items: PlatformUserRecord[];
    total: number;
    stats: PlatformUsersStatsDto;
  }> {
    return this.users.listPlatform({
      ...options,
      allowlistEmails: this.platformAdminEmails,
    });
  }

  updateUserPlatform(
    userId: string,
    patch: {
      isActive?: boolean;
      systemRole?: SystemRole;
      emailVerifiedAt?: Date;
      unlock?: boolean;
    },
  ): Promise<PlatformUserRecord | null> {
    return this.users.updatePlatform(userId, patch);
  }

  listExternalIdentitiesByUserIds(
    userIds: readonly string[],
  ): Promise<ExternalIdentity[]> {
    return this.externalIdentities.listByUserIds(userIds);
  }

  async revokeAllSessionsForUser(userId: string): Promise<void> {
    await this.sessions.revokeAll(userId);
  }
}
