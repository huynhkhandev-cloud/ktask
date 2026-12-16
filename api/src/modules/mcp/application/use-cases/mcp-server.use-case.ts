import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateSprintInput,
  CreateTestCaseInput,
  CreateTestResultInput,
  CreateTestRunInput,
  CreateWorkItemInput,
  CreateWorkItemLinkInput,
  SprintStatus,
  UpdateSprintInput,
  UpdateTestCaseInput,
  UpdateTestRunInput,
  UpdateWorkItemInput,
  WorkItemPriority,
  WorkItemType,
} from '@ktask/contracts';
import { runInWorkspace } from '../../../../core/context/request-context';
import {
  BadRequestError,
  ForbiddenError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { AnalyticsFacade } from '../../../analytics';
import { CollaborationFacade } from '../../../collaboration';
import { IdentityFacade } from '../../../identity';
import { PlanningFacade } from '../../../planning';
import { ProjectsFacade } from '../../../projects';
import { TestingFacade } from '../../../testing';
import { WikiUseCase } from '../../../wiki';
import { WorkItemsFacade } from '../../../work-items';
import { WorkspacesFacade } from '../../../workspaces';
import { MCP_TOOL_BY_NAME, MCP_TOOLS } from '../../domain/mcp-oauth.policy';
import {
  CredentialsUseCase,
  type VerifiedMcpPrincipal,
} from './credentials.use-case';

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

function idOrKey(args: Record<string, unknown>): string {
  const id = optStr(args, 'id');
  if (!id) throw new BadRequestError("Either 'id' or 'key' is required.");
  return id;
}

function str(args: Record<string, unknown>, key: string): string {
  const val = args[key];
  if (typeof val !== 'string' || val.trim().length === 0) {
    throw new BadRequestError(`Parameter '${key}' must be a non-empty string.`);
  }
  return val.trim();
}

function optStr(args: Record<string, unknown>, key: string): string | undefined {
  const val = args[key];
  return typeof val === 'string' && val.trim().length > 0
    ? val.trim()
    : undefined;
}

function optNum(args: Record<string, unknown>, key: string): number | undefined {
  const val = args[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : undefined;
}

function num(args: Record<string, unknown>, key: string): number {
  const val = optNum(args, key);
  if (val === undefined) {
    throw new BadRequestError(`Parameter '${key}' must be a finite number.`);
  }
  return val;
}

function strArr(args: Record<string, unknown>, key: string): string[] {
  const val = args[key];
  if (!Array.isArray(val)) {
    throw new BadRequestError(`Parameter '${key}' must be an array of strings.`);
  }
  return val.filter((x): x is string => typeof x === 'string' && x.length > 0);
}

@Injectable()
export class McpServerUseCase {
  /** Per-token active workspace selection for OAuth sessions using `use_workspace`. */
  private readonly sessionWorkspace = new Map<string, string>();

  constructor(
    private readonly credentials: CredentialsUseCase,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly identity: IdentityFacade,
    private readonly workspaces: WorkspacesFacade,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly planning: PlanningFacade,
    private readonly collaboration: CollaborationFacade,
    private readonly testing: TestingFacade,
    private readonly wiki: WikiUseCase,
    private readonly analytics: AnalyticsFacade,
  ) {}

  async handleJsonRpc(
    authHeader: string | undefined,
    workspaceHeader: string | undefined,
    body: JsonRpcRequest,
  ): Promise<JsonRpcResponse> {
    const token =
      authHeader && authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';
    const principal = await this.credentials.verifyMcpBearerToken(token);
    const id = body.id ?? null;

    if (body.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'ktask-mcp', version: '1.0.0' },
        },
      };
    }

    if (body.method === 'notifications/initialized' || body.method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (body.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          tools: MCP_TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
            annotations: {
              readOnlyHint: Boolean(t.readOnly),
              destructiveHint: Boolean(t.destructive),
            },
          })),
        },
      };
    }

    if (body.method === 'tools/call') {
      const params = body.params ?? {};
      const name = typeof params.name === 'string' ? params.name : '';
      const args =
        params.arguments &&
        typeof params.arguments === 'object' &&
        !Array.isArray(params.arguments)
          ? (params.arguments as Record<string, unknown>)
          : {};

      const def = MCP_TOOL_BY_NAME.get(name);
      if (!def) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown MCP tool '${name}'.` },
        };
      }

      if (def.destructive && args.confirm !== true) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Tool '${name}' is destructive and requires confirm: true.`,
              },
            ],
          },
        };
      }

      try {
        const output = await this.executeTool(
          principal,
          workspaceHeader,
          name,
          args,
        );
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(output) }],
            structuredContent: output,
          },
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Tool execution failed.';
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [{ type: 'text', text: msg }],
          },
        };
      }
    }

    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32601,
        message: `Unsupported MCP JSON-RPC method '${String(body.method ?? '')}'.`,
      },
    };
  }

  private async resolveActiveWorkspace(
    principal: VerifiedMcpPrincipal,
    workspaceHeader: string | undefined,
  ): Promise<{ workspaceId: string; workspaceRole: string }> {
    const requested =
      workspaceHeader?.trim() ||
      this.sessionWorkspace.get(principal.tokenId) ||
      principal.defaultWorkspaceId;

    if (!principal.allowedWorkspaceIds.includes(requested)) {
      throw new ForbiddenError(
        'This credential is not authorized for the requested workspace.',
      );
    }
    const role = await this.workspaces.getRole(requested, principal.userId);
    if (!role) {
      throw new ForbiddenError('You are not an active member of this workspace.');
    }
    const hasMcp = await runInWorkspace(requested, () =>
      this.entitlements.hasFeature('Mcp'),
    );
    if (!hasMcp) {
      throw new ForbiddenError('MCP is not included in this workspace plan.');
    }
    return { workspaceId: requested, workspaceRole: role };
  }

  private async executeTool(
    principal: VerifiedMcpPrincipal,
    workspaceHeader: string | undefined,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    // Handle workspace-independent or workspace-switching tools first
    if (name === 'list_workspaces') {
      const memberships = await this.workspaces.listActiveForUser(
        principal.userId,
      );
      const allowed = new Set(principal.allowedWorkspaceIds);
      return memberships.filter((m) => allowed.has(m.workspaceId));
    }

    if (name === 'use_workspace') {
      const targetWs = str(args, 'workspaceId');
      if (!principal.allowedWorkspaceIds.includes(targetWs)) {
        throw new ForbiddenError(
          'This token cannot access the requested workspace.',
        );
      }
      const role = await this.workspaces.getRole(targetWs, principal.userId);
      if (!role) {
        throw new ForbiddenError('You are not an active member of that workspace.');
      }
      this.sessionWorkspace.set(principal.tokenId, targetWs);
      return { activeWorkspaceId: targetWs, role };
    }

    const { workspaceId, workspaceRole } = await this.resolveActiveWorkspace(
      principal,
      workspaceHeader,
    );
    const actorId = principal.userId;

    return runInWorkspace(
      workspaceId,
      async () => {
        switch (name) {
          // ---- Context ----
          case 'whoami': {
            const user = await this.identity.findUserById(actorId);
            return {
              userId: actorId,
              email: user?.email ?? null,
              displayName: user?.displayName ?? null,
              activeWorkspaceId: workspaceId,
              workspaceRole,
              allowedWorkspaceIds: principal.allowedWorkspaceIds,
            };
          }
          case 'list_projects': {
            const ids = await this.projects.getUserProjectIds(actorId);
            return this.projects.getProjectsByIds(ids);
          }
          case 'get_project_options': {
            const projectId = str(args, 'projectId');
            await this.projects.ensurePermission(
              projectId,
              actorId,
              'ProjectRead',
            );
            const [statuses, labels, memberIds] = await Promise.all([
              this.projects.getStatuses(projectId),
              this.projects.getLabels(projectId),
              this.projects.getProjectMemberIds(projectId),
            ]);
            const users = await this.identity.findUsersByIds(memberIds);
            return {
              statuses,
              labels,
              members: users.map((u) => ({
                id: u.id,
                displayName: u.displayName,
                email: u.email,
              })),
            };
          }
          case 'list_workspace_members': {
            const members = await this.workspaces.listActiveMembers(workspaceId);
            const users = await this.identity.findUsersByIds(
              members.map((m) => m.userId),
            );
            const byId = new Map(users.map((u) => [u.id, u]));
            return members.map((m) => ({
              userId: m.userId,
              role: m.role,
              displayName: byId.get(m.userId)?.displayName ?? null,
              email: byId.get(m.userId)?.email ?? null,
            }));
          }

          // ---- Tasks ----
          case 'list_tasks':
            return this.workItems.listProjectItems(actorId, str(args, 'projectId'), {
              sprintId: optStr(args, 'sprintId'),
              assigneeId: optStr(args, 'assigneeId'),
              type: optStr(args, 'type') as WorkItemType | undefined,
              archived: args.archived === true,
              page: optNum(args, 'page') ?? 1,
              pageSize: Math.min(100, optNum(args, 'pageSize') ?? 50),
            });
          case 'get_my_tasks':
            return this.workItems.getMyItems(actorId);
          case 'search_tasks':
            return this.workItems.searchItems(actorId, {
              q: str(args, 'q'),
              limit: Math.min(50, optNum(args, 'limit') ?? 20),
            });
          case 'get_task': {
            const key = optStr(args, 'key');
            if (key) return this.workItems.getItemByKey(actorId, key);
            return this.workItems.getItemById(actorId, idOrKey(args));
          }
          case 'get_work_item_template': {
            const templates = await this.workItems.listTemplates(
              actorId,
              str(args, 'projectId'),
            );
            const typeFilter = optStr(args, 'type');
            return typeFilter
              ? templates.filter((t) => t.type === typeFilter)
              : templates;
          }
          case 'create_task': {
            const input: CreateWorkItemInput = {
              projectId: str(args, 'projectId'),
              type: str(args, 'type') as WorkItemType,
              title: str(args, 'title'),
              description: optStr(args, 'description') ?? null,
              priority: (optStr(args, 'priority') as WorkItemPriority) ?? 'Medium',
              assigneeId: optStr(args, 'assigneeId') ?? null,
              parentId: optStr(args, 'parentId') ?? null,
              storyPoints: optNum(args, 'storyPoints') ?? null,
            };
            return this.workItems.createItem(actorId, input);
          }
          case 'create_child_tasks': {
            const rawItems = Array.isArray(args.items) ? args.items : [];
            const items = rawItems.map((entry) => {
              const r =
                entry && typeof entry === 'object'
                  ? (entry as Record<string, unknown>)
                  : {};
              return {
                title: str(r, 'title'),
                // Omitted type follows the parent, as in the REST endpoint.
                type: optStr(r, 'type') as WorkItemType | undefined,
                priority: (optStr(r, 'priority') as WorkItemPriority) ?? 'Medium',
                description: optStr(r, 'description') ?? null,
                assigneeId: optStr(r, 'assigneeId') ?? null,
                storyPoints: optNum(r, 'storyPoints') ?? null,
              };
            });
            return this.workItems.batchCreateChildren(
              actorId,
              str(args, 'parentId'),
              { items },
            );
          }
          case 'update_task': {
            const patch: UpdateWorkItemInput = {};
            if (args.title !== undefined) patch.title = str(args, 'title');
            if (args.description !== undefined)
              patch.description = optStr(args, 'description') ?? null;
            if (args.statusId !== undefined)
              patch.statusId = str(args, 'statusId');
            if (args.priority !== undefined)
              patch.priority = str(args, 'priority') as WorkItemPriority;
            if (args.assigneeId !== undefined)
              patch.assigneeId = optStr(args, 'assigneeId') ?? null;
            if (args.storyPoints !== undefined)
              patch.storyPoints = optNum(args, 'storyPoints') ?? null;
            return this.workItems.updateItem(actorId, str(args, 'id'), patch);
          }
          case 'archive_task':
            return this.workItems.archiveItem(actorId, str(args, 'id'));
          case 'unarchive_task':
            return this.workItems.unarchiveItem(actorId, str(args, 'id'));
          case 'delete_task':
            await this.workItems.deleteItem(actorId, str(args, 'id'));
            return { deleted: true };
          case 'add_task_link':
            return this.workItems.addItemLink(actorId, str(args, 'workItemId'), {
              targetId: str(args, 'targetId'),
              linkType: str(args, 'linkType') as CreateWorkItemLinkInput['linkType'],
            });
          case 'remove_task_link':
            await this.workItems.removeItemLink(
              actorId,
              str(args, 'workItemId'),
              str(args, 'linkId'),
            );
            return { deleted: true };
          case 'set_task_labels':
            return this.workItems.setItemLabels(actorId, str(args, 'id'), {
              labelIds: strArr(args, 'labelIds'),
            });
          case 'add_task_comment':
          case 'add_bug_comment':
            return this.collaboration.createComment(
              actorId,
              str(args, 'workItemId'),
              { body: optStr(args, 'body') ?? str(args, 'content') },
            );
          case 'update_task_comment':
            return this.collaboration.updateComment(
              actorId,
              str(args, 'workItemId'),
              str(args, 'commentId'),
              { body: optStr(args, 'body') ?? str(args, 'content') },
            );
          case 'delete_task_comment':
            await this.collaboration.deleteComment(
              actorId,
              str(args, 'workItemId'),
              str(args, 'commentId'),
            );
            return { deleted: true };
          case 'log_task_time':
          case 'log_bug_time':
            return this.workItems.logItemTime(actorId, str(args, 'workItemId'), {
              hours: num(args, 'hours'),
              description: optStr(args, 'description'),
            });
          case 'update_time_log':
            return this.workItems.updateItemTimeLog(
              actorId,
              str(args, 'workItemId'),
              str(args, 'timeLogId'),
              {
                hours: optNum(args, 'hours'),
                description: optStr(args, 'description'),
              },
            );
          case 'delete_time_log':
            await this.workItems.deleteItemTimeLog(
              actorId,
              str(args, 'workItemId'),
              str(args, 'timeLogId'),
            );
            return { deleted: true };

          // ---- Bugs ----
          case 'list_bugs':
            return this.workItems.listProjectItems(actorId, str(args, 'projectId'), {
              type: 'Bug',
              archived: false,
              page: optNum(args, 'page') ?? 1,
              pageSize: Math.min(100, optNum(args, 'pageSize') ?? 50),
            });
          case 'get_bug': {
            const key = optStr(args, 'key');
            return key
              ? this.workItems.getItemByKey(actorId, key)
              : this.workItems.getItemById(actorId, idOrKey(args));
          }
          case 'get_bug_context': {
            const id = str(args, 'id');
            const [bug, comments, links, activity] = await Promise.all([
              this.workItems.getItemById(actorId, id),
              this.collaboration.listComments(actorId, id),
              this.workItems.listItemLinks(actorId, id),
              this.collaboration.listActivity(actorId, id),
            ]);
            return { bug, comments, links, activity };
          }
          case 'search_bugs': {
            const found = await this.workItems.searchItems(actorId, {
              q: str(args, 'q'),
              limit: Math.min(50, optNum(args, 'limit') ?? 20),
            });
            return found.filter((i) => i.type === 'Bug');
          }
          case 'get_my_bugs': {
            const mine = await this.workItems.getMyItems(actorId);
            return mine.filter((i) => i.type === 'Bug');
          }
          case 'update_bug_status':
            return this.workItems.moveItem(actorId, str(args, 'id'), {
              statusId: str(args, 'statusId'),
              order: 0,
            });

          // ---- Sprints ----
          case 'list_sprints':
            return this.planning.listSprintsForUser(
              actorId,
              str(args, 'projectId'),
              optStr(args, 'status') as SprintStatus | undefined,
            );
          case 'get_sprint':
            return this.planning.getSprintForUser(actorId, str(args, 'sprintId'));
          case 'create_sprint': {
            const now = new Date();
            const twoWeeks = new Date(now.getTime() + 14 * 86_400_000);
            const input: CreateSprintInput = {
              name: str(args, 'name'),
              goal: optStr(args, 'goal') ?? null,
              startDate: optStr(args, 'startDate') ?? now.toISOString(),
              endDate: optStr(args, 'endDate') ?? twoWeeks.toISOString(),
            };
            return this.planning.createSprintForUser(
              actorId,
              str(args, 'projectId'),
              input,
            );
          }
          case 'update_sprint': {
            const input: UpdateSprintInput = {
              name: optStr(args, 'name'),
              goal: optStr(args, 'goal'),
              startDate: optStr(args, 'startDate'),
              endDate: optStr(args, 'endDate'),
            };
            return this.planning.updateSprintForUser(
              actorId,
              str(args, 'sprintId'),
              input,
            );
          }
          case 'start_sprint':
            return this.planning.startSprintForUser(actorId, str(args, 'sprintId'));
          case 'close_sprint':
            return this.planning.closeSprintForUser(actorId, str(args, 'sprintId'));
          case 'add_items_to_sprint':
            return this.planning.addItemsToSprintForUser(
              actorId,
              str(args, 'sprintId'),
              strArr(args, 'workItemIds'),
            );
          case 'remove_item_from_sprint':
            await this.planning.removeItemFromSprintForUser(
              actorId,
              str(args, 'sprintId'),
              str(args, 'workItemId'),
            );
            return { removed: true };

          // ---- Testing ----
          case 'list_test_cases':
            return this.testing.listCases(
              actorId,
              str(args, 'projectId'),
              optStr(args, 'workItemId'),
            );
          case 'get_test_case':
            return this.testing.getCase(
              actorId,
              str(args, 'projectId'),
              str(args, 'id'),
            );
          case 'create_test_case':
            return this.testing.createCase(actorId, str(args, 'projectId'), {
              title: str(args, 'title'),
              description: optStr(args, 'description') ?? null,
              preconditions: optStr(args, 'preconditions') ?? null,
              steps: Array.isArray(args.steps)
                ? args.steps.map((s, idx) => {
                    const obj =
                      s && typeof s === 'object'
                        ? (s as Record<string, unknown>)
                        : {};
                    return {
                      order: optNum(obj, 'order') ?? idx,
                      action:
                        optStr(obj, 'action') ??
                        (typeof s === 'string' ? s : `Step ${idx + 1}`),
                      expected: optStr(obj, 'expected') ?? '',
                    };
                  })
                : [],
              priority:
                (optStr(args, 'priority') as CreateTestCaseInput['priority']) ??
                'Medium',
              type:
                (optStr(args, 'type') as CreateTestCaseInput['type']) ??
                'Functional',
              automationStatus:
                (optStr(
                  args,
                  'automationStatus',
                ) as CreateTestCaseInput['automationStatus']) ?? 'Manual',
              workItemId: optStr(args, 'workItemId') ?? null,
            });
          case 'update_test_case':
            return this.testing.updateCase(
              actorId,
              str(args, 'projectId'),
              str(args, 'id'),
              {
                title: optStr(args, 'title'),
                description: optStr(args, 'description'),
                priority: optStr(args, 'priority') as
                  | UpdateTestCaseInput['priority']
                  | undefined,
              },
            );
          case 'delete_test_case':
            await this.testing.deleteCase(
              actorId,
              str(args, 'projectId'),
              str(args, 'id'),
            );
            return { deleted: true };
          case 'list_test_runs':
            return this.testing.listRuns(actorId, str(args, 'projectId'));
          case 'get_test_run':
            return this.testing.getRun(
              actorId,
              str(args, 'projectId'),
              str(args, 'id'),
            );
          case 'create_test_run':
            return this.testing.createRun(actorId, str(args, 'projectId'), {
              name: str(args, 'name'),
              environment:
                (optStr(
                  args,
                  'environment',
                ) as CreateTestRunInput['environment']) ?? 'QC',
              sprintId: optStr(args, 'sprintId') ?? null,
              testCaseIds: Array.isArray(args.testCaseIds)
                ? strArr(args, 'testCaseIds')
                : [],
            } satisfies CreateTestRunInput);
          case 'update_test_run':
            return this.testing.updateRun(
              actorId,
              str(args, 'projectId'),
              str(args, 'id'),
              {
                name: optStr(args, 'name'),
                status: optStr(args, 'status') as
                  | UpdateTestRunInput['status']
                  | undefined,
              },
            );
          case 'delete_test_run':
            await this.testing.deleteRun(
              actorId,
              str(args, 'projectId'),
              str(args, 'id'),
            );
            return { deleted: true };
          case 'list_test_results':
            return this.testing.listResults(actorId, str(args, 'projectId'), {
              testCaseId: optStr(args, 'testCaseId'),
              testRunId: optStr(args, 'testRunId'),
            });
          case 'record_test_result':
            return this.testing.recordResult(actorId, str(args, 'projectId'), {
              testCaseId: str(args, 'testCaseId'),
              testRunId: optStr(args, 'testRunId') ?? null,
              status: str(args, 'status') as CreateTestResultInput['status'],
              environment:
                (optStr(
                  args,
                  'environment',
                ) as CreateTestResultInput['environment']) ?? 'QC',
              notes: optStr(args, 'notes') ?? null,
            });
          case 'delete_test_result':
            await this.testing.deleteResult(
              actorId,
              str(args, 'projectId'),
              str(args, 'id'),
            );
            return { deleted: true };

          // ---- Wiki ----
          case 'list_wiki_pages':
            return this.wiki.getTree(actorId, str(args, 'projectId'));
          case 'get_wiki_page':
            return this.wiki.getPage(
              actorId,
              str(args, 'projectId'),
              str(args, 'pageId'),
            );
          case 'create_wiki_page':
            return this.wiki.createPage(actorId, str(args, 'projectId'), {
              title: str(args, 'title'),
              content: optStr(args, 'content') ?? '',
              parentId: optStr(args, 'parentId') ?? null,
            });
          case 'update_wiki_page':
            return this.wiki.updatePage(
              actorId,
              str(args, 'projectId'),
              str(args, 'pageId'),
              {
                title: optStr(args, 'title'),
                content: optStr(args, 'content'),
              },
            );
          case 'move_wiki_page':
            return this.wiki.movePage(
              actorId,
              str(args, 'projectId'),
              str(args, 'pageId'),
              {
                newParentId: optStr(args, 'newParentId') ?? null,
                newSortOrder: num(args, 'newSortOrder'),
              },
            );
          case 'delete_wiki_page':
            await this.wiki.deletePage(
              actorId,
              str(args, 'projectId'),
              str(args, 'pageId'),
            );
            return { deleted: true };

          // ---- Statistics ----
          case 'get_workspace_stats': {
            const [projectIds, members] = await Promise.all([
              this.projects.getUserProjectIds(actorId),
              this.workspaces.listActiveMembers(workspaceId),
            ]);
            const healthList = await Promise.all(
              projectIds
                .slice(0, 20)
                .map((pid) => this.analytics.getProjectHealth(actorId, pid)),
            );
            return {
              workspaceId,
              accessibleProjects: projectIds.length,
              activeMembers: members.length,
              projects: healthList,
            };
          }
          case 'get_project_stats':
            return this.analytics.getProjectHealth(
              actorId,
              str(args, 'projectId'),
            );
          case 'get_sprint_stats':
            return this.analytics.getSprintHealth(
              actorId,
              str(args, 'sprintId'),
            );
          case 'get_member_stats': {
            const targetUserId = optStr(args, 'userId');
            const period = optStr(args, 'period');
            const projectId = optStr(args, 'projectId');
            if (!targetUserId || targetUserId === actorId) {
              return this.analytics.getMyPerformance(actorId, period, projectId);
            }
            return this.analytics.getMemberPerformance(
              actorId,
              targetUserId,
              period,
              projectId,
            );
          }
          case 'get_project_member_stats': {
            const list = await this.analytics.getProjectMemberPerformance(
              actorId,
              str(args, 'projectId'),
              optStr(args, 'period'),
            );
            const target = str(args, 'userId');
            return list.find((m) => m.userId === target) ?? null;
          }
          case 'list_project_member_stats':
            return this.analytics.getProjectMemberPerformance(
              actorId,
              str(args, 'projectId'),
              optStr(args, 'period'),
            );
          case 'list_workspace_member_stats':
            return this.analytics.listWorkspacePerformanceScores(
              actorId,
              optStr(args, 'period'),
            );
          case 'get_performance_settings':
            return this.analytics.getPerformanceSettings();
          default:
            throw new BadRequestError(`Unhandled tool '${name}'.`);
        }
      },
      workspaceRole as
        | 'WorkspaceOwner'
        | 'WorkspaceAdmin'
        | 'WorkspaceMember'
        | 'WorkspaceStakeholder',
    );
  }
}
