import { extname } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  type AssignProjectGroupInput,
  type CreateProjectInput,
  type ListProjectsQuery,
  type PagedProjectsResponse,
  PROJECT_STATUSES,
  type ProjectDto,
  type ProjectRole,
  type ProjectStatus,
  type UpdateProjectInput,
  type WorkflowDto,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import {
  getWorkspaceId,
  getWorkspaceRole,
} from '../../../../core/context/request-context';
import {
  AppError,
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
import { ProjectGuardRegistry } from '../../../../core/ports/project-guards';
import {
  defaultProjectSettings,
  defaultWorkflowStatusTemplates,
  type Project,
  type Workflow,
} from '../../domain/project.entity';
import {
  PROJECT_EVENTS,
  type ProjectChangedEvent,
} from '../../domain/projects.events';
import {
  PROJECT_GROUP_REPOSITORY,
  PROJECT_MEMBER_REPOSITORY,
  PROJECT_REPOSITORY,
  type ProjectGroupRepository,
  type ProjectMemberRepository,
  type ProjectRepository,
  WORKFLOW_REPOSITORY,
  type WorkflowRepository,
} from '../ports/projects.repositories';
import { ProjectAuthorizationService } from './project-authorization.service';

const ALLOWED_ICON_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_ICON_BYTES = 2 * 1024 * 1024;
const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function parseStatusFilter(raw?: string): {
  includeArchived: boolean;
  status: ProjectStatus | null;
} {
  if (!raw || !raw.trim()) return { includeArchived: false, status: null };
  const trimmed = raw.trim();
  if (trimmed.toLowerCase() === 'all') {
    return { includeArchived: true, status: null };
  }
  const match = PROJECT_STATUSES.find(
    (s) => s.toLowerCase() === trimmed.toLowerCase(),
  );
  if (!match) {
    throw new AppError(`Unknown project status '${raw}'.`, 400);
  }
  return { includeArchived: true, status: match };
}

function toWorkflowDto(wf: Workflow): WorkflowDto {
  return {
    id: wf.id,
    projectId: wf.projectId,
    name: wf.name,
    isDefault: wf.isDefault,
    statuses: [...wf.statuses]
      .sort((a, b) => a.order - b.order)
      .map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        order: s.order,
        category: s.category,
        wipLimit: s.wipLimit,
      })),
  };
}

@Injectable()
export class ProjectsUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(PROJECT_MEMBER_REPOSITORY)
    private readonly members: ProjectMemberRepository,
    @Inject(WORKFLOW_REPOSITORY) private readonly workflows: WorkflowRepository,
    @Inject(PROJECT_GROUP_REPOSITORY)
    private readonly groups: ProjectGroupRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly authz: ProjectAuthorizationService,
    private readonly guards: ProjectGuardRegistry,
    private readonly events: EventEmitter2,
  ) {}

  private isWorkspaceAdmin(): boolean {
    const role = getWorkspaceRole();
    return role === 'WorkspaceOwner' || role === 'WorkspaceAdmin';
  }

  private resolveIconUrl(iconUrl: string | null): string | null {
    if (!iconUrl) return null;
    if (/^https?:\/\//i.test(iconUrl)) return iconUrl;
    return `/api/projects/files/${iconUrl}`;
  }

  private toDto(
    project: Project,
    myRole: ProjectRole | null,
    includePermissions: boolean,
    defaultWorkflow?: Workflow | null,
  ): ProjectDto {
    return {
      id: project.id,
      key: project.key,
      name: project.name,
      description: project.description,
      iconUrl: this.resolveIconUrl(project.iconUrl),
      color: project.color,
      type: project.type,
      status: project.status,
      ownerId: project.ownerId,
      projectGroupId: project.projectGroupId,
      startDate: project.startDate ? project.startDate.toISOString() : null,
      endDate: project.endDate ? project.endDate.toISOString() : null,
      settings: project.settings,
      definitionOfDone: project.definitionOfDone,
      myRole,
      ...(includePermissions
        ? {
            myPermissions: myRole ? this.authz.permissionsForRole(myRole) : [],
            defaultWorkflow: defaultWorkflow
              ? toWorkflowDto(defaultWorkflow)
              : null,
          }
        : {}),
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    };
  }

  async list(
    userId: string,
    query: ListProjectsQuery,
  ): Promise<PagedProjectsResponse> {
    if (!getWorkspaceId()) {
      return { items: [], total: 0, page: query.page, pageSize: query.pageSize };
    }
    const { includeArchived, status } = parseStatusFilter(query.status);
    const isWsAdmin = this.isWorkspaceAdmin();

    let allowedIds: string[] | null = null;
    const roleByProject = new Map<string, ProjectRole>();
    if (!isWsAdmin) {
      const memberships = await this.members.listByUserId(userId);
      allowedIds = memberships.map((m) => m.projectId);
      for (const m of memberships) roleByProject.set(m.projectId, m.role);
    }

    const result = await this.projects.list({
      allowedIds,
      includeArchived,
      status,
      page: query.page,
      pageSize: query.pageSize,
    });

    return {
      items: result.items.map((p) =>
        this.toDto(
          p,
          isWsAdmin ? 'ProjectOwner' : (roleByProject.get(p.id) ?? null),
          false,
        ),
      ),
      total: result.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getById(userId: string, projectId: string): Promise<ProjectDto> {
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError('Project not found.');
    const role = await this.authz.ensurePermission(
      projectId,
      userId,
      'ProjectRead',
    );
    const wf = await this.workflows.findDefaultByProjectId(projectId);
    return this.toDto(project, role, true, wf);
  }

  async create(userId: string, input: CreateProjectInput): Promise<ProjectDto> {
    const workspaceId = getWorkspaceId();
    if (!workspaceId || !this.isWorkspaceAdmin()) {
      throw new ForbiddenError(
        'Only workspace administrators can create projects.',
      );
    }
    await this.entitlements.ensureCanAdd('Projects', 1);

    const key = input.key.trim().toUpperCase();
    if (await this.projects.existsByKeyIncludingDeleted(key)) {
      throw new ConflictError(
        `The key '${key}' is already taken (it may belong to a deleted project; keys are permanently reserved in this workspace).`,
      );
    }

    if (input.projectGroupId) {
      const group = await this.groups.findById(input.projectGroupId);
      if (!group) throw new NotFoundError('Project group not found.');
    }

    const projectId = uuidv7();
    const project = await this.projects.create({
      id: projectId,
      key,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      color: input.color ?? '#FF4B0B',
      type: input.type,
      ownerId: userId,
      projectGroupId: input.projectGroupId ?? null,
      startDate: input.startDate ? new Date(input.startDate) : null,
      endDate: input.endDate ? new Date(input.endDate) : null,
      settings: defaultProjectSettings(input.type),
      definitionOfDone: input.definitionOfDone?.trim() || null,
      actorId: userId,
    });

    await this.members.create({
      id: uuidv7(),
      projectId,
      userId,
      role: 'ProjectOwner',
      joinedAt: new Date(),
    });

    const wf = await this.workflows.create({
      id: uuidv7(),
      projectId,
      name: 'Default',
      isDefault: true,
      statuses: defaultWorkflowStatusTemplates().map((tpl) => ({
        id: uuidv7(),
        name: tpl.name,
        color: tpl.color,
        order: tpl.order,
        category: tpl.category,
        wipLimit: null,
      })),
    });

    await this.events.emitAsync(PROJECT_EVENTS.created, {
      workspaceId,
      projectId: project.id,
      projectName: project.name,
      actorId: userId,
    } satisfies ProjectChangedEvent);

    return this.toDto(project, 'ProjectOwner', true, wf);
  }

  async update(
    userId: string,
    projectId: string,
    input: UpdateProjectInput,
  ): Promise<ProjectDto> {
    const workspaceId = getWorkspaceId()!;
    const existing = await this.projects.findById(projectId);
    if (!existing) throw new NotFoundError('Project not found.');
    const role = await this.authz.ensurePermission(
      projectId,
      userId,
      'ProjectSettings',
    );

    if (input.type === 'Kanban' && existing.type !== 'Kanban') {
      const hasSprints =
        await this.guards.hasActiveOrPlanningSprints(projectId);
      if (hasSprints) {
        throw new ConflictError(
          'Cannot switch to Kanban while sprints are in Planning or Active status. Close them first.',
        );
      }
    }

    const nextSettings = input.settings
      ? { ...existing.settings, ...input.settings }
      : input.type && input.type !== existing.type
        ? defaultProjectSettings(input.type)
        : undefined;

    const updated = await this.projects.update(projectId, {
      name: input.name,
      description: input.description,
      color: input.color,
      type: input.type,
      status: input.status,
      settings: nextSettings,
      startDate:
        input.startDate === undefined
          ? undefined
          : input.startDate
            ? new Date(input.startDate)
            : null,
      endDate:
        input.endDate === undefined
          ? undefined
          : input.endDate
            ? new Date(input.endDate)
            : null,
      definitionOfDone: input.definitionOfDone,
      actorId: userId,
    });
    if (!updated) throw new NotFoundError('Project not found.');

    const changes: Array<{
      field: string;
      oldValue: string | null;
      newValue: string | null;
    }> = [];
    if (existing.name !== updated.name) {
      changes.push({
        field: 'Name',
        oldValue: existing.name,
        newValue: updated.name,
      });
    }
    if (existing.type !== updated.type) {
      changes.push({
        field: 'Type',
        oldValue: existing.type,
        newValue: updated.type,
      });
    }
    if (existing.status !== updated.status) {
      changes.push({
        field: 'Status',
        oldValue: existing.status,
        newValue: updated.status,
      });
    }

    await this.events.emitAsync(PROJECT_EVENTS.updated, {
      workspaceId,
      projectId: updated.id,
      projectName: updated.name,
      actorId: userId,
      changes,
    } satisfies ProjectChangedEvent);

    const wf = await this.workflows.findDefaultByProjectId(projectId);
    return this.toDto(updated, role, true, wf);
  }

  async delete(userId: string, projectId: string): Promise<void> {
    const workspaceId = getWorkspaceId()!;
    const existing = await this.projects.findById(projectId);
    if (!existing) throw new NotFoundError('Project not found.');
    await this.authz.ensurePermission(projectId, userId, 'ProjectAdmin');

    await this.projects.softDelete(projectId, userId, new Date());
    await this.events.emitAsync(PROJECT_EVENTS.deleted, {
      workspaceId,
      projectId: existing.id,
      projectName: existing.name,
      actorId: userId,
    } satisfies ProjectChangedEvent);
  }

  async assignGroup(
    userId: string,
    projectId: string,
    input: AssignProjectGroupInput,
  ): Promise<void> {
    if (!getWorkspaceId() || !this.isWorkspaceAdmin()) {
      throw new ForbiddenError(
        'Only workspace administrators can assign project groups.',
      );
    }
    const existing = await this.projects.findById(projectId);
    if (!existing) throw new NotFoundError('Project not found.');

    if (input.projectGroupId) {
      const group = await this.groups.findById(input.projectGroupId);
      if (!group) throw new NotFoundError('Project group not found.');
    }

    await this.projects.update(projectId, {
      projectGroupId: input.projectGroupId,
      actorId: userId,
    });
  }

  async uploadIcon(
    userId: string,
    projectId: string,
    file:
      | {
          buffer: Buffer;
          mimetype: string;
          originalname: string;
          size: number;
        }
      | undefined,
  ): Promise<ProjectDto> {
    const existing = await this.projects.findById(projectId);
    if (!existing) throw new NotFoundError('Project not found.');
    const role = await this.authz.ensurePermission(
      projectId,
      userId,
      'ProjectSettings',
    );

    if (!file) throw new AppError('Icon image file is required.', 400);
    if (!ALLOWED_ICON_TYPES.has(file.mimetype)) {
      throw new AppError('Only JPEG, PNG, or WebP images are allowed.', 400);
    }
    if (file.size > MAX_ICON_BYTES) {
      throw new AppError('File size must be under 2 MB.', 400);
    }

    const ext =
      EXT_BY_MIME[file.mimetype] ??
      (extname(file.originalname).toLowerCase() || '.png');
    const key = `project-icons/${projectId}/${uuidv7()}${ext}`;
    const stored = await this.storage.put({
      key,
      body: file.buffer,
      contentType: file.mimetype,
    });

    const updated = await this.projects.update(projectId, {
      iconUrl: stored.key,
      actorId: userId,
    });
    if (!updated) throw new NotFoundError('Project not found.');

    if (existing.iconUrl?.startsWith('project-icons/')) {
      await this.storage.delete(existing.iconUrl).catch(() => undefined);
    }

    const wf = await this.workflows.findDefaultByProjectId(projectId);
    return this.toDto(updated, role, true, wf);
  }
}
