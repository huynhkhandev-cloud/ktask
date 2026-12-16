import { Inject, Injectable, Logger } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';
import type {
  AgentDeliveryRiskInput,
  AgentEpicBreakdownInput,
  AgentQueryBuilderInput,
  AgentSprintPlannerInput,
  AgentWorkItemDraftInput,
  AgUiEvent,
  AiEnhanceDescriptionInput,
  AiGenerateAcInput,
  AiGenerateStandupInput,
  AiSummarizeSprintInput,
  AiSummarizeWorkItemInput,
  AiTextAssistResponse,
  DeliveryRiskProposal,
  EpicStoryProposal,
  QueryBuilderProposal,
  SprintPlanProposalItem,
  WorkItemDraftProposal,
} from '@ktask/contracts';
import { NotFoundError } from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { LLM_CLIENT, type LlmClient } from '../../../../core/ports/llm-client';
import { AnalyticsFacade } from '../../../analytics';
import { IdentityFacade } from '../../../identity';
import { PlanningFacade } from '../../../planning';
import { ProjectsFacade } from '../../../projects';
import { WorkItemsFacade } from '../../../work-items';
import {
  frameUntrustedData,
  MAX_AGENT_STEPS,
  MAX_AGENT_TIMEOUT_MS,
  MAX_AGENT_TOKENS,
  PROMPT_VERSIONS,
  snapToFibonacci,
  SYSTEM_SECURITY_GUARD,
} from '../../domain/ai-prompts';

export type AgUiEmitter = (event: AgUiEvent) => void;

@Injectable()
export class AiUseCase {
  private readonly logger = new Logger(AiUseCase.name);

  constructor(
    @Inject(LLM_CLIENT) private readonly llm: LlmClient,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly projects: ProjectsFacade,
    private readonly workItems: WorkItemsFacade,
    private readonly planning: PlanningFacade,
    private readonly analytics: AnalyticsFacade,
    private readonly identity: IdentityFacade,
  ) {}

  // ---- Text Assists (/api/ai/*) ----

  async summarizeSprint(
    actorId: string,
    input: AiSummarizeSprintInput,
  ): Promise<AiTextAssistResponse> {
    await this.projects.ensurePermission(input.projectId, actorId, 'AiAssist');
    const sprint = await this.planning.getSprintForUser(actorId, input.sprintId);
    if (sprint.projectId !== input.projectId) {
      throw new NotFoundError('Sprint not found in this project.');
    }
    await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

    const items = await this.workItems.listProjectItems(
      actorId,
      input.projectId,
      { sprintId: input.sprintId, archived: false, page: 1, pageSize: 100 },
    );
    const context = items.items
      .map((i) => `- [${i.key}] (${i.type}, ${i.priority}) ${i.title}`)
      .join('\n');

    const res = await this.llm.generateText({
      systemPrompt: `${SYSTEM_SECURITY_GUARD} Summarize the sprint progress, highlights, and blockers concisely.`,
      userPrompt:
        `Sprint: ${frameUntrustedData('sprint_name', sprint.name)}\n` +
        `Goal: ${frameUntrustedData('sprint_goal', sprint.goal ?? 'None')}\n` +
        `Items (${items.total}):\n${frameUntrustedData('sprint_items', context || 'No items yet.')}`,
      maxTokens: MAX_AGENT_TOKENS,
      timeoutMs: MAX_AGENT_TIMEOUT_MS,
    });
    this.logUsage('summarize-sprint', res.model, res.promptTokens, res.completionTokens);
    return {
      text: res.text,
      promptVersion: PROMPT_VERSIONS.summarizeSprint,
      model: res.model,
    };
  }

  async summarizeWorkItem(
    actorId: string,
    input: AiSummarizeWorkItemInput,
  ): Promise<AiTextAssistResponse> {
    const item = await this.workItems.getItemById(actorId, input.workItemId);
    await this.projects.ensurePermission(item.projectId, actorId, 'AiAssist');
    await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

    const res = await this.llm.generateText({
      systemPrompt: `${SYSTEM_SECURITY_GUARD} Produce a concise 3-bullet summary of the work item.`,
      userPrompt:
        `Key: ${item.key} (${item.type}, ${item.priority})\n` +
        `Title: ${frameUntrustedData('title', item.title)}\n` +
        `Description: ${frameUntrustedData('description', item.description ?? '')}`,
      maxTokens: 600,
      timeoutMs: MAX_AGENT_TIMEOUT_MS,
    });
    this.logUsage('summarize-work-item', res.model, res.promptTokens, res.completionTokens);
    return {
      text: res.text,
      promptVersion: PROMPT_VERSIONS.summarizeWorkItem,
      model: res.model,
    };
  }

  async enhanceDescription(
    actorId: string,
    input: AiEnhanceDescriptionInput,
  ): Promise<AiTextAssistResponse> {
    await this.projects.ensurePermission(input.projectId, actorId, 'AiAssist');
    await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

    const res = await this.llm.generateText({
      systemPrompt: `${SYSTEM_SECURITY_GUARD} Rewrite and structure the work item description clearly (Context, Goal, Implementation Notes) in markdown.`,
      userPrompt:
        `Type: ${input.type}\n` +
        `Title: ${frameUntrustedData('title', input.title)}\n` +
        `Draft: ${frameUntrustedData('draft', input.description)}`,
      maxTokens: MAX_AGENT_TOKENS,
      timeoutMs: MAX_AGENT_TIMEOUT_MS,
    });
    this.logUsage('enhance-description', res.model, res.promptTokens, res.completionTokens);
    return {
      text: res.text,
      promptVersion: PROMPT_VERSIONS.enhanceDescription,
      model: res.model,
    };
  }

  async generateAcceptanceCriteria(
    actorId: string,
    input: AiGenerateAcInput,
  ): Promise<AiTextAssistResponse> {
    await this.projects.ensurePermission(input.projectId, actorId, 'AiAssist');
    await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

    const res = await this.llm.generateText({
      systemPrompt: `${SYSTEM_SECURITY_GUARD} Generate 3 to 6 testable Given/When/Then acceptance criteria bullet points.`,
      userPrompt:
        `Title: ${frameUntrustedData('title', input.title)}\n` +
        `Description: ${frameUntrustedData('description', input.description)}`,
      maxTokens: 800,
      timeoutMs: MAX_AGENT_TIMEOUT_MS,
    });
    this.logUsage('generate-ac', res.model, res.promptTokens, res.completionTokens);
    return {
      text: res.text,
      promptVersion: PROMPT_VERSIONS.generateAc,
      model: res.model,
    };
  }

  async generateStandup(
    actorId: string,
    input: AiGenerateStandupInput,
  ): Promise<AiTextAssistResponse> {
    await this.projects.ensurePermission(input.projectId, actorId, 'AiAssist');
    await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

    const list = await this.workItems.listProjectItems(
      actorId,
      input.projectId,
      {
        sprintId: input.sprintId,
        assigneeId: actorId,
        archived: false,
        page: 1,
        pageSize: 50,
      },
    );
    const lines = list.items
      .map((i) => `- [${i.key}] (${i.priority}) ${i.title}`)
      .join('\n');

    const res = await this.llm.generateText({
      systemPrompt: `${SYSTEM_SECURITY_GUARD} Draft a short standup update with Yesterday, Today, and Blockers sections.`,
      userPrompt: `Assigned items:\n${frameUntrustedData('assigned_items', lines || 'No assigned items.')}`,
      maxTokens: 700,
      timeoutMs: MAX_AGENT_TIMEOUT_MS,
    });
    this.logUsage('generate-standup', res.model, res.promptTokens, res.completionTokens);
    return {
      text: res.text,
      promptVersion: PROMPT_VERSIONS.generateStandup,
      model: res.model,
    };
  }

  // ---- Propose-Only Streaming Agents (/api/agents/*, AG-UI SSE) ----
  // Every tool helper re-checks caller authorization and NEVER writes to DB.

  async streamWorkItemDraftAgent(
    actorId: string,
    input: AgentWorkItemDraftInput,
    emit: AgUiEmitter,
    signal?: AbortSignal,
  ): Promise<void> {
    const runId = uuidv7();
    emit(this.evt('RUN_STARTED', runId));
    try {
      await this.projects.ensurePermission(input.projectId, actorId, 'AiAssist');
      await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

      let steps = 0;
      const readProjectContext = async () => {
        steps += 1;
        this.assertStepBudget(steps, signal);
        emit(this.evt('TOOL_CALL_START', runId, { toolName: 'read_project_options' }));
        // Re-check auth inside tool with caller identity
        await this.projects.ensurePermission(input.projectId, actorId, 'ProjectRead');
        const [statuses, labels, sprints, memberIds, epics] = await Promise.all([
          this.projects.getStatuses(input.projectId),
          this.projects.getLabels(input.projectId),
          this.planning.listSprintsForUser(actorId, input.projectId),
          this.projects.getProjectMemberIds(input.projectId),
          this.workItems.listProjectItems(actorId, input.projectId, {
            type: 'Epic',
            archived: false,
            page: 1,
            pageSize: 20,
          }),
        ]);
        const users = await this.identity.findUsersByIds(memberIds);
        emit(this.evt('TOOL_CALL_END', runId, { toolName: 'read_project_options' }));
        return { statuses, labels, sprints, users, epics: epics.items };
      };

      const ctx = await readProjectContext();
      this.assertStepBudget(steps + 1, signal);

      const defaultStatus = ctx.statuses[0]?.id ?? null;
      const activeSprint = ctx.sprints.find((s) => s.status === 'Active') ?? null;

      const fallback = (): WorkItemDraftProposal => {
        const lower = input.prompt.toLowerCase();
        const type = lower.includes('bug') || lower.includes('fix')
          ? 'Bug'
          : lower.includes('epic')
            ? 'Epic'
            : lower.includes('story')
              ? 'Story'
              : 'Task';
        const priority =
          lower.includes('urgent') || lower.includes('critical')
            ? 'Critical'
            : lower.includes('high')
              ? 'High'
              : 'Medium';
        const matchedParent = ctx.epics.find((e) =>
          lower.includes(e.title.toLowerCase()),
        );
        return {
          type,
          title: input.prompt.split('\n')[0].trim().slice(0, 140),
          description: `Proposed from prompt:\n\n${input.prompt}\n\n### Acceptance Criteria\n- [ ] Verified in review\n- [ ] Covered by automated tests`,
          priority,
          storyPoints: 3,
          statusId: defaultStatus,
          sprintId: activeSprint?.id ?? null,
          assigneeId: null,
          parentId: matchedParent?.id ?? null,
          labelIds: [],
        };
      };

      const res = await this.llm.generateJson<WorkItemDraftProposal>({
        systemPrompt: `${SYSTEM_SECURITY_GUARD} Propose a single work item JSON object matching {type,title,description,priority,storyPoints,statusId,sprintId,assigneeId,parentId,labelIds}. Use only IDs provided.`,
        userPrompt:
          `User request: ${frameUntrustedData('prompt', input.prompt)}\n` +
          `Statuses: ${JSON.stringify(ctx.statuses.map((s) => ({ id: s.id, name: s.name })))}\n` +
          `Sprints: ${JSON.stringify(ctx.sprints.map((s) => ({ id: s.id, name: s.name, status: s.status })))}\n` +
          `Members: ${JSON.stringify(ctx.users.map((u) => ({ id: u.id, name: u.displayName })))}\n` +
          `Labels: ${JSON.stringify(ctx.labels.map((l) => ({ id: l.id, name: l.name })))}\n` +
          `Parents: ${JSON.stringify(ctx.epics.map((e) => ({ id: e.id, title: e.title })))}`,
        maxTokens: MAX_AGENT_TOKENS,
        timeoutMs: MAX_AGENT_TIMEOUT_MS,
        signal,
        fallback,
        parse: (raw) => {
          const r =
            raw && typeof raw === 'object'
              ? (raw as Record<string, unknown>)
              : {};
          const fb = fallback();
          return {
            type:
              typeof r.type === 'string' &&
              ['Epic', 'Story', 'Task', 'Bug', 'Subtask'].includes(r.type)
                ? (r.type as WorkItemDraftProposal['type'])
                : fb.type,
            title:
              typeof r.title === 'string' && r.title.trim()
                ? r.title.trim()
                : fb.title,
            description:
              typeof r.description === 'string'
                ? r.description
                : fb.description,
            priority:
              typeof r.priority === 'string' &&
              ['Critical', 'High', 'Medium', 'Low'].includes(r.priority)
                ? (r.priority as WorkItemDraftProposal['priority'])
                : fb.priority,
            storyPoints:
              typeof r.storyPoints === 'number'
                ? snapToFibonacci(r.storyPoints)
                : fb.storyPoints,
            statusId:
              typeof r.statusId === 'string' &&
              ctx.statuses.some((s) => s.id === r.statusId)
                ? r.statusId
                : fb.statusId,
            sprintId:
              typeof r.sprintId === 'string' &&
              ctx.sprints.some((s) => s.id === r.sprintId)
                ? r.sprintId
                : fb.sprintId,
            assigneeId:
              typeof r.assigneeId === 'string' &&
              ctx.users.some((u) => u.id === r.assigneeId)
                ? r.assigneeId
                : null,
            parentId:
              typeof r.parentId === 'string' &&
              ctx.epics.some((e) => e.id === r.parentId)
                ? r.parentId
                : fb.parentId,
            labelIds: Array.isArray(r.labelIds)
              ? r.labelIds.filter(
                  (id): id is string =>
                    typeof id === 'string' && ctx.labels.some((l) => l.id === id),
                )
              : [],
          };
        },
      });

      this.logUsage('agent:work-item-draft', res.model, res.promptTokens, res.completionTokens);
      emit(
        this.evt('TEXT_MESSAGE_CONTENT', runId, {
          delta: `Drafted ${res.data.type}: ${res.data.title}`,
        }),
      );
      emit(
        this.evt('STATE_SNAPSHOT', runId, {
          snapshot: {
            kind: 'work-item-draft',
            promptVersion: PROMPT_VERSIONS.workItemDraft,
            proposal: res.data,
          },
        }),
      );
      emit(this.evt('RUN_FINISHED', runId));
    } catch (err) {
      this.emitError(emit, runId, err);
    }
  }

  async streamEpicBreakdownAgent(
    actorId: string,
    input: AgentEpicBreakdownInput,
    emit: AgUiEmitter,
    signal?: AbortSignal,
  ): Promise<void> {
    const runId = uuidv7();
    emit(this.evt('RUN_STARTED', runId));
    try {
      await this.projects.ensurePermission(input.projectId, actorId, 'AiAssist');
      await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

      emit(this.evt('TOOL_CALL_START', runId, { toolName: 'read_epic_and_children' }));
      await this.projects.ensurePermission(input.projectId, actorId, 'ProjectRead');
      const epic = await this.workItems.getItemById(actorId, input.epicId);
      if (epic.projectId !== input.projectId) {
        throw new NotFoundError('Epic not found in this project.');
      }
      const existingChildren = await this.workItems.listProjectItems(
        actorId,
        input.projectId,
        { parentId: epic.id, archived: false, page: 1, pageSize: 50 },
      );
      emit(this.evt('TOOL_CALL_END', runId, { toolName: 'read_epic_and_children' }));
      this.assertStepBudget(2, signal);

      const fallback = (): EpicStoryProposal[] => [
        {
          title: `${epic.title}: Core data model & API`,
          description: `Implement backend schema, validation, and endpoints for ${epic.key}.`,
          acceptanceCriteria: [
            'Given valid input, API persists and returns expected DTO',
            'Unauthorized callers receive 403',
          ],
          priority: 'High',
          storyPoints: 5,
        },
        {
          title: `${epic.title}: User interface & flows`,
          description: `Build responsive UI views and empty/error states for ${epic.key}.`,
          acceptanceCriteria: [
            'Given user opens page, data loads and mutations reflect cleanly',
            'Keyboard and mobile layouts pass accessibility check',
          ],
          priority: 'Medium',
          storyPoints: 3,
        },
        {
          title: `${epic.title}: Automated tests & monitoring`,
          description: `Add unit and end-to-end verification covering edge cases for ${epic.key}.`,
          acceptanceCriteria: [
            'All happy path and permission error cases are automated',
          ],
          priority: 'Medium',
          storyPoints: 2,
        },
      ];

      const res = await this.llm.generateJson<EpicStoryProposal[]>({
        systemPrompt: `${SYSTEM_SECURITY_GUARD} Break the epic into 3-6 independent user stories as a JSON array of {title,description,acceptanceCriteria,priority,storyPoints (1|2|3|5|8|13)}.`,
        userPrompt:
          `Epic [${epic.key}]: ${frameUntrustedData('epic_title', epic.title)}\n` +
          `Description: ${frameUntrustedData('epic_desc', epic.description ?? '')}\n` +
          `Existing children: ${frameUntrustedData('children', existingChildren.items.map((c) => c.title).join('; ') || 'None')}\n` +
          `Guidance: ${frameUntrustedData('guidance', input.guidance ?? '')}`,
        maxTokens: MAX_AGENT_TOKENS,
        timeoutMs: MAX_AGENT_TIMEOUT_MS,
        signal,
        fallback,
        parse: (raw) => {
          const arr = Array.isArray(raw) ? raw : [];
          if (arr.length === 0) return fallback();
          return arr.slice(0, 8).map((entry, idx) => {
            const r =
              entry && typeof entry === 'object'
                ? (entry as Record<string, unknown>)
                : {};
            return {
              title:
                typeof r.title === 'string' && r.title.trim()
                  ? r.title.trim()
                  : `Story ${idx + 1} for ${epic.key}`,
              description:
                typeof r.description === 'string' ? r.description : '',
              acceptanceCriteria: Array.isArray(r.acceptanceCriteria)
                ? r.acceptanceCriteria.filter(
                    (s): s is string => typeof s === 'string',
                  )
                : [],
              priority:
                typeof r.priority === 'string' &&
                ['Critical', 'High', 'Medium', 'Low'].includes(r.priority)
                  ? (r.priority as EpicStoryProposal['priority'])
                  : 'Medium',
              storyPoints: snapToFibonacci(r.storyPoints),
            };
          });
        },
      });

      this.logUsage('agent:epic-breakdown', res.model, res.promptTokens, res.completionTokens);
      emit(
        this.evt('TEXT_MESSAGE_CONTENT', runId, {
          delta: `Proposed ${res.data.length} stories for ${epic.key}.`,
        }),
      );
      emit(
        this.evt('STATE_SNAPSHOT', runId, {
          snapshot: {
            kind: 'epic-breakdown',
            promptVersion: PROMPT_VERSIONS.epicBreakdown,
            epicId: epic.id,
            proposals: res.data,
          },
        }),
      );
      emit(this.evt('RUN_FINISHED', runId));
    } catch (err) {
      this.emitError(emit, runId, err);
    }
  }

  async streamSprintPlannerAgent(
    actorId: string,
    input: AgentSprintPlannerInput,
    emit: AgUiEmitter,
    signal?: AbortSignal,
  ): Promise<void> {
    const runId = uuidv7();
    emit(this.evt('RUN_STARTED', runId));
    try {
      await this.projects.ensurePermission(
        input.projectId,
        actorId,
        'AiPlanning',
      );
      await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

      emit(this.evt('TOOL_CALL_START', runId, { toolName: 'read_sprint_and_backlog' }));
      await this.projects.ensurePermission(input.projectId, actorId, 'ProjectRead');
      const [sprint, backlogPage, capacities] = await Promise.all([
        this.planning.getSprintForUser(actorId, input.sprintId),
        this.workItems.listProjectItems(actorId, input.projectId, {
          archived: false,
          page: 1,
          pageSize: 100,
        }),
        this.planning.listCapacities(input.sprintId),
      ]);
      if (sprint.projectId !== input.projectId) {
        throw new NotFoundError('Sprint not found in this project.');
      }
      const candidates = backlogPage.items.filter(
        (i) => i.sprintId === null && i.type !== 'Epic',
      );
      emit(this.evt('TOOL_CALL_END', runId, { toolName: 'read_sprint_and_backlog' }));
      this.assertStepBudget(2, signal);

      const totalHours = capacities.reduce((s, c) => s + c.capacityHours, 0);
      const targetPoints = totalHours > 0 ? Math.max(8, Math.floor(totalHours / 4)) : 20;

      const priorityRank: Record<string, number> = {
        Critical: 0,
        High: 1,
        Medium: 2,
        Low: 3,
      };
      const fallback = (): SprintPlanProposalItem[] => {
        const sorted = [...candidates].sort(
          (a, b) => (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2),
        );
        const picked: SprintPlanProposalItem[] = [];
        let pts = 0;
        for (const item of sorted) {
          const p = item.storyPoints ?? 2;
          if (picked.length > 0 && pts + p > targetPoints) break;
          pts += p;
          picked.push({
            workItemId: item.id,
            key: item.key,
            title: item.title,
            storyPoints: item.storyPoints,
            reason: `${item.priority} priority backlog item fitting within ${targetPoints}pt capacity budget.`,
          });
          if (picked.length >= 10) break;
        }
        return picked;
      };

      const candidateMap = new Map(candidates.map((c) => [c.id, c]));
      const res = await this.llm.generateJson<SprintPlanProposalItem[]>({
        systemPrompt: `${SYSTEM_SECURITY_GUARD} Select backlog items fitting the sprint capacity as a JSON array of {workItemId, reason}. Only use workItemIds from the candidate list.`,
        userPrompt:
          `Sprint: ${frameUntrustedData('sprint', sprint.name)} | Goal: ${frameUntrustedData('goal', input.goal ?? sprint.goal ?? '')}\n` +
          `Estimated capacity: ${targetPoints} story points\n` +
          `Candidates: ${frameUntrustedData('candidates', JSON.stringify(candidates.map((c) => ({ id: c.id, key: c.key, title: c.title, priority: c.priority, points: c.storyPoints }))))}`,
        maxTokens: MAX_AGENT_TOKENS,
        timeoutMs: MAX_AGENT_TIMEOUT_MS,
        signal,
        fallback,
        parse: (raw) => {
          const arr = Array.isArray(raw) ? raw : [];
          const out: SprintPlanProposalItem[] = [];
          for (const entry of arr) {
            const r =
              entry && typeof entry === 'object'
                ? (entry as Record<string, unknown>)
                : {};
            const id = typeof r.workItemId === 'string' ? r.workItemId : '';
            const c = candidateMap.get(id);
            if (!c) continue;
            out.push({
              workItemId: c.id,
              key: c.key,
              title: c.title,
              storyPoints: c.storyPoints,
              reason:
                typeof r.reason === 'string' && r.reason.trim()
                  ? r.reason.trim()
                  : `${c.priority} priority item aligned with sprint goal.`,
            });
          }
          return out.length > 0 ? out : fallback();
        },
      });

      this.logUsage('agent:sprint-planner', res.model, res.promptTokens, res.completionTokens);
      emit(
        this.evt('TEXT_MESSAGE_CONTENT', runId, {
          delta: `Proposed ${res.data.length} items for ${sprint.name}.`,
        }),
      );
      emit(
        this.evt('STATE_SNAPSHOT', runId, {
          snapshot: {
            kind: 'sprint-planner',
            promptVersion: PROMPT_VERSIONS.sprintPlanner,
            sprintId: sprint.id,
            proposals: res.data,
          },
        }),
      );
      emit(this.evt('RUN_FINISHED', runId));
    } catch (err) {
      this.emitError(emit, runId, err);
    }
  }

  async streamDeliveryRiskAgent(
    actorId: string,
    input: AgentDeliveryRiskInput,
    emit: AgUiEmitter,
    signal?: AbortSignal,
  ): Promise<void> {
    const runId = uuidv7();
    emit(this.evt('RUN_STARTED', runId));
    try {
      await this.projects.ensurePermission(input.projectId, actorId, 'AiAssist');
      await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

      emit(this.evt('TOOL_CALL_START', runId, { toolName: 'read_delivery_signals' }));
      await this.projects.ensurePermission(input.projectId, actorId, 'ProjectRead');
      const [health, blocked, sprints] = await Promise.all([
        this.analytics.getProjectHealth(actorId, input.projectId),
        this.analytics.getProjectBlocked(actorId, input.projectId),
        this.planning.listSprintsForUser(actorId, input.projectId, 'Active'),
      ]);
      emit(this.evt('TOOL_CALL_END', runId, { toolName: 'read_delivery_signals' }));
      this.assertStepBudget(2, signal);

      const fallback = (): DeliveryRiskProposal[] => {
        const risks: DeliveryRiskProposal[] = [];
        if (blocked.length > 0) {
          risks.push({
            area: 'Dependencies & Blockers',
            severity: blocked.length >= 3 ? 'High' : 'Medium',
            description: `${blocked.length} work item(s) are currently blocked.`,
            suggestion: 'Unblock upstream dependencies in daily standup or reassign owners.',
            workItemKeys: blocked.slice(0, 10).map((b) => b.key),
          });
        }
        if (health.overdueCount > 0) {
          risks.push({
            area: 'Schedule Slippage',
            severity: health.overdueCount >= 5 ? 'Critical' : 'High',
            description: `${health.overdueCount} open item(s) are past their due date.`,
            suggestion: 'Triage overdue items and either re-scope or update target dates.',
            workItemKeys: [],
          });
        }
        if (risks.length === 0) {
          risks.push({
            area: 'Delivery Health',
            severity: 'Low',
            description: `Project health looks steady across ${sprints.length} active sprint(s) with ${health.openCount + health.doneCount} tracked items.`,
            suggestion: 'Continue monitoring WIP limits and sprint burndown.',
            workItemKeys: [],
          });
        }
        return risks;
      };

      const res = await this.llm.generateJson<DeliveryRiskProposal[]>({
        systemPrompt: `${SYSTEM_SECURITY_GUARD} Identify top delivery risks as a JSON array of {area,severity(Low|Medium|High|Critical),description,suggestion,workItemKeys}.`,
        userPrompt:
          `Health: ${JSON.stringify(health)}\n` +
          `Blocked: ${frameUntrustedData('blocked', JSON.stringify(blocked.slice(0, 20)))}\n` +
          `Active Sprints: ${frameUntrustedData('sprints', JSON.stringify(sprints.map((s) => ({ name: s.name, endDate: s.endDate }))))}`,
        maxTokens: MAX_AGENT_TOKENS,
        timeoutMs: MAX_AGENT_TIMEOUT_MS,
        signal,
        fallback,
        parse: (raw) => {
          const arr = Array.isArray(raw) ? raw : [];
          if (arr.length === 0) return fallback();
          return arr.slice(0, 6).map((entry) => {
            const r =
              entry && typeof entry === 'object'
                ? (entry as Record<string, unknown>)
                : {};
            return {
              area: typeof r.area === 'string' ? r.area : 'Delivery',
              severity:
                typeof r.severity === 'string' &&
                ['Low', 'Medium', 'High', 'Critical'].includes(r.severity)
                  ? (r.severity as DeliveryRiskProposal['severity'])
                  : 'Medium',
              description:
                typeof r.description === 'string' ? r.description : '',
              suggestion:
                typeof r.suggestion === 'string' ? r.suggestion : '',
              workItemKeys: Array.isArray(r.workItemKeys)
                ? r.workItemKeys.filter((k): k is string => typeof k === 'string')
                : [],
            };
          });
        },
      });

      this.logUsage('agent:delivery-risk', res.model, res.promptTokens, res.completionTokens);
      emit(
        this.evt('TEXT_MESSAGE_CONTENT', runId, {
          delta: `Identified ${res.data.length} delivery risk(s).`,
        }),
      );
      emit(
        this.evt('STATE_SNAPSHOT', runId, {
          snapshot: {
            kind: 'delivery-risk',
            promptVersion: PROMPT_VERSIONS.deliveryRisk,
            proposals: res.data,
          },
        }),
      );
      emit(this.evt('RUN_FINISHED', runId));
    } catch (err) {
      this.emitError(emit, runId, err);
    }
  }

  async streamQueryBuilderAgent(
    actorId: string,
    input: AgentQueryBuilderInput,
    emit: AgUiEmitter,
    signal?: AbortSignal,
  ): Promise<void> {
    const runId = uuidv7();
    emit(this.evt('RUN_STARTED', runId));
    try {
      await this.projects.ensurePermission(input.projectId, actorId, 'AiAssist');
      await this.entitlements.consumeMeter('AiRequestsPerMonth', 1);

      emit(this.evt('TOOL_CALL_START', runId, { toolName: 'read_query_schema' }));
      await this.projects.ensurePermission(input.projectId, actorId, 'ProjectRead');
      const allowedFields = [
        'type',
        'priority',
        'statusId',
        'assigneeId',
        'sprintId',
        'dueDate',
        'createdAt',
        'storyPoints',
        'title',
      ];
      emit(this.evt('TOOL_CALL_END', runId, { toolName: 'read_query_schema' }));
      this.assertStepBudget(2, signal);

      const fallback = (): QueryBuilderProposal => {
        const lower = input.prompt.toLowerCase();
        const filters: Array<{ field: string; operator: string; value?: unknown }> =
          [];
        if (lower.includes('bug')) {
          filters.push({ field: 'type', operator: 'eq', value: 'Bug' });
        }
        if (lower.includes('high') || lower.includes('critical')) {
          filters.push({
            field: 'priority',
            operator: 'eq',
            value: lower.includes('critical') ? 'Critical' : 'High',
          });
        }
        if (lower.includes('overdue')) {
          filters.push({ field: 'dueDate', operator: 'lt', value: '@today' });
        }
        return {
          name: input.prompt.slice(0, 60),
          description: `Generated query for: ${input.prompt}`,
          definition: {
            source: 'WorkItems',
            filters,
            sortBy: 'createdAt',
            sortDirection: 'desc',
            groupBy: lower.includes('priority') ? 'priority' : null,
            chartType: 'Bar',
          },
        };
      };

      const res = await this.llm.generateJson<QueryBuilderProposal>({
        systemPrompt: `${SYSTEM_SECURITY_GUARD} Propose a saved query JSON object {name,description,definition:{source,filters,sortBy,sortDirection,groupBy,chartType}} using only allowed fields: ${allowedFields.join(', ')}.`,
        userPrompt: `Request: ${frameUntrustedData('prompt', input.prompt)}`,
        maxTokens: MAX_AGENT_TOKENS,
        timeoutMs: MAX_AGENT_TIMEOUT_MS,
        signal,
        fallback,
        parse: (raw) => {
          const r =
            raw && typeof raw === 'object'
              ? (raw as Record<string, unknown>)
              : {};
          const fb = fallback();
          const def =
            r.definition && typeof r.definition === 'object'
              ? (r.definition as Record<string, unknown>)
              : {};
          return {
            name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : fb.name,
            description:
              typeof r.description === 'string' ? r.description : fb.description,
            definition: {
              source: def.source === 'TimeLogs' ? 'TimeLogs' : 'WorkItems',
              filters: Array.isArray(def.filters)
                ? (def.filters as QueryBuilderProposal['definition']['filters'])
                : fb.definition.filters,
              sortBy:
                typeof def.sortBy === 'string' ? def.sortBy : fb.definition.sortBy,
              sortDirection: def.sortDirection === 'asc' ? 'asc' : 'desc',
              groupBy:
                typeof def.groupBy === 'string' ? def.groupBy : fb.definition.groupBy,
              chartType:
                typeof def.chartType === 'string'
                  ? def.chartType
                  : fb.definition.chartType,
            },
          };
        },
      });

      this.logUsage('agent:query-builder', res.model, res.promptTokens, res.completionTokens);
      emit(
        this.evt('TEXT_MESSAGE_CONTENT', runId, {
          delta: `Proposed query "${res.data.name}".`,
        }),
      );
      emit(
        this.evt('STATE_SNAPSHOT', runId, {
          snapshot: {
            kind: 'query-builder',
            promptVersion: PROMPT_VERSIONS.queryBuilder,
            proposal: res.data,
          },
        }),
      );
      emit(this.evt('RUN_FINISHED', runId));
    } catch (err) {
      this.emitError(emit, runId, err);
    }
  }

  private assertStepBudget(step: number, signal?: AbortSignal): void {
    if (signal?.aborted) {
      throw new Error('Agent run cancelled by client.');
    }
    if (step > MAX_AGENT_STEPS) {
      throw new Error(`Agent exceeded step budget (${MAX_AGENT_STEPS}).`);
    }
  }

  private evt(
    type: AgUiEvent['type'],
    runId: string,
    extra?: Partial<AgUiEvent>,
  ): AgUiEvent {
    return {
      type,
      runId,
      timestamp: new Date().toISOString(),
      ...extra,
    };
  }

  private emitError(emit: AgUiEmitter, runId: string, err: unknown): void {
    const code =
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      typeof (err as { code?: unknown }).code === 'string'
        ? (err as { code: string }).code
        : undefined;
    emit(
      this.evt('RUN_ERROR', runId, {
        message: err instanceof Error ? err.message : 'Agent run failed.',
        code,
      }),
    );
  }

  /** Logs ONLY usage metadata, NEVER item or prompt content (per F14). */
  private logUsage(
    operation: string,
    model: string,
    promptTokens: number,
    completionTokens: number,
  ): void {
    this.logger.log(
      `AI usage op=${operation} model=${model} promptTokens=${promptTokens} completionTokens=${completionTokens}`,
    );
  }
}
