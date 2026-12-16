import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '@nestjs/authentication';
import {
  type AddProjectMemberInput,
  addProjectMemberSchema,
  type AssignProjectGroupInput,
  assignProjectGroupSchema,
  type CreateLabelInput,
  createLabelSchema,
  type CreateProjectInput,
  createProjectSchema,
  type CreateWorkflowStatusInput,
  createWorkflowStatusSchema,
  type LabelDto,
  type ListProjectsQuery,
  listProjectsQuerySchema,
  type PagedProjectsResponse,
  type ProjectDto,
  type ProjectMemberDto,
  type ReorderWorkflowStatusesInput,
  reorderWorkflowStatusesSchema,
  type UpdateLabelInput,
  updateLabelSchema,
  type UpdateProjectInput,
  type UpdateProjectMemberRoleInput,
  updateProjectMemberRoleSchema,
  updateProjectSchema,
  type UpdateWipLimitInput,
  updateWipLimitSchema,
  type UpdateWorkflowStatusInput,
  updateWorkflowStatusSchema,
  type WorkflowDto,
  type WorkflowStatusDto,
} from '@ktask/contracts';
import type { Response } from 'express';
import { NotFoundError } from '../../../../core/errors/app-error';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import type { Principal } from '../../../../core/security/principal';
import { LabelsUseCase } from '../../application/use-cases/labels.use-case';
import { ProjectMembersUseCase } from '../../application/use-cases/project-members.use-case';
import { ProjectsUseCase } from '../../application/use-cases/projects.use-case';
import { WorkflowsUseCase } from '../../application/use-cases/workflows.use-case';

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsUseCase: ProjectsUseCase,
    private readonly membersUseCase: ProjectMembersUseCase,
    private readonly workflowsUseCase: WorkflowsUseCase,
    private readonly labelsUseCase: LabelsUseCase,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  @Get('files/*path')
  async serveIcon(
    @Param('path') rawPath: string | string[],
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const key = Array.isArray(rawPath) ? rawPath.join('/') : rawPath;
    if (!key.startsWith('project-icons/')) {
      throw new NotFoundError('File not found.');
    }
    const found = await this.storage.getStream(key);
    if (!found) throw new NotFoundError('File not found.');
    response.setHeader('Content-Type', found.contentType);
    response.setHeader('Cache-Control', 'private, max-age=3600');
    return new StreamableFile(found.stream);
  }

  @Get()
  list(
    @CurrentUser() user: Principal,
    @Query({ schema: listProjectsQuerySchema }) query: ListProjectsQuery,
  ): Promise<PagedProjectsResponse> {
    return this.projectsUseCase.list(user.userId, query);
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Body({ schema: createProjectSchema }) body: CreateProjectInput,
  ): Promise<ProjectDto> {
    return this.projectsUseCase.create(user.userId, body);
  }

  @Get(':id')
  getById(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<ProjectDto> {
    return this.projectsUseCase.getById(user.userId, id);
  }

  @Put(':id')
  update(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateProjectSchema }) body: UpdateProjectInput,
  ): Promise<ProjectDto> {
    return this.projectsUseCase.update(user.userId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<void> {
    await this.projectsUseCase.delete(user.userId, id);
  }

  @Post(':id/icon')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  uploadIcon(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @UploadedFile()
    file:
      | {
          buffer: Buffer;
          mimetype: string;
          originalname: string;
          size: number;
        }
      | undefined,
  ): Promise<ProjectDto> {
    return this.projectsUseCase.uploadIcon(user.userId, id, file);
  }

  @Put(':id/group')
  @HttpCode(204)
  async assignGroup(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: assignProjectGroupSchema }) body: AssignProjectGroupInput,
  ): Promise<void> {
    await this.projectsUseCase.assignGroup(user.userId, id, body);
  }

  @Get(':id/members')
  listMembers(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query('q') q?: string,
  ): Promise<ProjectMemberDto[]> {
    return this.membersUseCase.list(user.userId, id, q);
  }

  @Post(':id/members')
  @HttpCode(204)
  async addMember(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: addProjectMemberSchema }) body: AddProjectMemberInput,
  ): Promise<void> {
    await this.membersUseCase.add(user.userId, id, body);
  }

  @Patch(':id/members/:userId')
  @HttpCode(204)
  async updateMemberRole(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
    @Body({ schema: updateProjectMemberRoleSchema })
    body: UpdateProjectMemberRoleInput,
  ): Promise<void> {
    await this.membersUseCase.updateRole(user.userId, id, targetUserId, body);
  }

  @Delete(':id/members/:userId')
  @HttpCode(204)
  async removeMember(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
  ): Promise<void> {
    await this.membersUseCase.remove(user.userId, id, targetUserId);
  }

  @Get(':id/workflows')
  listWorkflows(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<WorkflowDto[]> {
    return this.workflowsUseCase.list(user.userId, id);
  }

  @Post(':id/workflows/:workflowId/statuses')
  addStatus(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('workflowId') workflowId: string,
    @Body({ schema: createWorkflowStatusSchema })
    body: CreateWorkflowStatusInput,
  ): Promise<WorkflowStatusDto> {
    return this.workflowsUseCase.addStatus(user.userId, id, workflowId, body);
  }

  @Patch(':id/workflows/statuses/:statusId/wip-limit')
  @HttpCode(204)
  async updateWipLimit(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('statusId') statusId: string,
    @Body({ schema: updateWipLimitSchema }) body: UpdateWipLimitInput,
  ): Promise<void> {
    await this.workflowsUseCase.updateWipLimit(user.userId, id, statusId, body);
  }

  @Patch(':id/workflows/statuses/:statusId')
  updateStatus(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('statusId') statusId: string,
    @Body({ schema: updateWorkflowStatusSchema })
    body: UpdateWorkflowStatusInput,
  ): Promise<WorkflowStatusDto> {
    return this.workflowsUseCase.updateStatus(user.userId, id, statusId, body);
  }

  @Delete(':id/workflows/statuses/:statusId')
  @HttpCode(204)
  async deleteStatus(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('statusId') statusId: string,
  ): Promise<void> {
    await this.workflowsUseCase.deleteStatus(user.userId, id, statusId);
  }

  @Patch(':id/workflows/:workflowId/statuses/reorder')
  @HttpCode(204)
  async reorderStatuses(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('workflowId') workflowId: string,
    @Body({ schema: reorderWorkflowStatusesSchema })
    body: ReorderWorkflowStatusesInput,
  ): Promise<void> {
    await this.workflowsUseCase.reorder(user.userId, id, workflowId, body);
  }

  @Get(':id/labels')
  listLabels(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<LabelDto[]> {
    return this.labelsUseCase.list(user.userId, id);
  }

  @Post(':id/labels')
  createLabel(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: createLabelSchema }) body: CreateLabelInput,
  ): Promise<LabelDto> {
    return this.labelsUseCase.create(user.userId, id, body);
  }

  @Put(':id/labels/:labelId')
  updateLabel(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('labelId') labelId: string,
    @Body({ schema: updateLabelSchema }) body: UpdateLabelInput,
  ): Promise<LabelDto> {
    return this.labelsUseCase.update(user.userId, id, labelId, body);
  }

  @Delete(':id/labels/:labelId')
  @HttpCode(204)
  async deleteLabel(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('labelId') labelId: string,
  ): Promise<void> {
    await this.labelsUseCase.delete(user.userId, id, labelId);
  }
}
