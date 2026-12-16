import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  AddMemberInput,
  ListUsersQuery,
  PagedUsersResponse,
  UpdateMemberRoleInput,
  UserProfileResponse,
  WorkspaceMemberDto,
} from '@ktask/contracts';
import {
  getWorkspaceId,
  getWorkspaceRole,
} from '../../../../core/context/request-context';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import { IdentityFacade } from '../../../identity';
import { seatLimitKindFor } from '../../domain/seat-accounting.policy';
import { isWorkspaceAdminOrOwner } from '../../domain/workspace.entity';
import {
  WORKSPACE_EVENTS,
  type WorkspaceMemberRemovedEvent,
} from '../../domain/workspaces.events';
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type WorkspaceMemberRepository,
} from '../ports/workspace-member.repository';

@Injectable()
export class MembersUseCase {
  constructor(
    private readonly identity: IdentityFacade,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: WorkspaceMemberRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly events: EventEmitter2,
  ) {}

  private requireWorkspaceId(): string {
    const workspaceId = getWorkspaceId();
    if (!workspaceId) {
      throw new ForbiddenError('No active workspace selected.');
    }
    return workspaceId;
  }

  private ensureAdminOrOwner(): string {
    const workspaceId = this.requireWorkspaceId();
    if (!isWorkspaceAdminOrOwner(getWorkspaceRole())) {
      throw new ForbiddenError(
        'Only workspace administrators can manage members.',
      );
    }
    return workspaceId;
  }

  async listUsers(query: ListUsersQuery): Promise<PagedUsersResponse> {
    const workspaceId = getWorkspaceId();
    if (!workspaceId) {
      return { items: [], total: 0, page: query.page, pageSize: query.pageSize };
    }

    const allMemberships = await this.members.listByWorkspaceId(workspaceId, {
      activeOnly: false,
    });
    const isAdmin = isWorkspaceAdminOrOwner(getWorkspaceRole());

    // Never expose accounts outside this workspace. When excludeMembers=true,
    // only admins see former (inactive) workspace members who can be re-added.
    let targetUserIds: string[];
    if (query.excludeMembers) {
      if (!isAdmin) {
        return {
          items: [],
          total: 0,
          page: query.page,
          pageSize: query.pageSize,
        };
      }
      targetUserIds = allMemberships
        .filter((m) => !m.isActive)
        .map((m) => m.userId);
    } else {
      targetUserIds = allMemberships
        .filter((m) => m.isActive)
        .map((m) => m.userId);
    }

    const result = await this.identity.searchUsersByIds({
      userIds: targetUserIds,
      search: query.search,
      page: query.page,
      pageSize: query.pageSize,
    });

    return {
      items: result.items.map((user) => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        avatarUrl: this.storage.resolveUrl(user.avatarUrl),
      })),
      total: result.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getUserProfile(userId: string): Promise<UserProfileResponse> {
    const workspaceId = getWorkspaceId();
    if (!workspaceId) throw new NotFoundError('User not found.');

    const membership = await this.members.findByWorkspaceAndUser(
      workspaceId,
      userId,
    );
    if (!membership || !membership.isActive) {
      throw new NotFoundError('User not found.');
    }

    const user = await this.identity.findUserById(userId);
    if (!user || !user.isActive) {
      throw new NotFoundError('User not found.');
    }

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      avatarUrl: this.storage.resolveUrl(user.avatarUrl),
      workspaceRole: membership.role,
      joinedAt: membership.joinedAt.toISOString(),
      isActive: user.isActive,
    };
  }

  async listMembers(): Promise<WorkspaceMemberDto[]> {
    const workspaceId = getWorkspaceId();
    if (!workspaceId) return [];

    const activeMembers = await this.members.listByWorkspaceId(workspaceId, {
      activeOnly: true,
    });
    const users = await this.identity.findUsersByIds(
      activeMembers.map((m) => m.userId),
    );
    const userById = new Map(users.map((u) => [u.id, u]));

    const result: WorkspaceMemberDto[] = [];
    for (const member of activeMembers) {
      const user = userById.get(member.userId);
      if (!user) continue;
      result.push({
        id: member.id,
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        avatarUrl: this.storage.resolveUrl(user.avatarUrl),
        role: member.role,
        joinedAt: member.joinedAt.toISOString(),
      });
    }
    return result.sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  async addMember(input: AddMemberInput): Promise<WorkspaceMemberDto> {
    const workspaceId = this.ensureAdminOrOwner();

    const existing = await this.members.findByWorkspaceAndUser(
      workspaceId,
      input.userId,
    );
    if (!existing) {
      throw new ForbiddenError(
        'Only users already known to this workspace can be added directly. Invite new users by email.',
      );
    }
    if (existing.isActive) {
      throw new ConflictError('User is already an active member of this workspace.');
    }

    const user = await this.identity.findUserById(input.userId);
    if (!user || !user.isActive) {
      throw new NotFoundError('User not found.');
    }

    await this.entitlements.ensureCanAdd(seatLimitKindFor(input.role), 1);

    const reactivated = await this.members.reactivate(
      workspaceId,
      input.userId,
      input.role,
    );
    if (!reactivated) throw new NotFoundError('Membership not found.');

    return {
      id: reactivated.id,
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      avatarUrl: this.storage.resolveUrl(user.avatarUrl),
      role: reactivated.role,
      joinedAt: reactivated.joinedAt.toISOString(),
    };
  }

  async updateRole(
    memberId: string,
    input: UpdateMemberRoleInput,
  ): Promise<WorkspaceMemberDto> {
    const workspaceId = this.ensureAdminOrOwner();

    const member = await this.members.findByIdInWorkspace(
      workspaceId,
      memberId,
    );
    if (!member || !member.isActive) {
      throw new NotFoundError('Member not found.');
    }
    if (member.role === 'WorkspaceOwner') {
      throw new ForbiddenError('The workspace owner role cannot be changed.');
    }

    const beforeKind = seatLimitKindFor(member.role);
    const afterKind = seatLimitKindFor(input.role);
    if (beforeKind !== afterKind) {
      await this.entitlements.ensureCanAdd(afterKind, 1);
    }

    const updated = await this.members.updateRole(
      workspaceId,
      memberId,
      input.role,
    );
    if (!updated) throw new NotFoundError('Member not found.');

    const user = await this.identity.findUserById(updated.userId);
    if (!user) throw new NotFoundError('User not found.');

    return {
      id: updated.id,
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      avatarUrl: this.storage.resolveUrl(user.avatarUrl),
      role: updated.role,
      joinedAt: updated.joinedAt.toISOString(),
    };
  }

  async removeMember(actorUserId: string, memberId: string): Promise<void> {
    const workspaceId = this.ensureAdminOrOwner();

    const member = await this.members.findByIdInWorkspace(
      workspaceId,
      memberId,
    );
    if (!member || !member.isActive) {
      throw new NotFoundError('Member not found.');
    }
    if (member.role === 'WorkspaceOwner') {
      throw new ForbiddenError('The workspace owner cannot be removed.');
    }
    if (member.userId === actorUserId) {
      throw new ForbiddenError(
        'You cannot remove yourself from the workspace.',
      );
    }

    await this.members.deactivate(workspaceId, memberId);

    const user = await this.identity.findUserById(member.userId);
    if (user?.lastWorkspaceId === workspaceId) {
      await this.identity.updateLastWorkspaceId(member.userId, null);
    }

    await this.events.emitAsync(WORKSPACE_EVENTS.memberRemoved, {
      workspaceId,
      userId: member.userId,
    } satisfies WorkspaceMemberRemovedEvent);
  }
}
