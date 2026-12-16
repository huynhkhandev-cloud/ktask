import { z } from 'zod';
import { WORK_ITEM_PRIORITIES, WORK_ITEM_TYPES } from './work-items.js';

export const aiSummarizeSprintSchema = z.object({
  projectId: z.string().trim().min(1),
  sprintId: z.string().trim().min(1),
});
export type AiSummarizeSprintInput = z.infer<typeof aiSummarizeSprintSchema>;

export const aiSummarizeWorkItemSchema = z.object({
  workItemId: z.string().trim().min(1),
});
export type AiSummarizeWorkItemInput = z.infer<typeof aiSummarizeWorkItemSchema>;

export const aiEnhanceDescriptionSchema = z.object({
  projectId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(500),
  description: z.string().max(20_000).default(''),
  type: z.enum(WORK_ITEM_TYPES).default('Task'),
});
export type AiEnhanceDescriptionInput = z.infer<
  typeof aiEnhanceDescriptionSchema
>;

export const aiGenerateAcSchema = z.object({
  projectId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(500),
  description: z.string().max(20_000).default(''),
});
export type AiGenerateAcInput = z.infer<typeof aiGenerateAcSchema>;

export const aiGenerateStandupSchema = z.object({
  projectId: z.string().trim().min(1),
  sprintId: z.string().trim().min(1).optional(),
});
export type AiGenerateStandupInput = z.infer<typeof aiGenerateStandupSchema>;

export interface AiTextAssistResponse {
  text: string;
  promptVersion: string;
  model: string;
}

// ---- Agents (AG-UI propose-only SSE) ----

export const AGENT_KINDS = [
  'work-item-draft',
  'epic-breakdown',
  'sprint-planner',
  'delivery-risk',
  'query-builder',
] as const;
export type AgentKind = (typeof AGENT_KINDS)[number];

export const agentWorkItemDraftInputSchema = z.object({
  projectId: z.string().trim().min(1),
  prompt: z.string().trim().min(3).max(4000),
});
export type AgentWorkItemDraftInput = z.infer<
  typeof agentWorkItemDraftInputSchema
>;

export const agentEpicBreakdownInputSchema = z.object({
  projectId: z.string().trim().min(1),
  epicId: z.string().trim().min(1),
  guidance: z.string().max(2000).optional(),
});
export type AgentEpicBreakdownInput = z.infer<
  typeof agentEpicBreakdownInputSchema
>;

export const agentSprintPlannerInputSchema = z.object({
  projectId: z.string().trim().min(1),
  sprintId: z.string().trim().min(1),
  goal: z.string().max(2000).optional(),
});
export type AgentSprintPlannerInput = z.infer<
  typeof agentSprintPlannerInputSchema
>;

export const agentDeliveryRiskInputSchema = z.object({
  projectId: z.string().trim().min(1),
});
export type AgentDeliveryRiskInput = z.infer<typeof agentDeliveryRiskInputSchema>;

export const agentQueryBuilderInputSchema = z.object({
  projectId: z.string().trim().min(1),
  prompt: z.string().trim().min(3).max(2000),
});
export type AgentQueryBuilderInput = z.infer<
  typeof agentQueryBuilderInputSchema
>;

export interface WorkItemDraftProposal {
  type: (typeof WORK_ITEM_TYPES)[number];
  title: string;
  description: string;
  priority: (typeof WORK_ITEM_PRIORITIES)[number];
  storyPoints: number | null;
  statusId: string | null;
  sprintId: string | null;
  assigneeId: string | null;
  parentId: string | null;
  labelIds: string[];
}

export interface EpicStoryProposal {
  title: string;
  description: string;
  acceptanceCriteria: string[];
  priority: (typeof WORK_ITEM_PRIORITIES)[number];
  storyPoints: 1 | 2 | 3 | 5 | 8 | 13;
}

export interface SprintPlanProposalItem {
  workItemId: string;
  key: string;
  title: string;
  storyPoints: number | null;
  reason: string;
}

export interface DeliveryRiskProposal {
  area: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  description: string;
  suggestion: string;
  workItemKeys: string[];
}

export interface QueryBuilderProposal {
  name: string;
  description: string;
  definition: {
    source: 'WorkItems' | 'TimeLogs';
    filters: Array<{ field: string; operator: string; value?: unknown }>;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
    groupBy?: string | null;
    chartType?: string;
  };
}

export interface AgUiEvent {
  type:
    | 'RUN_STARTED'
    | 'TOOL_CALL_START'
    | 'TOOL_CALL_END'
    | 'TEXT_MESSAGE_CONTENT'
    | 'STATE_SNAPSHOT'
    | 'RUN_FINISHED'
    | 'RUN_ERROR';
  runId: string;
  timestamp: string;
  toolName?: string;
  delta?: string;
  snapshot?: unknown;
  message?: string;
  code?: string;
}
