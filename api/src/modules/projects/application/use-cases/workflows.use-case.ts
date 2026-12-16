import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateWorkflowStatusInput,
  ReorderWorkflowStatusesInput,
  UpdateWipLimitInput,
  UpdateWorkflowStatusInput,
  WorkflowDto,
  WorkflowStatusDto,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import { ConflictError, NotFoundError } from '../../../../core/errors/app-error';
import { ProjectGuardRegistry } from '../../../../core/ports/project-guards';
import type { Workflow, WorkflowStatus } from '../../domain/project.entity';
import {
  WORKFLOW_REPOSITORY,
  type WorkflowRepository,
} from '../ports/projects.repositories';
import { ProjectAuthorizationService } from './project-authorization.service';

function toStatusDto(s: WorkflowStatus): WorkflowStatusDto {
  return {
    id: s.id,
    name: s.name,
    color: s.color,
    order: s.order,
    category: s.category,
    wipLimit: s.wipLimit,
  };
}

function toWorkflowDto(wf: Workflow): WorkflowDto {
  return {
    id: wf.id,
    projectId: wf.projectId,
    name: wf.name,
    isDefault: wf.isDefault,
    statuses: [...wf.statuses]
      .sort((a, b) => a.order - b.order)
      .map(toStatusDto),
  };
}

@Injectable()
export class WorkflowsUseCase {
  constructor(
    @Inject(WORKFLOW_REPOSITORY) private readonly workflows: WorkflowRepository,
    private readonly authz: ProjectAuthorizationService,
    private readonly guards: ProjectGuardRegistry,
  ) {}

  async list(userId: string, projectId: string): Promise<WorkflowDto[]> {
    await this.authz.ensurePermission(projectId, userId, 'ProjectRead');
    const list = await this.workflows.listByProjectId(projectId);
    return list.map(toWorkflowDto);
  }

  async addStatus(
    userId: string,
    projectId: string,
    workflowId: string,
    input: CreateWorkflowStatusInput,
  ): Promise<WorkflowStatusDto> {
    await this.authz.ensurePermission(projectId, userId, 'WorkflowConfig');
    const wf = await this.workflows.findById(workflowId);
    if (!wf || wf.projectId !== projectId) {
      throw new NotFoundError('Workflow not found.');
    }

    const nextOrder =
      wf.statuses.length > 0
        ? Math.max(...wf.statuses.map((s) => s.order)) + 1
        : 0;
    const status: WorkflowStatus = {
      id: uuidv7(),
      name: input.name.trim(),
      color: input.color,
      order: nextOrder,
      category: input.category,
      wipLimit: input.wipLimit ?? null,
    };

    await this.workflows.updateStatuses(workflowId, [...wf.statuses, status]);
    return toStatusDto(status);
  }

  async updateStatus(
    userId: string,
    projectId: string,
    statusId: string,
    input: UpdateWorkflowStatusInput,
  ): Promise<WorkflowStatusDto> {
    await this.authz.ensurePermission(projectId, userId, 'WorkflowConfig');
    const wf = await this.workflows.findByStatusId(statusId);
    if (!wf || wf.projectId !== projectId) {
      throw new NotFoundError('Workflow status not found.');
    }

    let updatedStatus: WorkflowStatus | null = null;
    const nextStatuses = wf.statuses.map((s) => {
      if (s.id !== statusId) return s;
      updatedStatus = {
        ...s,
        name: input.name?.trim() ?? s.name,
        color: input.color ?? s.color,
        category: input.category ?? s.category,
      };
      return updatedStatus;
    });
    if (!updatedStatus) throw new NotFoundError('Workflow status not found.');

    await this.workflows.updateStatuses(wf.id, nextStatuses);
    return toStatusDto(updatedStatus);
  }

  async deleteStatus(
    userId: string,
    projectId: string,
    statusId: string,
  ): Promise<void> {
    await this.authz.ensurePermission(projectId, userId, 'WorkflowConfig');
    const wf = await this.workflows.findByStatusId(statusId);
    if (!wf || wf.projectId !== projectId) {
      throw new NotFoundError('Workflow status not found.');
    }
    if (wf.statuses.length <= 1) {
      throw new ConflictError('A workflow must keep at least one status.');
    }

    if (await this.guards.hasWorkItemsInStatus(projectId, statusId)) {
      throw new ConflictError(
        'Cannot delete a status that has work items assigned to it.',
      );
    }

    const next = wf.statuses
      .filter((s) => s.id !== statusId)
      .sort((a, b) => a.order - b.order)
      .map((s, idx) => ({ ...s, order: idx }));

    await this.workflows.updateStatuses(wf.id, next);
  }

  async reorder(
    userId: string,
    projectId: string,
    workflowId: string,
    input: ReorderWorkflowStatusesInput,
  ): Promise<void> {
    await this.authz.ensurePermission(projectId, userId, 'WorkflowConfig');
    const wf = await this.workflows.findById(workflowId);
    if (!wf || wf.projectId !== projectId) {
      throw new NotFoundError('Workflow not found.');
    }

    const byId = new Map(wf.statuses.map((s) => [s.id, s]));
    const seen = new Set<string>();
    const ordered: WorkflowStatus[] = [];
    for (const id of input.orderedStatusIds) {
      const found = byId.get(id);
      if (found && !seen.has(id)) {
        seen.add(id);
        ordered.push({ ...found, order: ordered.length });
      }
    }
    for (const s of wf.statuses) {
      if (!seen.has(s.id)) {
        ordered.push({ ...s, order: ordered.length });
      }
    }
    await this.workflows.updateStatuses(wf.id, ordered);
  }

  async updateWipLimit(
    userId: string,
    projectId: string,
    statusId: string,
    input: UpdateWipLimitInput,
  ): Promise<void> {
    await this.authz.ensurePermission(projectId, userId, 'WorkflowConfig');
    const wf = await this.workflows.findByStatusId(statusId);
    if (!wf || wf.projectId !== projectId) {
      throw new NotFoundError('Workflow status not found.');
    }

    const next = wf.statuses.map((s) =>
      s.id === statusId ? { ...s, wipLimit: input.wipLimit } : s,
    );
    await this.workflows.updateStatuses(wf.id, next);
  }
}
