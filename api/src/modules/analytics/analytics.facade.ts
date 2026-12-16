import { Injectable } from '@nestjs/common';
import type {
  MemberPerformanceScoreDto,
  PerformanceSettingsDto,
  ProjectHealthDto,
  SprintHealthDto,
} from '@ktask/contracts';
import { AnalyticsUseCase } from './application/use-cases/analytics.use-case';

/** Public facade for Public API (F15), AI Risk Agent (F14), and MCP. */
@Injectable()
export class AnalyticsFacade {
  constructor(private readonly analytics: AnalyticsUseCase) {}

  getProjectHealth(
    actorId: string,
    projectId: string,
  ): Promise<ProjectHealthDto> {
    return this.analytics.getProjectHealth(actorId, projectId);
  }

  getSprintHealth(
    actorId: string,
    sprintId: string,
  ): Promise<SprintHealthDto> {
    return this.analytics.getSprintHealth(actorId, sprintId);
  }

  getProjectWorkload(actorId: string, projectId: string) {
    return this.analytics.getProjectWorkload(actorId, projectId);
  }

  getProjectBlocked(actorId: string, projectId: string) {
    return this.analytics.getProjectBlocked(actorId, projectId);
  }

  getProjectVelocity(actorId: string, projectId: string) {
    return this.analytics.getProjectVelocity(actorId, projectId);
  }

  getFlowMetrics(actorId: string, projectId: string) {
    return this.analytics.getFlowMetrics(actorId, projectId);
  }

  getProjectMemberPerformance(
    actorId: string,
    projectId: string,
    period?: string,
  ): Promise<MemberPerformanceScoreDto[]> {
    return this.analytics.getProjectMemberPerformance(
      actorId,
      projectId,
      period,
    );
  }

  getMyPerformance(
    actorId: string,
    period?: string,
    projectId?: string,
  ): Promise<MemberPerformanceScoreDto> {
    return this.analytics.getMyPerformance(actorId, period, projectId);
  }

  listWorkspacePerformanceScores(
    actorId: string,
    period?: string,
  ): Promise<MemberPerformanceScoreDto[]> {
    return this.analytics.listWorkspacePerformanceScores(actorId, period);
  }

  getMemberPerformance(
    actorId: string,
    targetUserId: string,
    period?: string,
    projectId?: string,
  ): Promise<MemberPerformanceScoreDto> {
    return this.analytics.getOtherMemberPerformance(
      actorId,
      targetUserId,
      period,
      projectId,
    );
  }

  getPerformanceSettings(): Promise<PerformanceSettingsDto> {
    return this.analytics.getPerformanceSettings();
  }
}
