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
import {
  type CreateKeyResultInput,
  createKeyResultSchema,
  type CreateKpiInput,
  createKpiSchema,
  type CreateMetricDefinitionInput,
  createMetricDefinitionSchema,
  type CreateObjectiveInput,
  createObjectiveSchema,
  type MetricScope,
  type MetricSource,
  type PreviewMetricInput,
  previewMetricSchema,
  type UpdateKeyResultInput,
  updateKeyResultSchema,
  type UpdateKpiInput,
  updateKpiSchema,
  type UpdateMetricDefinitionInput,
  updateMetricDefinitionSchema,
  type UpdateObjectiveInput,
  updateObjectiveSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { MetricsUseCase } from '../../application/use-cases/metrics.use-case';

@Controller('metrics')
export class MetricsController {
  constructor(private readonly metrics: MetricsUseCase) {}

  @Get('fields')
  getFields(@Query('source') source?: string) {
    const resolved: MetricSource =
      source === 'TestResults' ? 'TestResults' : 'WorkItems';
    return this.metrics.getFields(resolved);
  }

  @Get('definitions')
  listDefinitions(
    @Query('scope') scope?: MetricScope,
    @Query('scopeId') scopeId?: string,
  ) {
    return this.metrics.listDefinitions(scope, scopeId);
  }

  @Get('definitions/:id')
  getDefinition(@Param('id') id: string) {
    return this.metrics.getDefinition(id);
  }

  @Post('definitions')
  createDefinition(
    @CurrentUser() user: Principal,
    @Body({ schema: createMetricDefinitionSchema })
    body: CreateMetricDefinitionInput,
  ) {
    return this.metrics.createDefinition(user.userId, body);
  }

  @Put('definitions/:id')
  updateDefinition(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateMetricDefinitionSchema })
    body: UpdateMetricDefinitionInput,
  ) {
    return this.metrics.updateDefinition(user.userId, id, body);
  }

  @Delete('definitions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteDefinition(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.metrics.deleteDefinition(user.userId, id);
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  preview(
    @CurrentUser() user: Principal,
    @Body({ schema: previewMetricSchema }) body: PreviewMetricInput,
  ) {
    return this.metrics.previewMetric(user.userId, body);
  }

  @Get('definitions/:id/value')
  evaluateDefinition(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query('scope') scope?: MetricScope,
    @Query('scopeId') scopeId?: string,
  ) {
    return this.metrics.evaluateDefinition(
      user.userId,
      id,
      scope ?? 'Workspace',
      scopeId ?? null,
    );
  }

  @Get('definitions/:id/trend')
  definitionTrend(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query('scope') scope?: MetricScope,
    @Query('scopeId') scopeId?: string,
    @Query('periods') periods?: string,
  ) {
    return this.metrics.evaluateDefinitionTrend(
      user.userId,
      id,
      scope ?? 'Workspace',
      scopeId ?? null,
      periods ? Number(periods) || 6 : 6,
    );
  }

  @Get('key-results/:id/trend')
  keyResultTrend(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.metrics.evaluateKeyResultTrend(user.userId, id);
  }

  @Get('kpis')
  listKpis(
    @CurrentUser() user: Principal,
    @Query('scope') scope?: MetricScope,
    @Query('scopeId') scopeId?: string,
  ) {
    return this.metrics.listKpis(user.userId, scope, scopeId);
  }

  @Post('kpis')
  createKpi(
    @CurrentUser() user: Principal,
    @Body({ schema: createKpiSchema }) body: CreateKpiInput,
  ) {
    return this.metrics.createKpi(user.userId, body);
  }

  @Put('kpis/:id')
  updateKpi(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateKpiSchema }) body: UpdateKpiInput,
  ) {
    return this.metrics.updateKpi(user.userId, id, body);
  }

  @Delete('kpis/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteKpi(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.metrics.deleteKpi(user.userId, id);
  }

  @Get('objectives')
  listObjectives(
    @CurrentUser() user: Principal,
    @Query('scope') scope?: MetricScope,
    @Query('scopeId') scopeId?: string,
  ) {
    return this.metrics.listObjectives(user.userId, scope, scopeId);
  }

  @Post('objectives')
  createObjective(
    @CurrentUser() user: Principal,
    @Body({ schema: createObjectiveSchema }) body: CreateObjectiveInput,
  ) {
    return this.metrics.createObjective(user.userId, body);
  }

  @Put('objectives/:id')
  updateObjective(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateObjectiveSchema }) body: UpdateObjectiveInput,
  ) {
    return this.metrics.updateObjective(user.userId, id, body);
  }

  @Delete('objectives/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteObjective(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.metrics.deleteObjective(user.userId, id);
  }

  @Post('objectives/:id/key-results')
  addKeyResult(
    @CurrentUser() user: Principal,
    @Param('id') objectiveId: string,
    @Body({ schema: createKeyResultSchema }) body: CreateKeyResultInput,
  ) {
    return this.metrics.addKeyResult(user.userId, objectiveId, body);
  }

  @Put('key-results/:id')
  updateKeyResult(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateKeyResultSchema }) body: UpdateKeyResultInput,
  ) {
    return this.metrics.updateKeyResult(user.userId, id, body);
  }

  @Delete('key-results/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteKeyResult(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.metrics.deleteKeyResult(user.userId, id);
  }
}
