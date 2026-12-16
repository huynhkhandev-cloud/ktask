import { Injectable } from '@nestjs/common';
import { runInWorkspace } from '../../../../core/context/request-context';
import {
  BadRequestError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import { IdentityFacade } from '../../../identity';
import { McpFacade } from '../../../mcp';
import { MetricsFacade } from '../../../metrics';
import { ProjectsFacade } from '../../../projects';
import { WorkspacesFacade } from '../../../workspaces';
import {
  type ParsedPublicApiQuery,
  parsePublicApiQuery,
} from '../../domain/public-api.policy';

export interface PublicPerformanceRawQuery {
  page?: string;
  pageSize?: string;
  from?: string;
  to?: string;
}

@Injectable()
export class PublicApiUseCase {
  constructor(
    private readonly mcp: McpFacade,
    private readonly workspaces: WorkspacesFacade,
    private readonly projects: ProjectsFacade,
    private readonly identity: IdentityFacade,
    private readonly metrics: MetricsFacade,
  ) {}

  private extractKey(
    authHeader?: string,
    apiKeyHeader?: string,
  ): string {
    if (apiKeyHeader && apiKeyHeader.trim().length > 0) {
      return apiKeyHeader.trim();
    }
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      return authHeader.slice(7).trim();
    }
    return '';
  }

  private parseQuery(raw: PublicPerformanceRawQuery): ParsedPublicApiQuery {
    const res = parsePublicApiQuery(raw);
    if (!res.ok) throw new BadRequestError(res.error);
    return res.value;
  }

  async getOrganizations(
    authHeader: string | undefined,
    apiKeyHeader: string | undefined,
    rawQuery: PublicPerformanceRawQuery,
  ) {
    const { workspaceId } = await this.mcp.verifyIntegrationApiKey(
      this.extractKey(authHeader, apiKeyHeader),
    );
    const q = this.parseQuery(rawQuery);

    return runInWorkspace(
      workspaceId,
      async () => {
        const [ws, projectIds, members, publicMetrics] = await Promise.all([
          this.workspaces.getWorkspaceById(workspaceId),
          this.projects.listAllProjectIds(),
          this.workspaces.listActiveMembers(workspaceId),
          this.metrics.listPublicMetricsAndEvaluate({
            windowFrom: q.from,
            windowTo: q.to,
          }),
        ]);
        const item = {
          workspaceId,
          name: ws?.name ?? 'Workspace',
          slug: ws?.slug ?? '',
          projectCount: projectIds.length,
          memberCount: members.length,
          metrics: publicMetrics,
        };
        const items = q.page === 1 ? [item] : [];
        return {
          items,
          total: 1,
          page: q.page,
          pageSize: q.pageSize,
          from: q.from?.toISOString() ?? null,
          to: q.to?.toISOString() ?? null,
        };
      },
      'WorkspaceOwner',
    );
  }

  async getProjects(
    authHeader: string | undefined,
    apiKeyHeader: string | undefined,
    rawQuery: PublicPerformanceRawQuery,
  ) {
    const { workspaceId } = await this.mcp.verifyIntegrationApiKey(
      this.extractKey(authHeader, apiKeyHeader),
    );
    const q = this.parseQuery(rawQuery);

    return runInWorkspace(
      workspaceId,
      async () => {
        const projectIds = await this.projects.listAllProjectIds();
        const allProjects = await this.projects.getProjectsByIds(projectIds);
        const start = (q.page - 1) * q.pageSize;
        const slice = allProjects.slice(start, start + q.pageSize);
        const items = [];
        for (const p of slice) {
          const publicMetrics = await this.metrics.listPublicMetricsAndEvaluate({
            projectIds: [p.id],
            windowFrom: q.from,
            windowTo: q.to,
          });
          items.push({
            projectId: p.id,
            key: p.key,
            name: p.name,
            type: p.type,
            metrics: publicMetrics,
          });
        }
        return {
          items,
          total: allProjects.length,
          page: q.page,
          pageSize: q.pageSize,
          from: q.from?.toISOString() ?? null,
          to: q.to?.toISOString() ?? null,
        };
      },
      'WorkspaceOwner',
    );
  }

  async getProjectMembers(
    authHeader: string | undefined,
    apiKeyHeader: string | undefined,
    projectId: string,
    rawQuery: PublicPerformanceRawQuery,
  ) {
    const { workspaceId } = await this.mcp.verifyIntegrationApiKey(
      this.extractKey(authHeader, apiKeyHeader),
    );
    const q = this.parseQuery(rawQuery);

    return runInWorkspace(
      workspaceId,
      async () => {
        const project = await this.projects.getProjectSummary(projectId);
        if (!project) throw new NotFoundError('Project not found.');
        const memberIds = await this.projects.getProjectMemberIds(projectId);
        const users = await this.identity.findUsersByIds(memberIds);
        const userById = new Map(users.map((u) => [u.id, u]));
        const start = (q.page - 1) * q.pageSize;
        const slice = memberIds.slice(start, start + q.pageSize);

        const items = [];
        for (const uid of slice) {
          const u = userById.get(uid);
          const publicMetrics = await this.metrics.listPublicMetricsAndEvaluate({
            projectIds: [projectId],
            memberId: uid,
            windowFrom: q.from,
            windowTo: q.to,
          });
          items.push({
            userId: uid,
            displayName: u?.displayName ?? 'Member',
            email: u?.email ?? null,
            projectId: project.id,
            metrics: publicMetrics,
          });
        }

        return {
          items,
          total: memberIds.length,
          page: q.page,
          pageSize: q.pageSize,
          from: q.from?.toISOString() ?? null,
          to: q.to?.toISOString() ?? null,
        };
      },
      'WorkspaceOwner',
    );
  }

  async getMembers(
    authHeader: string | undefined,
    apiKeyHeader: string | undefined,
    rawQuery: PublicPerformanceRawQuery,
  ) {
    const { workspaceId } = await this.mcp.verifyIntegrationApiKey(
      this.extractKey(authHeader, apiKeyHeader),
    );
    const q = this.parseQuery(rawQuery);

    return runInWorkspace(
      workspaceId,
      async () => {
        const members = await this.workspaces.listActiveMembers(workspaceId);
        const users = await this.identity.findUsersByIds(
          members.map((m) => m.userId),
        );
        const userById = new Map(users.map((u) => [u.id, u]));
        const start = (q.page - 1) * q.pageSize;
        const slice = members.slice(start, start + q.pageSize);

        const items = [];
        for (const m of slice) {
          const u = userById.get(m.userId);
          const publicMetrics = await this.metrics.listPublicMetricsAndEvaluate({
            memberId: m.userId,
            windowFrom: q.from,
            windowTo: q.to,
          });
          items.push({
            userId: m.userId,
            displayName: u?.displayName ?? 'Member',
            email: u?.email ?? null,
            workspaceRole: m.role,
            metrics: publicMetrics,
          });
        }

        return {
          items,
          total: members.length,
          page: q.page,
          pageSize: q.pageSize,
          from: q.from?.toISOString() ?? null,
          to: q.to?.toISOString() ?? null,
        };
      },
      'WorkspaceOwner',
    );
  }
}
