import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  type PerformancePeriod,
  type UpdatePerformanceSettingsInput,
  updatePerformanceSettingsSchema,
  type UpdateProjectTargetsInput,
  updateProjectTargetsSchema,
} from '@ktask/contracts';
import type { Principal } from '../../../../core/security/principal';
import { AnalyticsUseCase } from '../../application/use-cases/analytics.use-case';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsUseCase) {}

  @Get('project/:id/health')
  projectHealth(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getProjectHealth(user.userId, id);
  }

  @Get('project/:id/velocity')
  projectVelocity(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getProjectVelocity(user.userId, id);
  }

  @Get('project/:id/breakdown')
  projectBreakdown(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getProjectBreakdown(user.userId, id);
  }

  @Get('project/:id/blocked')
  projectBlocked(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getProjectBlocked(user.userId, id);
  }

  @Get('project/:id/flow-metrics')
  flowMetrics(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query('days') days?: string,
  ) {
    return this.analytics.getFlowMetrics(
      user.userId,
      id,
      days ? Number(days) || 30 : 30,
    );
  }

  @Get('project/:id/cfd')
  cfd(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query('days') days?: string,
  ) {
    return this.analytics.getCfd(
      user.userId,
      id,
      days ? Number(days) || 30 : 30,
    );
  }

  @Get('sprint/:id/health')
  sprintHealth(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getSprintHealth(user.userId, id);
  }

  @Get('project/:id/workload')
  projectWorkload(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getProjectWorkload(user.userId, id);
  }

  @Get('project/:id/member-workload')
  memberWorkload(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getProjectWorkload(user.userId, id);
  }

  @Get('project/:id/member-performance')
  memberPerformance(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query('period') period?: string,
  ) {
    return this.analytics.getProjectMemberPerformance(user.userId, id, period);
  }

  @Get('project/:id/member-activity')
  memberActivity(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query('memberId') memberId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analytics.getMemberActivity(user.userId, id, {
      memberId,
      from,
      to,
    });
  }

  @Get('project/:id/targets')
  getTargets(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getProjectTargets(user.userId, id);
  }

  @Put('project/:id/targets')
  updateTargets(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: updateProjectTargetsSchema })
    body: UpdateProjectTargetsInput,
  ) {
    return this.analytics.updateProjectTargets(user.userId, id, body);
  }

  @Get('project/:id/performance-trend')
  performanceTrend(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Query('memberId') memberId?: string,
    @Query('period') period?: string,
  ) {
    return this.analytics.getPerformanceTrend(
      user.userId,
      id,
      memberId,
      (period as PerformancePeriod | undefined) ?? 'week',
    );
  }

  @Get('sprint/:id/capacity')
  sprintCapacity(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.analytics.getSprintCapacity(user.userId, id);
  }

  @Get('me/performance')
  myPerformance(
    @CurrentUser() user: Principal,
    @Query('period') period?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.analytics.getMyPerformance(user.userId, period, projectId);
  }

  @Get('members/performance')
  listMembersPerformance(
    @CurrentUser() user: Principal,
    @Query('period') period?: string,
  ) {
    return this.analytics.listWorkspacePerformanceScores(user.userId, period);
  }

  @Get('members/:userId/performance')
  otherMemberPerformance(
    @CurrentUser() user: Principal,
    @Param('userId') userId: string,
    @Query('period') period?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.analytics.getOtherMemberPerformance(
      user.userId,
      userId,
      period,
      projectId,
    );
  }

  @Get('performance-settings')
  getPerformanceSettings() {
    return this.analytics.getPerformanceSettings();
  }

  @Put('performance-settings')
  updatePerformanceSettings(
    @Body({ schema: updatePerformanceSettingsSchema })
    body: UpdatePerformanceSettingsInput,
  ) {
    return this.analytics.updatePerformanceSettings(body);
  }
}
