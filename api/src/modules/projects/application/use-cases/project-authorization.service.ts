import { Inject, Injectable } from '@nestjs/common';
import {
  allows,
  PERMISSIONS,
  type Permission,
  type ProjectRole,
} from '@ktask/contracts';
import { getWorkspaceRole } from '../../../../core/context/request-context';
import { ForbiddenError } from '../../../../core/errors/app-error';
import {
  PROJECT_MEMBER_REPOSITORY,
  PROJECT_REPOSITORY,
  type ProjectMemberRepository,
  type ProjectRepository,
} from '../ports/projects.repositories';

/**
 * Single source of truth for project-level authorization (docs/03-authorization.md).
 * WorkspaceOwner and WorkspaceAdmin escalate to ProjectOwner for every existing
 * project in the active workspace.
 */
@Injectable()
export class ProjectAuthorizationService {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(PROJECT_MEMBER_REPOSITORY)
    private readonly members: ProjectMemberRepository,
  ) {}

  private isWorkspaceAdminOrOwner(): boolean {
    const wsRole = getWorkspaceRole();
    return wsRole === 'WorkspaceOwner' || wsRole === 'WorkspaceAdmin';
  }

  async getEffectiveRole(
    projectId: string,
    userId: string,
  ): Promise<ProjectRole | null> {
    if (this.isWorkspaceAdminOrOwner()) {
      const exists = await this.projects.existsById(projectId);
      return exists ? 'ProjectOwner' : null;
    }
    const member = await this.members.findByProjectAndUser(projectId, userId);
    return member?.role ?? null;
  }

  async ensurePermission(
    projectId: string,
    userId: string,
    permission: Permission,
  ): Promise<ProjectRole> {
    const role = await this.getEffectiveRole(projectId, userId);
    if (!role) {
      throw new ForbiddenError('You are not a member of this project.');
    }
    if (!allows(role, permission)) {
      throw new ForbiddenError(
        `Your project role (${role}) is not permitted to perform this action.`,
      );
    }
    return role;
  }

  permissionsForRole(role: ProjectRole): Permission[] {
    return PERMISSIONS.filter((perm) => allows(role, perm));
  }

  async getUserProjectIds(userId: string): Promise<string[]> {
    if (this.isWorkspaceAdminOrOwner()) {
      return this.projects.listAllActiveIds();
    }
    const memberships = await this.members.listByUserId(userId);
    return memberships.map((m) => m.projectId);
  }

  async filterAccessibleProjectIds(
    projectIds: readonly string[],
    userId: string,
    permission: Permission = 'ProjectRead',
  ): Promise<string[]> {
    if (projectIds.length === 0) return [];
    if (this.isWorkspaceAdminOrOwner()) {
      const existing = await this.projects.findByIds(projectIds);
      const valid = new Set(existing.map((p) => p.id));
      return projectIds.filter((id) => valid.has(id));
    }
    const memberships = await this.members.listByUserId(userId);
    const allowedIds = new Set(
      memberships
        .filter((m) => allows(m.role, permission))
        .map((m) => m.projectId),
    );
    return projectIds.filter((id) => allowedIds.has(id));
  }
}
