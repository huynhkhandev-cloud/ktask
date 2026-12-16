import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  IntegrationKeyEntity,
  McpRepository,
  McpTokenEntity,
  OAuthAuthCodeEntity,
  OAuthAuthRequestEntity,
  OAuthClientEntity,
  OAuthGrantEntity,
  OAuthTokenEntity,
} from '../../application/ports/mcp.repositories';
import {
  INTEGRATION_KEY_MODEL_NAME,
  type IntegrationKeyDocument,
  MCP_TOKEN_MODEL_NAME,
  type McpTokenDocument,
  OAUTH_AUTH_CODE_MODEL_NAME,
  OAUTH_AUTH_REQUEST_MODEL_NAME,
  OAUTH_CLIENT_MODEL_NAME,
  OAUTH_GRANT_MODEL_NAME,
  OAUTH_TOKEN_MODEL_NAME,
  type OAuthAuthCodeDocument,
  type OAuthAuthRequestDocument,
  type OAuthClientDocument,
  type OAuthGrantDocument,
  type OAuthTokenDocument,
} from './mcp.schemas';

function toMcpToken(d: McpTokenDocument): McpTokenEntity {
  return {
    id: d._id,
    workspaceId: d.workspace_id,
    userId: d.user_id,
    name: d.name,
    prefix: d.prefix,
    expiresAt: d.expires_at ?? null,
    lastUsedAt: d.last_used_at ?? null,
    revokedAt: d.revoked_at ?? null,
    createdAt: d.created_at,
  };
}

function toIntegrationKey(d: IntegrationKeyDocument): IntegrationKeyEntity {
  return {
    id: d._id,
    workspaceId: d.workspace_id,
    name: d.name,
    prefix: d.prefix,
    expiresAt: d.expires_at ?? null,
    lastUsedAt: d.last_used_at ?? null,
    revokedAt: d.revoked_at ?? null,
    createdBy: d.created_by,
    createdAt: d.created_at,
  };
}

function toClient(d: OAuthClientDocument): OAuthClientEntity {
  return {
    id: d._id,
    clientId: d.client_id,
    clientName: d.client_name,
    clientSecretHash: d.client_secret_hash ?? null,
    redirectUris: d.redirect_uris ?? [],
    grantTypes: d.grant_types ?? [],
    tokenEndpointAuthMethod: d.token_endpoint_auth_method ?? 'none',
    createdAt: d.created_at,
  };
}

function toAuthRequest(d: OAuthAuthRequestDocument): OAuthAuthRequestEntity {
  return {
    id: d._id,
    clientId: d.client_id,
    redirectUri: d.redirect_uri,
    scope: d.scope,
    state: d.state ?? null,
    codeChallenge: d.code_challenge,
    codeChallengeMethod: d.code_challenge_method,
    expiresAt: d.expires_at,
    decidedAt: d.decided_at ?? null,
    createdAt: d.created_at,
  };
}

function toAuthCode(d: OAuthAuthCodeDocument): OAuthAuthCodeEntity {
  return {
    id: d._id,
    codeHash: d.code_hash,
    clientId: d.client_id,
    grantId: d.grant_id,
    userId: d.user_id,
    redirectUri: d.redirect_uri,
    scope: d.scope,
    codeChallenge: d.code_challenge,
    expiresAt: d.expires_at,
    usedAt: d.used_at ?? null,
    createdAt: d.created_at,
  };
}

function toGrant(d: OAuthGrantDocument): OAuthGrantEntity {
  return {
    id: d._id,
    clientId: d.client_id,
    userId: d.user_id,
    scope: d.scope,
    workspaceIds: d.workspace_ids ?? [],
    defaultWorkspaceId: d.default_workspace_id,
    revokedAt: d.revoked_at ?? null,
    lastUsedAt: d.last_used_at ?? null,
    createdAt: d.created_at,
  };
}

function toToken(d: OAuthTokenDocument): OAuthTokenEntity {
  return {
    id: d._id,
    grantId: d.grant_id,
    clientId: d.client_id,
    userId: d.user_id,
    accessExpiresAt: d.access_expires_at,
    refreshExpiresAt: d.refresh_expires_at,
    rotatedAt: d.rotated_at ?? null,
    revokedAt: d.revoked_at ?? null,
    createdAt: d.created_at,
  };
}

@Injectable()
export class MongoMcpRepository implements McpRepository {
  constructor(
    @InjectModel(MCP_TOKEN_MODEL_NAME)
    private readonly mcpTokens: Model<McpTokenDocument>,
    @InjectModel(INTEGRATION_KEY_MODEL_NAME)
    private readonly integrationKeys: Model<IntegrationKeyDocument>,
    @InjectModel(OAUTH_CLIENT_MODEL_NAME)
    private readonly clients: Model<OAuthClientDocument>,
    @InjectModel(OAUTH_AUTH_REQUEST_MODEL_NAME)
    private readonly authRequests: Model<OAuthAuthRequestDocument>,
    @InjectModel(OAUTH_AUTH_CODE_MODEL_NAME)
    private readonly authCodes: Model<OAuthAuthCodeDocument>,
    @InjectModel(OAUTH_GRANT_MODEL_NAME)
    private readonly grants: Model<OAuthGrantDocument>,
    @InjectModel(OAUTH_TOKEN_MODEL_NAME)
    private readonly tokens: Model<OAuthTokenDocument>,
  ) {}

  async listMcpTokens(
    workspaceId: string,
    userId: string,
  ): Promise<McpTokenEntity[]> {
    const docs = await this.mcpTokens
      .find({ workspace_id: workspaceId, user_id: userId, revoked_at: null })
      .sort({ created_at: -1 })
      .lean();
    return docs.map(toMcpToken);
  }

  async createMcpToken(input: {
    id: string;
    workspaceId: string;
    userId: string;
    name: string;
    prefix: string;
    tokenHash: string;
    expiresAt: Date | null;
  }): Promise<McpTokenEntity> {
    const doc = await this.mcpTokens.create({
      _id: input.id,
      workspace_id: input.workspaceId,
      user_id: input.userId,
      name: input.name,
      prefix: input.prefix,
      token_hash: input.tokenHash,
      expires_at: input.expiresAt,
      last_used_at: null,
      revoked_at: null,
      created_at: new Date(),
    });
    return toMcpToken(doc.toObject());
  }

  async findMcpTokenByHash(hash: string): Promise<McpTokenEntity | null> {
    const doc = await this.mcpTokens.findOne({ token_hash: hash }).lean();
    return doc ? toMcpToken(doc) : null;
  }

  async touchMcpToken(id: string): Promise<void> {
    await this.mcpTokens.updateOne(
      { _id: id },
      { $set: { last_used_at: new Date() } },
    );
  }

  async revokeMcpToken(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<boolean> {
    const res = await this.mcpTokens.updateOne(
      { _id: id, workspace_id: workspaceId, user_id: userId, revoked_at: null },
      { $set: { revoked_at: new Date() } },
    );
    return res.modifiedCount > 0;
  }

  async listIntegrationKeys(
    workspaceId: string,
  ): Promise<IntegrationKeyEntity[]> {
    const docs = await this.integrationKeys
      .find({ workspace_id: workspaceId, revoked_at: null })
      .sort({ created_at: -1 })
      .lean();
    return docs.map(toIntegrationKey);
  }

  async createIntegrationKey(input: {
    id: string;
    workspaceId: string;
    name: string;
    prefix: string;
    keyHash: string;
    expiresAt: Date | null;
    createdBy: string;
  }): Promise<IntegrationKeyEntity> {
    const doc = await this.integrationKeys.create({
      _id: input.id,
      workspace_id: input.workspaceId,
      name: input.name,
      prefix: input.prefix,
      key_hash: input.keyHash,
      expires_at: input.expiresAt,
      last_used_at: null,
      revoked_at: null,
      created_by: input.createdBy,
      created_at: new Date(),
    });
    return toIntegrationKey(doc.toObject());
  }

  async findIntegrationKeyByHash(
    hash: string,
  ): Promise<IntegrationKeyEntity | null> {
    const doc = await this.integrationKeys.findOne({ key_hash: hash }).lean();
    return doc ? toIntegrationKey(doc) : null;
  }

  async touchIntegrationKey(id: string): Promise<void> {
    await this.integrationKeys.updateOne(
      { _id: id },
      { $set: { last_used_at: new Date() } },
    );
  }

  async revokeIntegrationKey(workspaceId: string, id: string): Promise<boolean> {
    const res = await this.integrationKeys.updateOne(
      { _id: id, workspace_id: workspaceId, revoked_at: null },
      { $set: { revoked_at: new Date() } },
    );
    return res.modifiedCount > 0;
  }

  async createClient(input: {
    id: string;
    clientId: string;
    clientName: string;
    clientSecretHash: string | null;
    redirectUris: readonly string[];
    grantTypes: readonly string[];
    tokenEndpointAuthMethod: 'none' | 'client_secret_post';
  }): Promise<OAuthClientEntity> {
    const doc = await this.clients.create({
      _id: input.id,
      client_id: input.clientId,
      client_name: input.clientName,
      client_secret_hash: input.clientSecretHash,
      redirect_uris: [...input.redirectUris],
      grant_types: [...input.grantTypes],
      token_endpoint_auth_method: input.tokenEndpointAuthMethod,
      created_at: new Date(),
    });
    return toClient(doc.toObject());
  }

  async findClientByClientId(clientId: string): Promise<OAuthClientEntity | null> {
    const doc = await this.clients.findOne({ client_id: clientId }).lean();
    return doc ? toClient(doc) : null;
  }

  async findClientsByClientIds(
    clientIds: readonly string[],
  ): Promise<OAuthClientEntity[]> {
    if (clientIds.length === 0) return [];
    const docs = await this.clients
      .find({ client_id: { $in: [...clientIds] } })
      .lean();
    return docs.map(toClient);
  }

  async createAuthRequest(input: {
    id: string;
    clientId: string;
    redirectUri: string;
    scope: string;
    state: string | null;
    codeChallenge: string;
    expiresAt: Date;
  }): Promise<OAuthAuthRequestEntity> {
    const doc = await this.authRequests.create({
      _id: input.id,
      client_id: input.clientId,
      redirect_uri: input.redirectUri,
      scope: input.scope,
      state: input.state,
      code_challenge: input.codeChallenge,
      code_challenge_method: 'S256',
      expires_at: input.expiresAt,
      decided_at: null,
      created_at: new Date(),
    });
    return toAuthRequest(doc.toObject());
  }

  async findAuthRequest(id: string): Promise<OAuthAuthRequestEntity | null> {
    const doc = await this.authRequests.findOne({ _id: id }).lean();
    return doc ? toAuthRequest(doc) : null;
  }

  async markAuthRequestDecided(id: string): Promise<boolean> {
    const res = await this.authRequests.updateOne(
      { _id: id, decided_at: null },
      { $set: { decided_at: new Date() } },
    );
    return res.modifiedCount > 0;
  }

  async createGrant(input: {
    id: string;
    clientId: string;
    userId: string;
    scope: string;
    workspaceIds: readonly string[];
    defaultWorkspaceId: string;
  }): Promise<OAuthGrantEntity> {
    const doc = await this.grants.create({
      _id: input.id,
      client_id: input.clientId,
      user_id: input.userId,
      scope: input.scope,
      workspace_ids: [...input.workspaceIds],
      default_workspace_id: input.defaultWorkspaceId,
      revoked_at: null,
      last_used_at: null,
      created_at: new Date(),
    });
    return toGrant(doc.toObject());
  }

  async findGrantById(id: string): Promise<OAuthGrantEntity | null> {
    const doc = await this.grants.findOne({ _id: id }).lean();
    return doc ? toGrant(doc) : null;
  }

  async listActiveGrantsForUser(userId: string): Promise<OAuthGrantEntity[]> {
    const docs = await this.grants
      .find({ user_id: userId, revoked_at: null })
      .sort({ created_at: -1 })
      .lean();
    return docs.map(toGrant);
  }

  async touchGrant(id: string): Promise<void> {
    await this.grants.updateOne(
      { _id: id },
      { $set: { last_used_at: new Date() } },
    );
  }

  async revokeGrantAndTokens(grantId: string): Promise<boolean> {
    const now = new Date();
    const res = await this.grants.updateOne(
      { _id: grantId, revoked_at: null },
      { $set: { revoked_at: now } },
    );
    await this.tokens.updateMany(
      { grant_id: grantId, revoked_at: null },
      { $set: { revoked_at: now } },
    );
    return res.modifiedCount > 0;
  }

  async createAuthCode(input: {
    id: string;
    codeHash: string;
    clientId: string;
    grantId: string;
    userId: string;
    redirectUri: string;
    scope: string;
    codeChallenge: string;
    expiresAt: Date;
  }): Promise<OAuthAuthCodeEntity> {
    const doc = await this.authCodes.create({
      _id: input.id,
      code_hash: input.codeHash,
      client_id: input.clientId,
      grant_id: input.grantId,
      user_id: input.userId,
      redirect_uri: input.redirectUri,
      scope: input.scope,
      code_challenge: input.codeChallenge,
      expires_at: input.expiresAt,
      used_at: null,
      created_at: new Date(),
    });
    return toAuthCode(doc.toObject());
  }

  async findAuthCodeByHash(
    codeHash: string,
  ): Promise<OAuthAuthCodeEntity | null> {
    const doc = await this.authCodes.findOne({ code_hash: codeHash }).lean();
    return doc ? toAuthCode(doc) : null;
  }

  async consumeAuthCodeAtomic(codeHash: string): Promise<boolean> {
    const res = await this.authCodes.updateOne(
      { code_hash: codeHash, used_at: null },
      { $set: { used_at: new Date() } },
    );
    return res.modifiedCount > 0;
  }

  async createTokenPair(input: {
    id: string;
    grantId: string;
    clientId: string;
    userId: string;
    accessTokenHash: string;
    accessExpiresAt: Date;
    refreshTokenHash: string;
    refreshExpiresAt: Date;
  }): Promise<OAuthTokenEntity> {
    const doc = await this.tokens.create({
      _id: input.id,
      grant_id: input.grantId,
      client_id: input.clientId,
      user_id: input.userId,
      access_token_hash: input.accessTokenHash,
      access_expires_at: input.accessExpiresAt,
      refresh_token_hash: input.refreshTokenHash,
      refresh_expires_at: input.refreshExpiresAt,
      rotated_at: null,
      revoked_at: null,
      created_at: new Date(),
    });
    return toToken(doc.toObject());
  }

  async findTokenByAccessHash(hash: string): Promise<OAuthTokenEntity | null> {
    const doc = await this.tokens.findOne({ access_token_hash: hash }).lean();
    return doc ? toToken(doc) : null;
  }

  async findTokenByRefreshHash(hash: string): Promise<OAuthTokenEntity | null> {
    const doc = await this.tokens.findOne({ refresh_token_hash: hash }).lean();
    return doc ? toToken(doc) : null;
  }

  async markTokenRotatedAtomic(tokenId: string): Promise<boolean> {
    const res = await this.tokens.updateOne(
      { _id: tokenId, rotated_at: null, revoked_at: null },
      { $set: { rotated_at: new Date() } },
    );
    return res.modifiedCount > 0;
  }

  async revokeTokenById(tokenId: string): Promise<void> {
    await this.tokens.updateOne(
      { _id: tokenId, revoked_at: null },
      { $set: { revoked_at: new Date() } },
    );
  }
}
