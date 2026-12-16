import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  type CreateWorkspaceInput,
  ERROR_CODES,
  type SelectWorkspaceInput,
  type UserWorkspaceDto,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import type { Env } from '../../../../core/config/env';
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
  WorkspaceAccessDeniedError,
} from '../../../../core/errors/app-error';
import {
  DISTRIBUTED_LOCK,
  type DistributedLock,
} from '../../../../core/ports/distributed-lock';
import type { Principal } from '../../../../core/security/principal';
import { IdentityFacade } from '../../../identity';
import { canCreateWorkspace } from '../../domain/workspace-creation.policy';
import { buildWorkspaceSlug } from '../../domain/workspace-slug.policy';
import {
  WORKSPACE_EVENTS,
  type WorkspaceCreatedEvent,
} from '../../domain/workspaces.events';
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type WorkspaceMemberRepository,
} from '../ports/workspace-member.repository';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepository,
} from '../ports/workspace.repository';

@Injectable()
export class WorkspacesUseCase {
  private readonly maxOwnedWorkspaces: number;

  constructor(
    private readonly identity: IdentityFacade,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: WorkspaceMemberRepository,
    @Inject(DISTRIBUTED_LOCK) private readonly lock: DistributedLock,
    private readonly events: EventEmitter2,
    config: ConfigService<Env, true>,
  ) {
    this.maxOwnedWorkspaces = config.get('MAX_OWNED_WORKSPACES', {
      infer: true,
    });
  }

  async create(
    principal: Principal,
    input: CreateWorkspaceInput,
  ): Promise<UserWorkspaceDto> {
    const name = input.name.trim();
    if (name.length < 2 || name.length > 200) {
      throw new ValidationError([
        {
          field: 'name',
          message: 'Workspace name must be 2 to 200 characters.',
        },
      ]);
    }

    const locked = await this.lock.withLock(
      `workspace-create:${principal.userId}`,
      10_000,
      async () => {
        const memberships = await this.members.listActiveByUserId(
          principal.userId,
        );
        const ownedIds = memberships
          .filter((m) => m.role === 'WorkspaceOwner')
          .map((m) => m.workspaceId);
        const ownedWorkspaces =
          ownedIds.length > 0 ? await this.workspaces.findByIds(ownedIds) : [];
        const ownedCount = ownedWorkspaces.filter((w) => w.isActive).length;

        const decision = canCreateWorkspace(
          principal,
          ownedCount,
          this.maxOwnedWorkspaces,
        );
        if (decision === 'emailNotVerified') {
          throw new ForbiddenError(
            'Verify your email to create a workspace.',
            ERROR_CODES.workspaceEmailNotVerified,
          );
        }
        if (decision === 'limitReached') {
          throw new ForbiddenError(
            `You have reached the limit of ${this.maxOwnedWorkspaces} workspaces.`,
            ERROR_CODES.workspaceLimitReached,
            { limit: this.maxOwnedWorkspaces },
          );
        }

        const baseSlug = buildWorkspaceSlug(name);
        let slug = baseSlug;
        let suffix = 2;
        while (await this.workspaces.existsBySlug(slug)) {
          slug = `${baseSlug}-${suffix}`;
          suffix += 1;
        }

        const now = new Date();
        const workspace = await this.workspaces.create({
          id: uuidv7(),
          name,
          slug,
          createdBy: principal.userId,
        });

        await this.members.create({
          id: uuidv7(),
          workspaceId: workspace.id,
          userId: principal.userId,
          role: 'WorkspaceOwner',
          joinedAt: now,
        });

        await this.identity.updateLastWorkspaceId(
          principal.userId,
          workspace.id,
        );

        return workspace;
      },
    );

    if (!locked.acquired) {
      throw new ConflictError('Another workspace creation is already in progress.');
    }

    const workspace = locked.value;
    await this.events.emitAsync(WORKSPACE_EVENTS.workspaceCreated, {
      workspaceId: workspace.id,
      ownerUserId: principal.userId,
      grantTrial: principal.isPlatformAdmin,
    } satisfies WorkspaceCreatedEvent);

    return {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      role: 'WorkspaceOwner',
    };
  }

  async selectLastWorkspace(
    userId: string,
    input: SelectWorkspaceInput,
  ): Promise<void> {
    const memberships = await this.members.listActiveByUserId(userId);
    const hasAccess = memberships.some(
      (m) => m.workspaceId === input.workspaceId,
    );
    if (!hasAccess) {
      throw new WorkspaceAccessDeniedError();
    }
    await this.identity.updateLastWorkspaceId(userId, input.workspaceId);
  }
}
