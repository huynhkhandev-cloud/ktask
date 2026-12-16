import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateProjectGroupInput,
  ProjectGroupDto,
  UpdateProjectGroupInput,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import {
  getWorkspaceId,
  getWorkspaceRole,
} from '../../../../core/context/request-context';
import { ForbiddenError, NotFoundError } from '../../../../core/errors/app-error';
import {
  PROJECT_GROUP_REPOSITORY,
  PROJECT_REPOSITORY,
  type ProjectGroupRepository,
  type ProjectRepository,
} from '../ports/projects.repositories';

@Injectable()
export class ProjectGroupsUseCase {
  constructor(
    @Inject(PROJECT_GROUP_REPOSITORY)
    private readonly groups: ProjectGroupRepository,
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
  ) {}

  private ensureWorkspaceAdmin(): void {
    const role = getWorkspaceRole();
    if (
      !getWorkspaceId() ||
      (role !== 'WorkspaceOwner' && role !== 'WorkspaceAdmin')
    ) {
      throw new ForbiddenError(
        'Only workspace administrators can manage project groups.',
      );
    }
  }

  async list(includeArchived: boolean): Promise<ProjectGroupDto[]> {
    if (!getWorkspaceId()) return [];
    const groups = await this.groups.list(includeArchived);
    const counts = await this.projects.countByGroupIds(groups.map((g) => g.id));
    return groups.map((g) => ({
      id: g.id,
      code: g.code,
      name: g.name,
      description: g.description,
      color: g.color,
      status: g.status,
      projectCount: counts.get(g.id) ?? 0,
    }));
  }

  async getById(id: string): Promise<ProjectGroupDto> {
    const group = await this.groups.findById(id);
    if (!group) throw new NotFoundError('Project group not found.');
    const counts = await this.projects.countByGroupIds([group.id]);
    return {
      id: group.id,
      code: group.code,
      name: group.name,
      description: group.description,
      color: group.color,
      status: group.status,
      projectCount: counts.get(group.id) ?? 0,
    };
  }

  async create(
    actorId: string,
    input: CreateProjectGroupInput,
  ): Promise<ProjectGroupDto> {
    this.ensureWorkspaceAdmin();
    const created = await this.groups.create({
      id: uuidv7(),
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      description: input.description?.trim() || null,
      color: input.color,
      actorId,
    });
    return {
      id: created.id,
      code: created.code,
      name: created.name,
      description: created.description,
      color: created.color,
      status: created.status,
      projectCount: 0,
    };
  }

  async update(
    actorId: string,
    id: string,
    input: UpdateProjectGroupInput,
  ): Promise<ProjectGroupDto> {
    this.ensureWorkspaceAdmin();
    const updated = await this.groups.update(id, {
      code: input.code?.trim().toUpperCase(),
      name: input.name?.trim(),
      description: input.description,
      color: input.color,
      status: input.status,
      actorId,
    });
    if (!updated) throw new NotFoundError('Project group not found.');
    const counts = await this.projects.countByGroupIds([updated.id]);
    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      description: updated.description,
      color: updated.color,
      status: updated.status,
      projectCount: counts.get(updated.id) ?? 0,
    };
  }

  async delete(actorId: string, id: string): Promise<void> {
    this.ensureWorkspaceAdmin();
    const deleted = await this.groups.softDelete(id, actorId, new Date());
    if (!deleted) throw new NotFoundError('Project group not found.');
    await this.projects.detachGroup(id);
  }
}
