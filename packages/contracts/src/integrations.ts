import { z } from 'zod';

export const INTEGRATION_PROVIDERS = ['GitLab', 'Jenkins'] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export const EXTERNAL_REF_KINDS = [
  'Commit',
  'MergeRequest',
  'Note',
  'Build',
] as const;
export type ExternalRefKind = (typeof EXTERNAL_REF_KINDS)[number];

export const BUILD_STATUSES = [
  'Started',
  'Success',
  'Failed',
  'Aborted',
  'Unstable',
] as const;
export type BuildStatus = (typeof BUILD_STATUSES)[number];

export const AUTOMATION_TRIGGERS = [
  'TaskCreated',
  'TaskMoved',
  'TaskAssigned',
  'TaskOverdue',
  'SprintStarted',
  'SprintClosed',
  'BlockerExceeded',
  'CommentAdded',
] as const;
export type AutomationTrigger = (typeof AUTOMATION_TRIGGERS)[number];

export const ACTIVE_AUTOMATION_TRIGGERS = [
  'TaskCreated',
  'TaskMoved',
  'TaskAssigned',
] as const;

export const AUTOMATION_ACTIONS = [
  'SendWebhook',
  'SendNotification',
  'EscalateToManager',
  'CreateTask',
  'ChangeStatus',
  'AssignToUser',
  'AddLabel',
] as const;
export type AutomationAction = (typeof AUTOMATION_ACTIONS)[number];

export const ACTIVE_AUTOMATION_ACTIONS = [
  'SendWebhook',
  'SendNotification',
  'EscalateToManager',
] as const;

export const AUTOMATION_CONDITION_OPS = [
  'eq',
  'neq',
  'contains',
  'exists',
  'notexists',
] as const;
export type AutomationConditionOp = (typeof AUTOMATION_CONDITION_OPS)[number];

export const createIntegrationSchema = z.object({
  provider: z.enum(INTEGRATION_PROVIDERS),
  name: z.string().trim().min(1, 'Integration name is required.').max(200),
  repositoryUrl: z.string().url().nullable().optional(),
});
export type CreateIntegrationInput = z.infer<typeof createIntegrationSchema>;

export const createWebhookSubscriptionSchema = z.object({
  projectId: z.string().trim().min(1),
  name: z.string().trim().min(1, 'Webhook name is required.').max(200),
  targetUrl: z.string().url('Target URL must be a valid http(s) URL.'),
  events: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one event.')
    .max(30),
  secret: z.string().trim().min(8).max(200).optional(),
});
export type CreateWebhookSubscriptionInput = z.infer<
  typeof createWebhookSubscriptionSchema
>;

export const automationConditionSchema = z.object({
  field: z.string().trim().min(1).max(60),
  op: z.enum(AUTOMATION_CONDITION_OPS),
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
});
export type AutomationCondition = z.infer<typeof automationConditionSchema>;

export const createAutomationRuleSchema = z.object({
  projectId: z.string().trim().min(1),
  name: z.string().trim().min(1, 'Rule name is required.').max(200),
  trigger: z.enum(AUTOMATION_TRIGGERS),
  conditions: z.array(automationConditionSchema).max(20).default([]),
  action: z.enum(AUTOMATION_ACTIONS),
  actionConfig: z.record(z.string(), z.unknown()).default({}),
  isEnabled: z.boolean().default(true),
});
export type CreateAutomationRuleInput = z.infer<
  typeof createAutomationRuleSchema
>;

export const updateAutomationRuleSchema = createAutomationRuleSchema
  .omit({ projectId: true })
  .partial();
export type UpdateAutomationRuleInput = z.infer<
  typeof updateAutomationRuleSchema
>;

export interface ProjectIntegrationDto {
  id: string;
  projectId: string;
  provider: IntegrationProvider;
  name: string;
  repositoryUrl: string | null;
  webhookUrl: string;
  isActive: boolean;
  lastReceivedAt: string | null;
  createdAt: string;
}

export interface ProjectIntegrationSecretDto {
  id: string;
  secret: string;
  webhookUrl: string;
}

export interface ExternalRefDto {
  id: string;
  workItemId: string;
  provider: IntegrationProvider;
  kind: ExternalRefKind;
  externalId: string;
  title: string;
  url: string | null;
  author: string | null;
  buildStatus: BuildStatus | null;
  createdAt: string;
}

export interface WebhookSubscriptionDto {
  id: string;
  projectId: string;
  name: string;
  targetUrl: string;
  events: string[];
  isActive: boolean;
  secretPreview: string;
  lastStatusCode: number | null;
  lastDeliveredAt: string | null;
  createdAt: string;
}

export interface WebhookDeliveryDto {
  id: string;
  subscriptionId: string;
  eventName: string;
  attempt: number;
  status: 'Pending' | 'Delivered' | 'Retrying' | 'DeadLetter';
  responseStatus: number | null;
  errorMessage: string | null;
  nextRetryAt: string | null;
  createdAt: string;
}

export interface AutomationRuleDto {
  id: string;
  projectId: string;
  name: string;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  action: AutomationAction;
  actionConfig: Record<string, unknown>;
  isEnabled: boolean;
  runCount: number;
  lastRunAt: string | null;
  createdAt: string;
  updatedAt: string;
}
