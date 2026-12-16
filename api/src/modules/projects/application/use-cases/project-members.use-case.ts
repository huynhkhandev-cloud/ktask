import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  AddProjectMemberInput,
  ProjectMemberDto,
  UpdateProjectMemberRoleInput,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import { getWorkspaceId } from '../../../../core/context/request-context';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import { IdentityFacade } from '../../../identity';
import { WorkspacesFacade } from '../../../workspaces';
import {
  PROJECT_EVENTS,
  type ProjectMemberEvent,
} from '../../domain/projects.events';
import {
  PROJECT_MEMBER_REPOSITORY,
  PROJECT_REPOSITORY,
  type ProjectMemberRepository,
  type ProjectRepository,
} from '../ports/projects.repositories';
import { ProjectAuthorizationService } from './project-authorization.service';

@Injectable()
export class ProjectMembersUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(PROJECT_MEMBER_REPOSITORY)
    private readonly members: ProjectMemberRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly authz: ProjectAuthorizationService,
    private readonly identity: IdentityFacade,
    private readonly workspaces: WorkspacesFacade,
    private readonly events: EventEmitter2,
  ) {}

  async list(
    actorId: string,
    projectId: string,
    q?: string,
  ): Promise<ProjectMemberDto[]> {
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError('Project not found.');
    await this.authz.ensurePermission(projectId, actorId, 'ProjectRead');

    const rows = await this.members.listByProjectId(projectId);
    const users = await this.identity.findUsersByIds(rows.map((r) => r.userId));
    const userById = new Map(users.map((u) => [u.id, u]));

    const term = q?.trim().toLowerCase();
    const out: ProjectMemberDto[] = [];
    for (const row of rows) {
      const user = userById.get(row.userId);
      if (!user) continue;
      if (
        term &&
        !user.displayName.toLowerCase().includes(term) &&
        !user.email.toLowerCase().includes(term) &&
        !user.username.toLowerCase().includes(term)
      ) {
        continue;
      }
      out.push({
        id: row.id,
        projectId: row.projectId,
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        avatarUrl: this.storage.resolveUrl(user.avatarUrl),
        role: row.role,
        joinedAt: row.joinedAt.toISOString(),
      });
    }
    return out.sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  async add(
    actorId: string,
    projectId: string,
    input: AddProjectMemberInput,
  ): Promise<void> {
    const workspaceId = getWorkspaceId()!;
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError('Project not found.');
    const actorRole = await this.authz.ensurePermission(
      projectId,
      actorId,
      'ProjectMembersManage',
    );

    if (input.role === 'ProjectOwner' && actorRole !== 'ProjectOwner') {
      throw new ForbiddenError('Only a project owner can grant the owner role.');
    }

    const isWsMember = await this.workspaces.isActiveMember(
      workspaceId,
      input.userId,
    );
    if (!isWsMember) {
      throw new NotFoundError('User is not an active member of this workspace.');
    }

    const existing = await this.members.findByProjectAndUser(
      projectId,
      input.userId,
    );
    if (existing) {
      throw new ConflictError('User is already a member.');
    }

    await this.members.create({
      id: uuidv7(),
      projectId,
      userId: input.userId,
      role: input.role,
      joinedAt: new Date(),
    });

    await this.events.emitAsync(PROJECT_EVENTS.memberAdded, {
      workspaceId,
      projectId,
      projectName: project.name,
      userId: input.userId,
      role: input.role,
      actorId,
    } satisfies ProjectMemberEvent);
  }

  async updateRole(
    actorId: string,
    projectId: string,
    targetUserId: string,
    input: UpdateProjectMemberRoleInput,
  ): Promise<void> {
    const workspaceId = getWorkspaceId()!;
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError('Project not found.');
    const actorRole = await this.authz.ensurePermission(
      projectId,
      actorId,
      'ProjectMembersManage',
    );

    const existing = await this.members.findByProjectAndUser(
      projectId,
      targetUserId,
    );
    if (!existing) throw new NotFoundError('Project member not found.');

    if (
      (input.role === 'ProjectOwner' || existing.role === 'ProjectOwner') &&
      actorRole !== 'ProjectOwner'
    ) {
      throw new ForbiddenError('Only a project owner can grant the owner role.');
    }

    await this.members.updateRole(projectId, targetUserId, input.role);

    await this.events.emitAsync(PROJECT_EVENTS.memberRoleChanged, {
      workspaceId,
      projectId,
      projectName: project.name,
      userId: targetUserId,
      role: input.role,
      previousRole: existing.role,
      actorId,
    } satisfies ProjectMemberEvent);
  }

  async remove(
    actorId: string,
    projectId: string,
    targetUserId: string,
  ): Promise<void> {
    const workspaceId = getWorkspaceId()!;
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError('Project not found.');
    const actorRole = await this.authz.ensurePermission(
      projectId,
      actorId,
      'ProjectMembersManage',
    );

    const existing = await this.members.findByProjectAndUser(
      projectId,
      targetUserId,
    );
    if (!existing) throw new NotFoundError('Project member not found.');

    if (existing.role === 'ProjectOwner' && actorRole !== 'ProjectOwner') {
      throw new ForbiddenError('Only a project owner can remove a project owner.');
    }

    await this.members.delete(projectId, targetUserId);

    await this.events.emitAsync(PROJECT_EVENTS.memberRemoved, {
      workspaceId,
      projectId,
      projectName: project.name,
      userId: targetUserId,
      role: existing.role,
      actorId,
    } satisfies ProjectMemberEvent);
  }
}
