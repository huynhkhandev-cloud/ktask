import { z } from 'zod';

export const createMcpTokenSchema = z.object({
  name: z.string().trim().min(1, 'Token name is required.').max(120),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
});
export type CreateMcpTokenInput = z.infer<typeof createMcpTokenSchema>;

export const createIntegrationKeySchema = z.object({
  name: z.string().trim().min(1, 'API key name is required.').max(120),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
});
export type CreateIntegrationKeyInput = z.infer<
  typeof createIntegrationKeySchema
>;

export const oauthClientRegisterSchema = z.object({
  client_name: z.string().trim().min(1).max(200),
  redirect_uris: z.array(z.string().url()).min(1).max(10),
  grant_types: z
    .array(z.enum(['authorization_code', 'refresh_token']))
    .default(['authorization_code', 'refresh_token']),
  token_endpoint_auth_method: z.enum(['none', 'client_secret_post']).default('none'),
});
export type OAuthClientRegisterInput = z.infer<typeof oauthClientRegisterSchema>;

export const oauthConsentDecisionSchema = z.object({
  approved: z.boolean(),
  workspaceIds: z.array(z.string().trim().min(1)).default([]),
  defaultWorkspaceId: z.string().trim().min(1).nullable().optional(),
});
export type OAuthConsentDecisionInput = z.infer<
  typeof oauthConsentDecisionSchema
>;

export interface McpTokenDto {
  id: string;
  name: string;
  prefix: string;
  workspaceId: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface CreatedMcpTokenDto extends McpTokenDto {
  token: string;
}

export interface IntegrationApiKeyDto {
  id: string;
  name: string;
  prefix: string;
  workspaceId: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface CreatedIntegrationApiKeyDto extends IntegrationApiKeyDto {
  apiKey: string;
}

export interface OAuthConsentRequestDto {
  id: string;
  clientId: string;
  clientName: string;
  redirectUri: string;
  scope: string;
  expiresAt: string;
}

export interface OAuthGrantDto {
  id: string;
  clientId: string;
  clientName: string;
  scope: string;
  workspaceIds: string[];
  defaultWorkspaceId: string;
  createdAt: string;
  lastUsedAt: string | null;
}
