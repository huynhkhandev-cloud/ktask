import type {
  ProjectGroupStatus,
  ProjectRole,
  ProjectSettings,
  ProjectStatus,
  ProjectType,
  WorkflowStatusCategory,
} from '@ktask/contracts';
import type {
  Label,
  Project,
  ProjectGroup,
  ProjectMember,
  Workflow,
  WorkflowStatus,
} from '../../domain/project.entity';

export interface ProjectRepository {
  findById(id: string): Promise<Project | null>;
  findByIds(ids: readonly string[]): Promise<Project[]>;
  existsById(id: string): Promise<boolean>;
  existsByKeyIncludingDeleted(key: string): Promise<boolean>;
  list(options: {
    allowedIds?: readonly string[] | null;
    includeArchived: boolean;
    status?: ProjectStatus | null;
    page: number;
    pageSize: number;
  }): Promise<{ items: Project[]; total: number }>;
  listAllActiveIds(): Promise<string[]>;
  listByGroupId(groupId: string): Promise<Project[]>;
  countByGroupIds(groupIds: readonly string[]): Promise<Map<string, number>>;
  create(input: {
    id: string;
    key: string;
    name: string;
    description: string | null;
    color: string;
    type: ProjectType;
    ownerId: string;
    projectGroupId: string | null;
    startDate: Date | null;
    endDate: Date | null;
    settings: ProjectSettings;
    definitionOfDone: string | null;
    actorId: string;
  }): Promise<Project>;
  update(
    id: string,
    patch: {
      name?: string;
      description?: string | null;
      color?: string;
      iconUrl?: string | null;
      type?: ProjectType;
      status?: ProjectStatus;
      projectGroupId?: string | null;
      startDate?: Date | null;
      endDate?: Date | null;
      settings?: ProjectSettings;
      definitionOfDone?: string | null;
      actorId: string;
    },
  ): Promise<Project | null>;
  detachGroup(groupId: string): Promise<void>;
  softDelete(id: string, actorId: string, at: Date): Promise<boolean>;
}

export interface ProjectMemberRepository {
  findByProjectAndUser(
    projectId: string,
    userId: string,
  ): Promise<ProjectMember | null>;
  listByProjectId(projectId: string): Promise<ProjectMember[]>;
  listByUserId(userId: string): Promise<ProjectMember[]>;
  create(input: {
    id: string;
    projectId: string;
    userId: string;
    role: ProjectRole;
    joinedAt: Date;
  }): Promise<ProjectMember>;
  updateRole(
    projectId: string,
    userId: string,
    role: ProjectRole,
  ): Promise<ProjectMember | null>;
  delete(projectId: string, userId: string): Promise<boolean>;
  deleteAllForUserInWorkspace(userId: string): Promise<void>;
}

export interface WorkflowRepository {
  listByProjectId(projectId: string): Promise<Workflow[]>;
  findDefaultByProjectId(projectId: string): Promise<Workflow | null>;
  findById(workflowId: string): Promise<Workflow | null>;
  findByStatusId(statusId: string): Promise<Workflow | null>;
  listByProjectIds(projectIds: readonly string[]): Promise<Workflow[]>;
  create(input: {
    id: string;
    projectId: string;
    name: string;
    isDefault: boolean;
    statuses: readonly WorkflowStatus[];
  }): Promise<Workflow>;
  updateStatuses(
    workflowId: string,
    statuses: readonly WorkflowStatus[],
  ): Promise<Workflow | null>;
}

export interface LabelRepository {
  listByProjectId(projectId: string): Promise<Label[]>;
  findById(projectId: string, labelId: string): Promise<Label | null>;
  create(input: {
    id: string;
    projectId: string;
    name: string;
    color: string;
  }): Promise<Label>;
  update(
    projectId: string,
    labelId: string,
    patch: { name?: string; color?: string },
  ): Promise<Label | null>;
  delete(projectId: string, labelId: string): Promise<boolean>;
}

export interface ProjectGroupRepository {
  list(includeArchived: boolean): Promise<ProjectGroup[]>;
  findById(id: string): Promise<ProjectGroup | null>;
  create(input: {
    id: string;
    code: string;
    name: string;
    description: string | null;
    color: string;
    actorId: string;
  }): Promise<ProjectGroup>;
  update(
    id: string,
    patch: {
      code?: string;
      name?: string;
      description?: string | null;
      color?: string;
      status?: ProjectGroupStatus;
      actorId: string;
    },
  ): Promise<ProjectGroup | null>;
  softDelete(id: string, actorId: string, at: Date): Promise<boolean>;
}

export const PROJECT_REPOSITORY = Symbol('ProjectRepository');
export const PROJECT_MEMBER_REPOSITORY = Symbol('ProjectMemberRepository');
export const WORKFLOW_REPOSITORY = Symbol('WorkflowRepository');
export const LABEL_REPOSITORY = Symbol('LabelRepository');
export const PROJECT_GROUP_REPOSITORY = Symbol('ProjectGroupRepository');

export type { WorkflowStatusCategory };
