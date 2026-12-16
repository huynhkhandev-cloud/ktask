import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  ALL_WORK_ITEM_TYPES,
  type AssignWorkItemInput,
  assignWorkItemSchema,
  type BatchCreateChildWorkItemsInput,
  batchCreateChildWorkItemsSchema,
  type CreateTimeLogInput,
  createTimeLogSchema,
  type CreateWorkItemInput,
  type CreateWorkItemLinkInput,
  createWorkItemLinkSchema,
  createWorkItemSchema,
  type ListProjectTimeLogsQuery,
  listProjectTimeLogsQuerySchema,
  type ListWorkItemsQuery,
  listWorkItemsQuerySchema,
  type MoveWorkItemInput,
  moveWorkItemSchema,
  type PagedWorkItemsResponse,
  type ReparentWorkItemInput,
  reparentWorkItemSchema,
  type SaveWorkItemTemplateInput,
  saveWorkItemTemplateSchema,
  type SearchWorkItemsQuery,
  searchWorkItemsQuerySchema,
  type SetWorkItemLabelsInput,
  setWorkItemLabelsSchema,
  type TimeLogDto,
  type UpdateTimeLogInput,
  updateTimeLogSchema,
  type UpdateWorkItemInput,
  updateWorkItemSchema,
  type WorkItemDetailDto,
  type WorkItemLinkDto,
  type WorkItemSummaryDto,
  type WorkItemTemplateDto,
} from '@ktask/contracts';
import { z } from 'zod';
import type { Principal } from '../../../../core/security/principal';
import { WorkItemExtrasUseCase } from '../../application/use-cases/work-item-extras.use-case';
import { WorkItemsUseCase } from '../../application/use-cases/work-items.use-case';

const templateQuerySchema = z.object({
  projectId: z.string().trim().min(1),
});
const deleteTemplateQuerySchema = z.object({
  projectId: z.string().trim().min(1),
  type: z.enum(ALL_WORK_ITEM_TYPES),
});

@Controller('work-items')
export class WorkItemsController {
  constructor(
    private readonly workItems: WorkItemsUseCase,
    private readonly extras: WorkItemExtrasUseCase,
  ) {}

  @Get('mine')
  mine(@CurrentUser() user: Principal): Promise<WorkItemSummaryDto[]> {
    return this.workItems.getMine(user.userId);
  }

  @Get('my-tasks')
  myTasks(@CurrentUser() user: Principal): Promise<WorkItemSummaryDto[]> {
    return this.workItems.getMine(user.userId);
  }

  @Get('search')
  search(
    @CurrentUser() user: Principal,
    @Query({ schema: searchWorkItemsQuerySchema }) query: SearchWorkItemsQuery,
  ): Promise<WorkItemSummaryDto[]> {
    return this.workItems.search(user.userId, query);
  }

  @Get('by-key/:key')
  getByKey(
    @CurrentUser() user: Principal,
    @Param('key') key: string,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.getByKey(user.userId, key);
  }

  @Get('templates/defaults')
  defaultTemplates(): Record<string, string> {
    return this.extras.getDefaults();
  }

  @Get('templates')
  listTemplates(
    @CurrentUser() user: Principal,
    @Query({ schema: templateQuerySchema })
    query: z.infer<typeof templateQuerySchema>,
  ): Promise<WorkItemTemplateDto[]> {
    return this.extras.listTemplates(user.userId, query.projectId);
  }

  @Put('templates')
  saveTemplate(
    @CurrentUser() user: Principal,
    @Body({ schema: saveWorkItemTemplateSchema })
    body: SaveWorkItemTemplateInput,
  ): Promise<WorkItemTemplateDto> {
    return this.extras.saveTemplate(user.userId, body);
  }

  @Delete('templates')
  @HttpCode(204)
  async deleteTemplate(
    @CurrentUser() user: Principal,
    @Query({ schema: deleteTemplateQuerySchema })
    query: z.infer<typeof deleteTemplateQuerySchema>,
  ): Promise<void> {
    await this.extras.deleteTemplate(user.userId, query.projectId, query.type);
  }

  @Get('project/:projectId/backlog')
  backlog(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
  ): Promise<WorkItemSummaryDto[]> {
    return this.workItems.listBacklog(user.userId, projectId);
  }

  @Get('project/:projectId/links')
  projectLinks(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
  ): Promise<WorkItemLinkDto[]> {
    return this.extras.listProjectLinks(user.userId, projectId);
  }

  @Get('project/:projectId/time-logs')
  projectTimeLogs(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Query({ schema: listProjectTimeLogsQuerySchema })
    query: ListProjectTimeLogsQuery,
  ) {
    return this.extras.listProjectTimeLogs(user.userId, projectId, query);
  }

  @Get('project/:projectId')
  listByProject(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Query({ schema: listWorkItemsQuerySchema }) query: ListWorkItemsQuery,
  ): Promise<PagedWorkItemsResponse> {
    return this.workItems.listByProject(user.userId, projectId, query);
  }

  @Post()
  create(
    @CurrentUser() user: Principal,
    @Body({ schema: createWorkItemSchema }) body: CreateWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.create(user.userId, body);
  }

  @Get(':id')
  getById(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.getById(user.userId, id);
  }

  @Put(':id')
  update(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateWorkItemSchema }) body: UpdateWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.update(user.userId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<void> {
    await this.workItems.remove(user.userId, id);
  }

  @Post(':id/children/batch')
  batchCreateChildren(
    @CurrentUser() user: Principal,
    @Param('id') parentId: string,
    @Body({ schema: batchCreateChildWorkItemsSchema })
    body: BatchCreateChildWorkItemsInput,
  ): Promise<WorkItemDetailDto[]> {
    return this.workItems.batchCreateChildren(user.userId, parentId, body);
  }

  @Patch(':id/move')
  move(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: moveWorkItemSchema }) body: MoveWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.move(user.userId, id, body);
  }

  @Patch(':id/parent')
  reparent(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: reparentWorkItemSchema }) body: ReparentWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.reparent(user.userId, id, body);
  }

  @Patch(':id/assignee')
  assign(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: assignWorkItemSchema }) body: AssignWorkItemInput,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.assign(user.userId, id, body);
  }

  @Patch(':id/archive')
  archive(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.archive(user.userId, id);
  }

  @Patch(':id/unarchive')
  unarchive(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.unarchive(user.userId, id);
  }

  @Put(':id/labels')
  setLabels(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: setWorkItemLabelsSchema }) body: SetWorkItemLabelsInput,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.setLabels(user.userId, id, body);
  }

  @Post(':id/auto-assign')
  @HttpCode(200)
  autoAssign(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<WorkItemDetailDto> {
    return this.workItems.autoAssign(user.userId, id);
  }

  @Post(':id/log-time')
  logTime(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: createTimeLogSchema }) body: CreateTimeLogInput,
  ): Promise<TimeLogDto> {
    return this.extras.logTime(user.userId, id, body);
  }

  @Get(':id/time-logs')
  listTimeLogs(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<TimeLogDto[]> {
    return this.extras.listTimeLogs(user.userId, id);
  }

  @Put(':id/time-logs/:timeLogId')
  updateTimeLog(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('timeLogId') timeLogId: string,
    @Body({ schema: updateTimeLogSchema }) body: UpdateTimeLogInput,
  ): Promise<TimeLogDto> {
    return this.extras.updateTimeLog(user.userId, id, timeLogId, body);
  }

  @Delete(':id/time-logs/:timeLogId')
  @HttpCode(204)
  async deleteTimeLog(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('timeLogId') timeLogId: string,
  ): Promise<void> {
    await this.extras.deleteTimeLog(user.userId, id, timeLogId);
  }

  @Get(':id/links')
  listLinks(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ): Promise<WorkItemLinkDto[]> {
    return this.extras.listLinks(user.userId, id);
  }

  @Post(':id/links')
  addLink(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: createWorkItemLinkSchema }) body: CreateWorkItemLinkInput,
  ): Promise<WorkItemLinkDto> {
    return this.extras.addLink(user.userId, id, body);
  }

  @Delete(':id/links/:linkId')
  @HttpCode(204)
  async removeLink(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Param('linkId') linkId: string,
  ): Promise<void> {
    await this.extras.removeLink(user.userId, id, linkId);
  }
}
