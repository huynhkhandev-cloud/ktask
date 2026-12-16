import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  ListPlatformUsersQuery,
  OAuthProvider,
  PagedPlatformUsersResponse,
  PlatformUserDto,
  PlatformUserWorkspaceDto,
  UpdatePlatformUserInput,
} from '@ktask/contracts';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import type { Principal } from '../../../../core/security/principal';
import {
  type EmailVerifiedEvent,
  IDENTITY_EVENTS,
  IdentityFacade,
  type User,
} from '../../../identity';
import {
  PLATFORM_USERS_ADMIN_ONLY_MESSAGE,
  validatePlatformUserMutation,
} from '../../domain/platform-users.policy';
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type WorkspaceMemberRepository,
} from '../ports/workspace-member.repository';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepository,
} from '../ports/workspace.repository';

@Injectable()
export class PlatformUsersUseCase {
  constructor(
    private readonly identity: IdentityFacade,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: WorkspaceMemberRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly events: EventEmitter2,
  ) {}

  async list(
    principal: Principal,
    query: ListPlatformUsersQuery,
  ): Promise<PagedPlatformUsersResponse> {
    this.assertPlatformAdmin(principal);
    const now = new Date();
    const { items, total, stats } = await this.identity.listUsersPlatform({
      search: query.search,
      status: query.status,
      page: query.page,
      pageSize: query.pageSize,
      now,
    });

    const enriched = await this.enrichUsers(items, now);
    return {
      items: enriched,
      total,
      page: query.page,
      pageSize: query.pageSize,
      stats,
    };
  }

  async update(
    principal: Principal,
    userId: string,
    input: UpdatePlatformUserInput,
  ): Promise<PlatformUserDto> {
    this.assertPlatformAdmin(principal);

    const existing = await this.identity.findUserById(userId);
    if (!existing) throw new NotFoundError('User not found.');

    const isAllowlist = this.identity.isAllowlistAdmin(existing.email);
    const violation = validatePlatformUserMutation({
      actorUserId: principal.userId,
      targetUserId: existing.id,
      targetIsAllowlistAdmin: isAllowlist,
      isActive: input.isActive,
      systemRole: input.systemRole,
    });
    if (violation) {
      throw new BadRequestError(violation);
    }

    const now = new Date();
    const shouldVerifyNow =
      input.verifyEmail === true && existing.emailVerifiedAt === null;

    const updated = await this.identity.updateUserPlatform(userId, {
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.systemRole !== undefined
        ? { systemRole: input.systemRole }
        : {}),
      ...(shouldVerifyNow ? { emailVerifiedAt: now } : {}),
      ...(input.unlock ? { unlock: true } : {}),
    });
    if (!updated) throw new NotFoundError('User not found.');

    if (input.isActive === false) {
      await this.identity.revokeAllSessionsForUser(userId);
    }

    if (shouldVerifyNow) {
      await this.events.emitAsync(IDENTITY_EVENTS.emailVerified, {
        userId: updated.user.id,
        email: updated.user.email,
      } satisfies EmailVerifiedEvent);
    }

    const [dto] = await this.enrichUsers([updated], now);
    return dto;
  }

  async revokeSessions(principal: Principal, userId: string): Promise<void> {
    this.assertPlatformAdmin(principal);
    const existing = await this.identity.findUserById(userId);
    if (!existing) throw new NotFoundError('User not found.');
    await this.identity.revokeAllSessionsForUser(userId);
  }

  private assertPlatformAdmin(principal: Principal): void {
    if (!principal.isPlatformAdmin) {
      throw new ForbiddenError(PLATFORM_USERS_ADMIN_ONLY_MESSAGE);
    }
  }

  private async enrichUsers(
    records: ReadonlyArray<{ user: User; hasPassword: boolean }>,
    now: Date,
  ): Promise<PlatformUserDto[]> {
    if (records.length === 0) return [];
    const userIds = records.map((r) => r.user.id);

    const [memberships, identities] = await Promise.all([
      this.members.listActiveByUserIds(userIds),
      this.identity.listExternalIdentitiesByUserIds(userIds),
    ]);

    const workspaceIds = Array.from(
      new Set(memberships.map((m) => m.workspaceId)),
    );
    const workspaceList =
      workspaceIds.length > 0
        ? await this.workspaces.findByIds(workspaceIds)
        : [];
    const wsById = new Map(
      workspaceList.filter((w) => w.isActive).map((w) => [w.id, w]),
    );

    const workspacesByUser = new Map<string, PlatformUserWorkspaceDto[]>();
    for (const m of memberships) {
      const ws = wsById.get(m.workspaceId);
      if (!ws) continue;
      const list = workspacesByUser.get(m.userId) ?? [];
      list.push({
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        role: m.role,
      });
      workspacesByUser.set(m.userId, list);
    }

    const providersByUser = new Map<string, OAuthProvider[]>();
    for (const ext of identities) {
      const list = providersByUser.get(ext.userId) ?? [];
      if (!list.includes(ext.provider)) list.push(ext.provider);
      providersByUser.set(ext.userId, list);
    }

    return records.map(({ user, hasPassword }) => {
      const userWorkspaces = (workspacesByUser.get(user.id) ?? []).sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      const ownedWorkspaceCount = userWorkspaces.filter(
        (w) => w.role === 'WorkspaceOwner',
      ).length;
      const isLocked =
        user.lockedUntil !== null && user.lockedUntil.getTime() > now.getTime();
      const isAllowlistAdmin = this.identity.isAllowlistAdmin(user.email);

      return {
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: this.storage.resolveUrl(user.avatarUrl),
        systemRole: user.systemRole,
        isPlatformAdmin: this.identity.isPlatformAdmin(user),
        isAllowlistAdmin,
        emailVerified: user.emailVerifiedAt !== null,
        emailVerifiedAt: user.emailVerifiedAt
          ? user.emailVerifiedAt.toISOString()
          : null,
        isActive: user.isActive,
        isLocked,
        lockedUntil: isLocked && user.lockedUntil ? user.lockedUntil.toISOString() : null,
        failedLoginAttempts: user.failedLoginAttempts,
        hasPassword,
        providers: providersByUser.get(user.id) ?? [],
        workspaceCount: userWorkspaces.length,
        ownedWorkspaceCount,
        workspaces: userWorkspaces,
        lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
        createdAt: user.createdAt.toISOString(),
      };
    });
  }
}
