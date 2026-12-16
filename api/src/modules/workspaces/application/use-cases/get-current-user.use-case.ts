import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CurrentUserResponse, UserWorkspaceDto } from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import {
  getWorkspaceId,
  getWorkspaceRole,
} from '../../../../core/context/request-context';
import { UnauthorizedError } from '../../../../core/errors/app-error';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import { IdentityFacade } from '../../../identity';
import { canCreateWorkspace } from '../../domain/workspace-creation.policy';
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type WorkspaceMemberRepository,
} from '../ports/workspace-member.repository';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepository,
} from '../ports/workspace.repository';

@Injectable()
export class GetCurrentUserUseCase {
  private readonly maxOwnedWorkspaces: number;

  constructor(
    private readonly identity: IdentityFacade,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: WorkspaceMemberRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    config: ConfigService<Env, true>,
  ) {
    this.maxOwnedWorkspaces = config.get('MAX_OWNED_WORKSPACES', {
      infer: true,
    });
  }

  async execute(userId: string): Promise<CurrentUserResponse> {
    const user = await this.identity.findUserById(userId);
    if (!user || !user.isActive) throw new UnauthorizedError();

    const memberships = await this.members.listActiveByUserId(userId);
    const workspaceIds = memberships.map((m) => m.workspaceId);
    const workspaceList = await this.workspaces.findByIds(workspaceIds);
    const wsById = new Map(
      workspaceList.filter((w) => w.isActive).map((w) => [w.id, w]),
    );

    const userWorkspaces: UserWorkspaceDto[] = [];
    for (const membership of memberships) {
      const ws = wsById.get(membership.workspaceId);
      if (!ws) continue;
      userWorkspaces.push({
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        role: membership.role,
      });
    }
    userWorkspaces.sort((a, b) => a.name.localeCompare(b.name));

    const currentWorkspaceId = getWorkspaceId() ?? null;
    const currentWorkspaceRole =
      getWorkspaceRole() ??
      userWorkspaces.find((w) => w.id === currentWorkspaceId)?.role ??
      null;
    const isPlatformAdmin = this.identity.isPlatformAdmin(user);
    const emailVerified = user.emailVerifiedAt !== null;
    const ownedCount = userWorkspaces.filter(
      (w) => w.role === 'WorkspaceOwner',
    ).length;
    const createDecision = canCreateWorkspace(
      { isPlatformAdmin, emailVerified },
      ownedCount,
      this.maxOwnedWorkspaces,
    );

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      emailVerified,
      displayName: user.displayName,
      avatarUrl: this.storage.resolveUrl(user.avatarUrl),
      systemRole: user.systemRole,
      workspaceRole: currentWorkspaceRole,
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      isActive: user.isActive,
      workspaces: userWorkspaces,
      currentWorkspaceId,
      lastWorkspaceId: user.lastWorkspaceId,
      canCreateWorkspace: createDecision === 'allowed',
      workspaceCreateBlockedReason:
        createDecision === 'allowed' ? null : createDecision,
      maxOwnedWorkspaces: this.maxOwnedWorkspaces,
      isPlatformAdmin,
    };
  }
}
