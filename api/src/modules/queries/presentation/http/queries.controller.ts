import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import {
  type AdHocQueryInput,
  adHocQuerySchema,
  type CreateDashboardWidgetInput,
  createDashboardWidgetSchema,
  type CreateReportInput,
  createReportSchema,
  type CreateSavedQueryInput,
  createSavedQuerySchema,
  type UpdateReportInput,
  updateReportSchema,
  type UpdateSavedQueryInput,
  updateSavedQuerySchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { QueriesUseCase } from '../../application/use-cases/queries.use-case';

const runPageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

@Controller('work-items')
export class QueriesController {
  constructor(private readonly queries: QueriesUseCase) {}

  @Post('query')
  @HttpCode(HttpStatus.OK)
  runAdHoc(
    @CurrentUser() user: Principal,
    @Body({ schema: adHocQuerySchema }) body: AdHocQueryInput,
  ) {
    return this.queries.runAdHocQuery(user.userId, body);
  }

  @Get('saved-queries/presets')
  listPresets() {
    return this.queries.listPresets();
  }

  @Get('saved-queries')
  listSavedQueries(
    @CurrentUser() user: Principal,
    @Query('projectId') projectId?: string,
  ) {
    return this.queries.listSavedQueries(user.userId, projectId);
  }

  @Post('saved-queries')
  createSavedQuery(
    @CurrentUser() user: Principal,
    @Body({ schema: createSavedQuerySchema }) body: CreateSavedQueryInput,
  ) {
    return this.queries.createSavedQuery(user.userId, body);
  }

  @Put('saved-queries/:id')
  updateSavedQuery(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateSavedQuerySchema }) body: UpdateSavedQueryInput,
  ) {
    return this.queries.updateSavedQuery(user.userId, id, body);
  }

  @Delete('saved-queries/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteSavedQuery(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.queries.deleteSavedQuery(user.userId, id);
  }

  @Get('saved-queries/:id/run')
  runSavedQuery(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query({ schema: runPageQuerySchema })
    query: z.infer<typeof runPageQuerySchema>,
  ) {
    return this.queries.runSavedQuery(user.userId, id, query.page, query.pageSize);
  }

  @Get('dashboard-widgets')
  listWidgets(
    @CurrentUser() user: Principal,
    @Query('projectId') projectId?: string,
  ) {
    return this.queries.listDashboardWidgets(user.userId, projectId);
  }

  @Post('dashboard-widgets')
  createWidget(
    @CurrentUser() user: Principal,
    @Body({ schema: createDashboardWidgetSchema })
    body: CreateDashboardWidgetInput,
  ) {
    return this.queries.createDashboardWidget(user.userId, body);
  }

  @Delete('dashboard-widgets/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteWidget(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.queries.deleteDashboardWidget(user.userId, id);
  }

  @Get('reports')
  listReports(
    @CurrentUser() user: Principal,
    @Query('projectId') projectId?: string,
  ) {
    return this.queries.listReports(user.userId, projectId);
  }

  @Get('reports/:id')
  getReport(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.queries.getReport(user.userId, id);
  }

  @Post('reports')
  createReport(
    @CurrentUser() user: Principal,
    @Body({ schema: createReportSchema }) body: CreateReportInput,
  ) {
    return this.queries.createReport(user.userId, body);
  }

  @Put('reports/:id')
  updateReport(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateReportSchema }) body: UpdateReportInput,
  ) {
    return this.queries.updateReport(user.userId, id, body);
  }

  @Delete('reports/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteReport(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.queries.deleteReport(user.userId, id);
  }
}
