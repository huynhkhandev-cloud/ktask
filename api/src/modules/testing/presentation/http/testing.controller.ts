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
  type CreateTestCaseInput,
  createTestCaseSchema,
  type CreateTestResultInput,
  createTestResultSchema,
  type CreateTestRunInput,
  createTestRunSchema,
  TEST_RUN_STATUSES,
  type UpdateTestCaseInput,
  updateTestCaseSchema,
  type UpdateTestRunInput,
  updateTestRunSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { TestingUseCase } from '../../application/use-cases/testing.use-case';

const listRunsQuerySchema = z.object({
  status: z.enum(TEST_RUN_STATUSES).optional(),
});

@Controller('projects/:projectId')
export class TestingController {
  constructor(private readonly testing: TestingUseCase) {}

  @Get('test-cases')
  listCases(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Query('workItemId') workItemId?: string,
  ) {
    return this.testing.listCases(user.userId, projectId, workItemId);
  }

  @Get('test-cases/:id')
  getCase(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
  ) {
    return this.testing.getCase(user.userId, projectId, id);
  }

  @Post('test-cases')
  createCase(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Body({ schema: createTestCaseSchema }) body: CreateTestCaseInput,
  ) {
    return this.testing.createCase(user.userId, projectId, body);
  }

  @Put('test-cases/:id')
  updateCase(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body({ schema: updateTestCaseSchema }) body: UpdateTestCaseInput,
  ) {
    return this.testing.updateCase(user.userId, projectId, id, body);
  }

  @Delete('test-cases/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteCase(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
  ) {
    return this.testing.deleteCase(user.userId, projectId, id);
  }

  @Get('test-runs')
  listRuns(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Query({ schema: listRunsQuerySchema })
    query: z.infer<typeof listRunsQuerySchema>,
  ) {
    return this.testing.listRuns(user.userId, projectId, query.status);
  }

  @Get('test-runs/:id')
  getRun(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
  ) {
    return this.testing.getRun(user.userId, projectId, id);
  }

  @Post('test-runs')
  createRun(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Body({ schema: createTestRunSchema }) body: CreateTestRunInput,
  ) {
    return this.testing.createRun(user.userId, projectId, body);
  }

  @Put('test-runs/:id')
  updateRun(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body({ schema: updateTestRunSchema }) body: UpdateTestRunInput,
  ) {
    return this.testing.updateRun(user.userId, projectId, id, body);
  }

  @Delete('test-runs/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteRun(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
  ) {
    return this.testing.deleteRun(user.userId, projectId, id);
  }

  @Get('test-results')
  listResults(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Query('testCaseId') testCaseId?: string,
    @Query('testRunId') testRunId?: string,
    @Query('sprintId') sprintId?: string,
  ) {
    return this.testing.listResults(user.userId, projectId, {
      testCaseId,
      testRunId,
      sprintId,
    });
  }

  @Post('test-results')
  recordResult(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Body({ schema: createTestResultSchema }) body: CreateTestResultInput,
  ) {
    return this.testing.recordResult(user.userId, projectId, body);
  }

  @Delete('test-results/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteResult(
    @CurrentUser() user: Principal,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
  ) {
    return this.testing.deleteResult(user.userId, projectId, id);
  }
}
