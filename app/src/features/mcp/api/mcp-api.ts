import type {
  CreatedIntegrationApiKeyDto,
  CreatedMcpTokenDto,
  CreateIntegrationKeyInput,
  CreateMcpTokenInput,
  IntegrationApiKeyDto,
  McpTokenDto,
  OAuthConsentDecisionInput,
  OAuthConsentRequestDto,
  OAuthGrantDto,
} from '@ktask/contracts'
import { apiFetch } from '../../../shared/lib/api-client'

export const mcpKeys = {
  tokens: (workspaceId: string | null) => ['mcp-tokens', workspaceId] as const,
  apiKeys: (workspaceId: string | null) => ['integration-api-keys', workspaceId] as const,
  grants: () => ['oauth-grants'] as const,
  consentRequest: (id: string) => ['oauth-consent-request', id] as const,
}

export interface OAuthConsentLoadResponse {
  request: OAuthConsentRequestDto
  workspaces: Array<{ id: string; name: string; slug: string; role: string }>
}

export const mcpApi = {
  listMcpTokens(): Promise<McpTokenDto[]> {
    return apiFetch('/identity/mcp-tokens')
  },
  createMcpToken(input: CreateMcpTokenInput): Promise<CreatedMcpTokenDto> {
    return apiFetch('/identity/mcp-tokens', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  revokeMcpToken(id: string): Promise<void> {
    return apiFetch(`/identity/mcp-tokens/${id}`, { method: 'DELETE' })
  },

  listApiKeys(): Promise<IntegrationApiKeyDto[]> {
    return apiFetch('/identity/integration-keys')
  },
  createApiKey(
    input: CreateIntegrationKeyInput,
  ): Promise<CreatedIntegrationApiKeyDto> {
    return apiFetch('/identity/integration-keys', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  revokeApiKey(id: string): Promise<void> {
    return apiFetch(`/identity/integration-keys/${id}`, { method: 'DELETE' })
  },

  listOAuthGrants(): Promise<OAuthGrantDto[]> {
    return apiFetch('/identity/oauth/grants')
  },
  revokeOAuthGrant(id: string): Promise<void> {
    return apiFetch(`/identity/oauth/grants/${id}`, { method: 'DELETE' })
  },
  getOAuthConsentRequest(id: string): Promise<OAuthConsentLoadResponse> {
    return apiFetch(`/identity/oauth/requests/${id}`)
  },
  decideOAuthConsent(
    id: string,
    input: OAuthConsentDecisionInput,
  ): Promise<{ redirectUrl: string }> {
    return apiFetch(`/identity/oauth/requests/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
}
