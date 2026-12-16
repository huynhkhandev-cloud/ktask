import { Schema } from 'mongoose';

export const MCP_TOKEN_MODEL_NAME = 'McpAccessToken';
export const INTEGRATION_KEY_MODEL_NAME = 'IntegrationApiKey';
export const OAUTH_CLIENT_MODEL_NAME = 'OAuthClient';
export const OAUTH_AUTH_REQUEST_MODEL_NAME = 'OAuthAuthRequest';
export const OAUTH_AUTH_CODE_MODEL_NAME = 'OAuthAuthCode';
export const OAUTH_GRANT_MODEL_NAME = 'OAuthGrant';
export const OAUTH_TOKEN_MODEL_NAME = 'OAuthToken';

export interface McpTokenDocument {
  _id: string;
  workspace_id: string;
  user_id: string;
  name: string;
  prefix: string;
  token_hash: string;
  expires_at: Date | null;
  last_used_at: Date | null;
  revoked_at: Date | null;
  created_at: Date;
}

export const McpTokenSchema = new Schema<McpTokenDocument>(
  {
    _id: { type: String, required: true },
    workspace_id: { type: String, required: true },
    user_id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    prefix: { type: String, required: true },
    token_hash: { type: String, required: true, unique: true },
    expires_at: { type: Date, default: null },
    last_used_at: { type: Date, default: null },
    revoked_at: { type: Date, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'mcp_access_tokens', versionKey: false },
);
McpTokenSchema.index({ workspace_id: 1, user_id: 1 });

export interface IntegrationKeyDocument {
  _id: string;
  workspace_id: string;
  name: string;
  prefix: string;
  key_hash: string;
  expires_at: Date | null;
  last_used_at: Date | null;
  revoked_at: Date | null;
  created_by: string;
  created_at: Date;
}

export const IntegrationKeySchema = new Schema<IntegrationKeyDocument>(
  {
    _id: { type: String, required: true },
    workspace_id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    prefix: { type: String, required: true },
    key_hash: { type: String, required: true, unique: true },
    expires_at: { type: Date, default: null },
    last_used_at: { type: Date, default: null },
    revoked_at: { type: Date, default: null },
    created_by: { type: String, required: true },
    created_at: { type: Date, required: true },
  },
  { collection: 'integration_api_keys', versionKey: false },
);
IntegrationKeySchema.index({ workspace_id: 1 });

export interface OAuthClientDocument {
  _id: string;
  client_id: string;
  client_name: string;
  client_secret_hash: string | null;
  redirect_uris: string[];
  grant_types: string[];
  token_endpoint_auth_method: 'none' | 'client_secret_post';
  created_at: Date;
}

export const OAuthClientSchema = new Schema<OAuthClientDocument>(
  {
    _id: { type: String, required: true },
    client_id: { type: String, required: true, unique: true },
    client_name: { type: String, required: true },
    client_secret_hash: { type: String, default: null },
    redirect_uris: { type: [String], required: true },
    grant_types: { type: [String], default: ['authorization_code', 'refresh_token'] },
    token_endpoint_auth_method: { type: String, default: 'none' },
    created_at: { type: Date, required: true },
  },
  { collection: 'oauth_clients', versionKey: false },
);

export interface OAuthAuthRequestDocument {
  _id: string;
  client_id: string;
  redirect_uri: string;
  scope: string;
  state: string | null;
  code_challenge: string;
  code_challenge_method: 'S256';
  expires_at: Date;
  decided_at: Date | null;
  created_at: Date;
}

export const OAuthAuthRequestSchema = new Schema<OAuthAuthRequestDocument>(
  {
    _id: { type: String, required: true },
    client_id: { type: String, required: true },
    redirect_uri: { type: String, required: true },
    scope: { type: String, default: 'mcp' },
    state: { type: String, default: null },
    code_challenge: { type: String, required: true },
    code_challenge_method: { type: String, default: 'S256' },
    expires_at: { type: Date, required: true },
    decided_at: { type: Date, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'oauth_auth_requests', versionKey: false },
);

export interface OAuthAuthCodeDocument {
  _id: string;
  code_hash: string;
  client_id: string;
  grant_id: string;
  user_id: string;
  redirect_uri: string;
  scope: string;
  code_challenge: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

export const OAuthAuthCodeSchema = new Schema<OAuthAuthCodeDocument>(
  {
    _id: { type: String, required: true },
    code_hash: { type: String, required: true, unique: true },
    client_id: { type: String, required: true },
    grant_id: { type: String, required: true },
    user_id: { type: String, required: true },
    redirect_uri: { type: String, required: true },
    scope: { type: String, default: 'mcp' },
    code_challenge: { type: String, required: true },
    expires_at: { type: Date, required: true },
    used_at: { type: Date, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'oauth_auth_codes', versionKey: false },
);

export interface OAuthGrantDocument {
  _id: string;
  client_id: string;
  user_id: string;
  scope: string;
  workspace_ids: string[];
  default_workspace_id: string;
  revoked_at: Date | null;
  last_used_at: Date | null;
  created_at: Date;
}

export const OAuthGrantSchema = new Schema<OAuthGrantDocument>(
  {
    _id: { type: String, required: true },
    client_id: { type: String, required: true },
    user_id: { type: String, required: true },
    scope: { type: String, default: 'mcp' },
    workspace_ids: { type: [String], required: true },
    default_workspace_id: { type: String, required: true },
    revoked_at: { type: Date, default: null },
    last_used_at: { type: Date, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'oauth_grants', versionKey: false },
);
OAuthGrantSchema.index({ user_id: 1, revoked_at: 1 });

export interface OAuthTokenDocument {
  _id: string;
  grant_id: string;
  client_id: string;
  user_id: string;
  access_token_hash: string;
  access_expires_at: Date;
  refresh_token_hash: string;
  refresh_expires_at: Date;
  rotated_at: Date | null;
  revoked_at: Date | null;
  created_at: Date;
}

export const OAuthTokenSchema = new Schema<OAuthTokenDocument>(
  {
    _id: { type: String, required: true },
    grant_id: { type: String, required: true },
    client_id: { type: String, required: true },
    user_id: { type: String, required: true },
    access_token_hash: { type: String, required: true, unique: true },
    access_expires_at: { type: Date, required: true },
    refresh_token_hash: { type: String, required: true, unique: true },
    refresh_expires_at: { type: Date, required: true },
    rotated_at: { type: Date, default: null },
    revoked_at: { type: Date, default: null },
    created_at: { type: Date, required: true },
  },
  { collection: 'oauth_tokens', versionKey: false },
);
OAuthTokenSchema.index({ grant_id: 1 });
