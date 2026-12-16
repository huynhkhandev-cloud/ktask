import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateLabelInput,
  LabelDto,
  UpdateLabelInput,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import { NotFoundError } from '../../../../core/errors/app-error';
import {
  LABEL_REPOSITORY,
  type LabelRepository,
} from '../ports/projects.repositories';
import { ProjectAuthorizationService } from './project-authorization.service';

@Injectable()
export class LabelsUseCase {
  constructor(
    @Inject(LABEL_REPOSITORY) private readonly labels: LabelRepository,
    private readonly authz: ProjectAuthorizationService,
  ) {}

  async list(userId: string, projectId: string): Promise<LabelDto[]> {
    await this.authz.ensurePermission(projectId, userId, 'ProjectRead');
    const rows = await this.labels.listByProjectId(projectId);
    return rows.map((l) => ({
      id: l.id,
      projectId: l.projectId,
      name: l.name,
      color: l.color,
    }));
  }

  async create(
    userId: string,
    projectId: string,
    input: CreateLabelInput,
  ): Promise<LabelDto> {
    // Verified against base/LabelCommands.cs: label writes require WorkItemWrite.
    await this.authz.ensurePermission(projectId, userId, 'WorkItemWrite');
    const created = await this.labels.create({
      id: uuidv7(),
      projectId,
      name: input.name.trim(),
      color: input.color,
    });
    return {
      id: created.id,
      projectId: created.projectId,
      name: created.name,
      color: created.color,
    };
  }

  async update(
    userId: string,
    projectId: string,
    labelId: string,
    input: UpdateLabelInput,
  ): Promise<LabelDto> {
    await this.authz.ensurePermission(projectId, userId, 'WorkItemWrite');
    const updated = await this.labels.update(projectId, labelId, {
      name: input.name?.trim(),
      color: input.color,
    });
    if (!updated) throw new NotFoundError('Label not found.');
    return {
      id: updated.id,
      projectId: updated.projectId,
      name: updated.name,
      color: updated.color,
    };
  }

  async delete(
    userId: string,
    projectId: string,
    labelId: string,
  ): Promise<void> {
    await this.authz.ensurePermission(projectId, userId, 'WorkItemWrite');
    const deleted = await this.labels.delete(projectId, labelId);
    if (!deleted) throw new NotFoundError('Label not found.');
  }
}
