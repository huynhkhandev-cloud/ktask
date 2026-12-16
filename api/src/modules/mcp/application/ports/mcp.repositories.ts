export const MCP_REPOSITORY = Symbol('McpRepository');

export interface McpTokenEntity {
  readonly id: string;
  readonly workspaceId: string;
  readonly userId: string;
  readonly name: string;
  readonly prefix: string;
  readonly expiresAt: Date | null;
  readonly lastUsedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
}

export interface IntegrationKeyEntity {
  readonly id: string;
  readonly workspaceId: string;
  readonly name: string;
  readonly prefix: string;
  readonly expiresAt: Date | null;
  readonly lastUsedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdBy: string;
  readonly createdAt: Date;
}

export interface OAuthClientEntity {
  readonly id: string;
  readonly clientId: string;
  readonly clientName: string;
  readonly clientSecretHash: string | null;
  readonly redirectUris: readonly string[];
  readonly grantTypes: readonly string[];
  readonly tokenEndpointAuthMethod: 'none' | 'client_secret_post';
  readonly createdAt: Date;
}

export interface OAuthAuthRequestEntity {
  readonly id: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly scope: string;
  readonly state: string | null;
  readonly codeChallenge: string;
  readonly codeChallengeMethod: 'S256';
  readonly expiresAt: Date;
  readonly decidedAt: Date | null;
  readonly createdAt: Date;
}

export interface OAuthAuthCodeEntity {
  readonly id: string;
  readonly codeHash: string;
  readonly clientId: string;
  readonly grantId: string;
  readonly userId: string;
  readonly redirectUri: string;
  readonly scope: string;
  readonly codeChallenge: string;
  readonly expiresAt: Date;
  readonly usedAt: Date | null;
  readonly createdAt: Date;
}

export interface OAuthGrantEntity {
  readonly id: string;
  readonly clientId: string;
  readonly userId: string;
  readonly scope: string;
  readonly workspaceIds: readonly string[];
  readonly defaultWorkspaceId: string;
  readonly revokedAt: Date | null;
  readonly lastUsedAt: Date | null;
  readonly createdAt: Date;
}

export interface OAuthTokenEntity {
  readonly id: string;
  readonly grantId: string;
  readonly clientId: string;
  readonly userId: string;
  readonly accessExpiresAt: Date;
  readonly refreshExpiresAt: Date;
  readonly rotatedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
}

export interface McpRepository {
  // Personal MCP tokens
  listMcpTokens(workspaceId: string, userId: string): Promise<McpTokenEntity[]>;
  createMcpToken(input: {
    id: string;
    workspaceId: string;
    userId: string;
    name: string;
    prefix: string;
    tokenHash: string;
    expiresAt: Date | null;
  }): Promise<McpTokenEntity>;
  findMcpTokenByHash(hash: string): Promise<McpTokenEntity | null>;
  touchMcpToken(id: string): Promise<void>;
  revokeMcpToken(workspaceId: string, userId: string, id: string): Promise<boolean>;

  // Integration API keys
  listIntegrationKeys(workspaceId: string): Promise<IntegrationKeyEntity[]>;
  createIntegrationKey(input: {
    id: string;
    workspaceId: string;
    name: string;
    prefix: string;
    keyHash: string;
    expiresAt: Date | null;
    createdBy: string;
  }): Promise<IntegrationKeyEntity>;
  findIntegrationKeyByHash(hash: string): Promise<IntegrationKeyEntity | null>;
  touchIntegrationKey(id: string): Promise<void>;
  revokeIntegrationKey(workspaceId: string, id: string): Promise<boolean>;

  // OAuth 2.1
  createClient(input: {
    id: string;
    clientId: string;
    clientName: string;
    clientSecretHash: string | null;
    redirectUris: readonly string[];
    grantTypes: readonly string[];
    tokenEndpointAuthMethod: 'none' | 'client_secret_post';
  }): Promise<OAuthClientEntity>;
  findClientByClientId(clientId: string): Promise<OAuthClientEntity | null>;
  findClientsByClientIds(clientIds: readonly string[]): Promise<OAuthClientEntity[]>;

  createAuthRequest(input: {
    id: string;
    clientId: string;
    redirectUri: string;
    scope: string;
    state: string | null;
    codeChallenge: string;
    expiresAt: Date;
  }): Promise<OAuthAuthRequestEntity>;
  findAuthRequest(id: string): Promise<OAuthAuthRequestEntity | null>;
  markAuthRequestDecided(id: string): Promise<boolean>;

  createGrant(input: {
    id: string;
    clientId: string;
    userId: string;
    scope: string;
    workspaceIds: readonly string[];
    defaultWorkspaceId: string;
  }): Promise<OAuthGrantEntity>;
  findGrantById(id: string): Promise<OAuthGrantEntity | null>;
  listActiveGrantsForUser(userId: string): Promise<OAuthGrantEntity[]>;
  touchGrant(id: string): Promise<void>;
  revokeGrantAndTokens(grantId: string): Promise<boolean>;

  createAuthCode(input: {
    id: string;
    codeHash: string;
    clientId: string;
    grantId: string;
    userId: string;
    redirectUri: string;
    scope: string;
    codeChallenge: string;
    expiresAt: Date;
  }): Promise<OAuthAuthCodeEntity>;
  findAuthCodeByHash(codeHash: string): Promise<OAuthAuthCodeEntity | null>;
  consumeAuthCodeAtomic(codeHash: string): Promise<boolean>;

  createTokenPair(input: {
    id: string;
    grantId: string;
    clientId: string;
    userId: string;
    accessTokenHash: string;
    accessExpiresAt: Date;
    refreshTokenHash: string;
    refreshExpiresAt: Date;
  }): Promise<OAuthTokenEntity>;
  findTokenByAccessHash(hash: string): Promise<OAuthTokenEntity | null>;
  findTokenByRefreshHash(hash: string): Promise<OAuthTokenEntity | null>;
  markTokenRotatedAtomic(tokenId: string): Promise<boolean>;
  revokeTokenById(tokenId: string): Promise<void>;
}
