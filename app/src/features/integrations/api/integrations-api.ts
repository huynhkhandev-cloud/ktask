import type {
  AutomationRuleDto,
  CreateAutomationRuleInput,
  CreateIntegrationInput,
  CreateWebhookSubscriptionInput,
  ExternalRefDto,
  ProjectIntegrationDto,
  ProjectIntegrationSecretDto,
  UpdateAutomationRuleInput,
  WebhookDeliveryDto,
  WebhookSubscriptionDto,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const integrationKeys = {
  integrations: (projectId: string) => ['project-integrations', projectId] as const,
  externalRefs: (workItemId: string) => ['work-item-external-refs', workItemId] as const,
  webhooks: (projectId: string) => ['project-webhooks', projectId] as const,
  deliveries: (webhookId: string) => ['webhook-deliveries', webhookId] as const,
  rules: (projectId: string) => ['automation-rules', projectId] as const,
}

export const integrationsApi = {
  listIntegrations(projectId: string): Promise<ProjectIntegrationDto[]> {
    return apiFetch(`/projects/${projectId}/integrations`)
  },
  createIntegration(
    projectId: string,
    input: CreateIntegrationInput,
  ): Promise<ProjectIntegrationDto> {
    return apiFetch(`/projects/${projectId}/integrations`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  getIntegrationSecret(
    projectId: string,
    integId: string,
  ): Promise<ProjectIntegrationSecretDto> {
    return apiFetch(`/projects/${projectId}/integrations/${integId}/secret`)
  },
  deleteIntegration(projectId: string, integId: string): Promise<void> {
    return apiFetch(`/projects/${projectId}/integrations/${integId}`, {
      method: 'DELETE',
    })
  },
  listExternalRefs(workItemId: string): Promise<ExternalRefDto[]> {
    return apiFetch(`/work-items/${workItemId}/external-refs`)
  },

  listWebhooks(projectId: string): Promise<WebhookSubscriptionDto[]> {
    return apiFetch(`/webhooks/project/${projectId}`)
  },
  createWebhook(
    projectId: string,
    input: Omit<CreateWebhookSubscriptionInput, 'projectId'>,
  ): Promise<WebhookSubscriptionDto & { secret: string }> {
    return apiFetch(`/webhooks/project/${projectId}`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  listDeliveries(webhookId: string): Promise<WebhookDeliveryDto[]> {
    return apiFetch(`/webhooks/${webhookId}/deliveries`)
  },
  deleteWebhook(webhookId: string): Promise<void> {
    return apiFetch(`/webhooks/${webhookId}`, { method: 'DELETE' })
  },

  listRules(projectId: string): Promise<AutomationRuleDto[]> {
    return apiFetch(`/automation/rules?projectId=${encodeURIComponent(projectId)}`)
  },
  createRule(input: CreateAutomationRuleInput): Promise<AutomationRuleDto> {
    return apiFetch('/automation/rules', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  updateRule(
    id: string,
    input: UpdateAutomationRuleInput,
  ): Promise<AutomationRuleDto> {
    return apiFetch(`/automation/rules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  },
  toggleRule(id: string): Promise<AutomationRuleDto> {
    return apiFetch(`/automation/rules/${id}/toggle`, { method: 'PATCH' })
  },
  deleteRule(id: string): Promise<void> {
    return apiFetch(`/automation/rules/${id}`, { method: 'DELETE' })
  },
}
