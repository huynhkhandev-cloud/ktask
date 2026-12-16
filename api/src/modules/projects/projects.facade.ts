import { Inject, Injectable } from '@nestjs/common';
import type {
  Permission,
  ProjectRole,
  WorkflowStatusCategory,
} from '@ktask/contracts';
import {
  LABEL_REPOSITORY,
  type LabelRepository,
  PROJECT_GROUP_REPOSITORY,
  PROJECT_MEMBER_REPOSITORY,
  PROJECT_REPOSITORY,
  type ProjectGroupRepository,
  type ProjectMemberRepository,
  type ProjectRepository,
  WORKFLOW_REPOSITORY,
  type WorkflowRepository,
} from './application/ports/projects.repositories';
import { ProjectAuthorizationService } from './application/use-cases/project-authorization.service';
import type {
  Label,
  Project,
  ProjectGroup,
  WorkflowStatus,
} from './domain/project.entity';

/** Public facade for sibling modules (WorkItems, Planning, Testing, Analytics, etc.). */
@Injectable()
export class ProjectsFacade {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(PROJECT_MEMBER_REPOSITORY)
    private readonly members: ProjectMemberRepository,
    @Inject(WORKFLOW_REPOSITORY) private readonly workflows: WorkflowRepository,
    @Inject(LABEL_REPOSITORY) private readonly labels: LabelRepository,
    @Inject(PROJECT_GROUP_REPOSITORY)
    private readonly groups: ProjectGroupRepository,
    private readonly authz: ProjectAuthorizationService,
  ) {}

  getProjectSummary(projectId: string): Promise<Project | null> {
    return this.projects.findById(projectId);
  }

  getProjectsByIds(projectIds: readonly string[]): Promise<Project[]> {
    return this.projects.findByIds(projectIds);
  }

  listAllProjectIds(): Promise<string[]> {
    return this.projects.listAllActiveIds();
  }

  listProjectsByGroupId(groupId: string): Promise<Project[]> {
    return this.projects.listByGroupId(groupId);
  }

  listProjectGroups(includeArchived = false): Promise<ProjectGroup[]> {
    return this.groups.list(includeArchived);
  }

  getRole(projectId: string, userId: string): Promise<ProjectRole | null> {
    return this.authz.getEffectiveRole(projectId, userId);
  }

  ensurePermission(
    projectId: string,
    userId: string,
    permission: Permission,
  ): Promise<ProjectRole> {
    return this.authz.ensurePermission(projectId, userId, permission);
  }

  getUserProjectIds(userId: string): Promise<string[]> {
    return this.authz.getUserProjectIds(userId);
  }

  filterAccessibleProjectIds(
    projectIds: readonly string[],
    userId: string,
    permission: Permission = 'ProjectRead',
  ): Promise<string[]> {
    return this.authz.filterAccessibleProjectIds(
      projectIds,
      userId,
      permission,
    );
  }

  async getProjectMemberIds(projectId: string): Promise<string[]> {
    const members = await this.members.listByProjectId(projectId);
    return members.map((m) => m.userId);
  }

  async getProjectOwnerIds(projectId: string): Promise<string[]> {
    const members = await this.members.listByProjectId(projectId);
    return members
      .filter((m) => m.role === 'ProjectOwner' || m.role === 'ProjectManager')
      .map((m) => m.userId);
  }

  async getStatuses(projectId: string): Promise<WorkflowStatus[]> {
    const wf = await this.workflows.findDefaultByProjectId(projectId);
    return wf ? [...wf.statuses].sort((a, b) => a.order - b.order) : [];
  }

  async getStatusIdsByCategory(
    projectId: string,
    category: WorkflowStatusCategory,
  ): Promise<string[]> {
    const statuses = await this.getStatuses(projectId);
    return statuses.filter((s) => s.category === category).map((s) => s.id);
  }

  async getStatusCategoriesForProjects(
    projectIds: readonly string[],
  ): Promise<Map<string, WorkflowStatusCategory>> {
    const workflows = await this.workflows.listByProjectIds(projectIds);
    const map = new Map<string, WorkflowStatusCategory>();
    for (const wf of workflows) {
      for (const s of wf.statuses) {
        map.set(s.id, s.category);
      }
    }
    return map;
  }

  getLabels(projectId: string): Promise<Label[]> {
    return this.labels.listByProjectId(projectId);
  }
}
