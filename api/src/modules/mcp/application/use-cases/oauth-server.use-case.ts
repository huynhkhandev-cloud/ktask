import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { uuidv7 } from 'uuidv7';
import type {
  OAuthClientRegisterInput,
  OAuthConsentDecisionInput,
  OAuthConsentRequestDto,
  OAuthGrantDto,
} from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import { runInWorkspace } from '../../../../core/context/request-context';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { WorkspacesFacade } from '../../../workspaces';
import {
  generateCredentialToken,
  hashToken,
  validateOAuthConsentWorkspaces,
  verifyPkceS256,
} from '../../domain/mcp-oauth.policy';
import {
  MCP_REPOSITORY,
  type McpRepository,
} from '../ports/mcp.repositories';

const AUTH_REQUEST_TTL_MS = 10 * 60_000; // 10 minutes
const AUTH_CODE_TTL_MS = 5 * 60_000; // 5 minutes
const ACCESS_TOKEN_TTL_SECONDS = 60 * 60; // 60 minutes
const REFRESH_TOKEN_TTL_MS = 30 * 86_400_000; // 30 days

export interface OAuthTokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
}

@Injectable()
export class OAuthServerUseCase {
  private readonly appBaseUrl: string;
  private readonly issuerBaseUrl: string;

  constructor(
    @Inject(MCP_REPOSITORY) private readonly repo: McpRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly workspaces: WorkspacesFacade,
    config: ConfigService<Env, true>,
  ) {
    this.appBaseUrl = config
      .get('APP_BASE_URL', { infer: true })
      .replace(/\/$/, '');
    this.issuerBaseUrl = config
      .get('OAUTH_CALLBACK_BASE_URL', { infer: true })
      .replace(/\/$/, '');
  }

  getAuthorizationServerMetadata() {
    return {
      issuer: this.issuerBaseUrl,
      authorization_endpoint: `${this.issuerBaseUrl}/oauth/authorize`,
      token_endpoint: `${this.issuerBaseUrl}/oauth/token`,
      revocation_endpoint: `${this.issuerBaseUrl}/oauth/revoke`,
      registration_endpoint: `${this.issuerBaseUrl}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
      scopes_supported: ['mcp'],
    };
  }

  getProtectedResourceMetadata() {
    return {
      resource: `${this.issuerBaseUrl}/mcp`,
      authorization_servers: [this.issuerBaseUrl],
      bearer_methods_supported: ['header'],
      scopes_supported: ['mcp'],
    };
  }

  async registerClient(input: OAuthClientRegisterInput) {
    const clientId = `ktk_cli_${randomBytes(12).toString('base64url')}`;
    let clientSecret: string | undefined;
    let clientSecretHash: string | null = null;
    if (input.token_endpoint_auth_method === 'client_secret_post') {
      clientSecret = `ktk_sec_${randomBytes(24).toString('base64url')}`;
      clientSecretHash = hashToken(clientSecret);
    }

    const created = await this.repo.createClient({
      id: uuidv7(),
      clientId,
      clientName: input.client_name,
      clientSecretHash,
      redirectUris: input.redirect_uris,
      grantTypes: input.grant_types,
      tokenEndpointAuthMethod: input.token_endpoint_auth_method,
    });

    return {
      client_id: created.clientId,
      ...(clientSecret ? { client_secret: clientSecret } : {}),
      client_name: created.clientName,
      redirect_uris: created.redirectUris,
      grant_types: created.grantTypes,
      token_endpoint_auth_method: created.tokenEndpointAuthMethod,
    };
  }

  async startAuthorization(params: {
    response_type?: string;
    client_id?: string;
    redirect_uri?: string;
    scope?: string;
    state?: string;
    code_challenge?: string;
    code_challenge_method?: string;
  }): Promise<{ requestId: string; consentUrl: string }> {
    if (params.response_type !== 'code') {
      throw new BadRequestError('Only response_type=code is supported.');
    }
    if (!params.client_id) {
      throw new BadRequestError('client_id is required.');
    }
    const client = await this.repo.findClientByClientId(params.client_id);
    if (!client) {
      throw new BadRequestError('Unknown OAuth client_id.');
    }
    if (
      !params.redirect_uri ||
      !client.redirectUris.includes(params.redirect_uri)
    ) {
      throw new BadRequestError('redirect_uri does not match a registered URI.');
    }
    if (params.code_challenge_method !== 'S256' || !params.code_challenge) {
      throw new BadRequestError(
        'PKCE with code_challenge_method=S256 is required.',
      );
    }

    const req = await this.repo.createAuthRequest({
      id: uuidv7(),
      clientId: client.clientId,
      redirectUri: params.redirect_uri,
      scope: params.scope?.trim() || 'mcp',
      state: params.state ?? null,
      codeChallenge: params.code_challenge,
      expiresAt: new Date(Date.now() + AUTH_REQUEST_TTL_MS),
    });

    const consentUrl = `${this.appBaseUrl}/oauth/consent?requestId=${encodeURIComponent(req.id)}`;
    return { requestId: req.id, consentUrl };
  }

  async getConsentRequest(
    userId: string,
    requestId: string,
  ): Promise<{
    request: OAuthConsentRequestDto;
    workspaces: Array<{ id: string; name: string; slug: string; role: string }>;
  }> {
    const req = await this.repo.findAuthRequest(requestId);
    if (!req || req.decidedAt || req.expiresAt <= new Date()) {
      throw new NotFoundError('Authorization request not found or expired.');
    }
    const client = await this.repo.findClientByClientId(req.clientId);
    if (!client) throw new NotFoundError('OAuth client not found.');

    const memberships = await this.workspaces.listActiveForUser(userId);
    return {
      request: {
        id: req.id,
        clientId: client.clientId,
        clientName: client.clientName,
        redirectUri: req.redirectUri,
        scope: req.scope,
        expiresAt: req.expiresAt.toISOString(),
      },
      workspaces: memberships.map((m) => ({
        id: m.workspaceId,
        name: m.name,
        slug: m.slug,
        role: m.role,
      })),
    };
  }

  async decideConsent(
    userId: string,
    requestId: string,
    input: OAuthConsentDecisionInput,
  ): Promise<{ redirectUrl: string }> {
    const req = await this.repo.findAuthRequest(requestId);
    if (!req || req.decidedAt || req.expiresAt <= new Date()) {
      throw new NotFoundError('Authorization request not found or expired.');
    }

    if (!input.approved) {
      await this.repo.markAuthRequestDecided(req.id);
      const url = new URL(req.redirectUri);
      url.searchParams.set('error', 'access_denied');
      if (req.state) url.searchParams.set('state', req.state);
      return { redirectUrl: url.toString() };
    }

    const memberships = await this.workspaces.listActiveForUser(userId);
    const memberSet = new Set(memberships.map((m) => m.workspaceId));
    const validation = validateOAuthConsentWorkspaces(
      input.workspaceIds,
      input.defaultWorkspaceId,
      memberSet,
    );
    if (!validation.ok) {
      throw new BadRequestError(validation.error);
    }

    // Every approved workspace's plan must include MCP
    for (const wsId of validation.workspaceIds) {
      await runInWorkspace(wsId, () => this.entitlements.ensureFeature('Mcp'));
    }

    const consumed = await this.repo.markAuthRequestDecided(req.id);
    if (!consumed) {
      throw new BadRequestError('Authorization request was already processed.');
    }

    const grant = await this.repo.createGrant({
      id: uuidv7(),
      clientId: req.clientId,
      userId,
      scope: req.scope,
      workspaceIds: validation.workspaceIds,
      defaultWorkspaceId: validation.defaultWorkspaceId,
    });

    const rawCode = `ktk_code_${randomBytes(24).toString('base64url')}`;
    await this.repo.createAuthCode({
      id: uuidv7(),
      codeHash: hashToken(rawCode),
      clientId: req.clientId,
      grantId: grant.id,
      userId,
      redirectUri: req.redirectUri,
      scope: req.scope,
      codeChallenge: req.codeChallenge,
      expiresAt: new Date(Date.now() + AUTH_CODE_TTL_MS),
    });

    const redirect = new URL(req.redirectUri);
    redirect.searchParams.set('code', rawCode);
    if (req.state) redirect.searchParams.set('state', req.state);
    return { redirectUrl: redirect.toString() };
  }

  async exchangeToken(body: {
    grant_type?: string;
    code?: string;
    redirect_uri?: string;
    client_id?: string;
    client_secret?: string;
    code_verifier?: string;
    refresh_token?: string;
  }): Promise<OAuthTokenResponse> {
    if (body.grant_type === 'authorization_code') {
      return this.exchangeAuthorizationCode(body);
    }
    if (body.grant_type === 'refresh_token') {
      return this.exchangeRefreshToken(body);
    }
    throw new BadRequestError('Unsupported grant_type.');
  }

  private async exchangeAuthorizationCode(body: {
    code?: string;
    redirect_uri?: string;
    client_id?: string;
    client_secret?: string;
    code_verifier?: string;
  }): Promise<OAuthTokenResponse> {
    if (
      !body.code ||
      !body.redirect_uri ||
      !body.client_id ||
      !body.code_verifier
    ) {
      throw new BadRequestError(
        'code, redirect_uri, client_id, and code_verifier are required.',
      );
    }
    const client = await this.verifyClientAuth(body.client_id, body.client_secret);

    const codeHash = hashToken(body.code);
    const record = await this.repo.findAuthCodeByHash(codeHash);
    if (!record) {
      throw new BadRequestError('Invalid authorization code.');
    }

    // Single-use code replay detection: revoke grant immediately if replayed!
    if (record.usedAt) {
      await this.repo.revokeGrantAndTokens(record.grantId);
      throw new BadRequestError(
        'Authorization code has already been used; grant revoked.',
      );
    }
    if (record.expiresAt <= new Date()) {
      throw new BadRequestError('Authorization code has expired.');
    }
    if (
      record.clientId !== client.clientId ||
      record.redirectUri !== body.redirect_uri
    ) {
      throw new BadRequestError('Authorization code client or redirect_uri mismatch.');
    }
    if (!verifyPkceS256(body.code_verifier, record.codeChallenge)) {
      throw new BadRequestError('Invalid PKCE code_verifier.');
    }

    const claimed = await this.repo.consumeAuthCodeAtomic(codeHash);
    if (!claimed) {
      await this.repo.revokeGrantAndTokens(record.grantId);
      throw new BadRequestError('Authorization code replay detected.');
    }

    const grant = await this.repo.findGrantById(record.grantId);
    if (!grant || grant.revokedAt) {
      throw new BadRequestError('OAuth grant is no longer active.');
    }

    return this.issueTokenPair(grant.id, client.clientId, grant.userId, grant.scope);
  }

  private async exchangeRefreshToken(body: {
    refresh_token?: string;
    client_id?: string;
    client_secret?: string;
  }): Promise<OAuthTokenResponse> {
    if (!body.refresh_token || !body.client_id) {
      throw new BadRequestError('refresh_token and client_id are required.');
    }
    const client = await this.verifyClientAuth(body.client_id, body.client_secret);

    const tok = await this.repo.findTokenByRefreshHash(
      hashToken(body.refresh_token),
    );
    if (!tok) {
      throw new BadRequestError('Invalid refresh token.');
    }

    // Reuse detection: any already-rotated or revoked refresh token revokes the entire grant!
    if (tok.rotatedAt || tok.revokedAt) {
      await this.repo.revokeGrantAndTokens(tok.grantId);
      throw new BadRequestError(
        'Refresh token reuse detected; entire grant has been revoked.',
      );
    }
    if (tok.clientId !== client.clientId || tok.refreshExpiresAt <= new Date()) {
      throw new BadRequestError('Refresh token expired or invalid for client.');
    }

    const rotated = await this.repo.markTokenRotatedAtomic(tok.id);
    if (!rotated) {
      await this.repo.revokeGrantAndTokens(tok.grantId);
      throw new BadRequestError(
        'Concurrent refresh token reuse detected; entire grant revoked.',
      );
    }

    const grant = await this.repo.findGrantById(tok.grantId);
    if (!grant || grant.revokedAt) {
      throw new BadRequestError('OAuth grant has been revoked.');
    }

    return this.issueTokenPair(grant.id, client.clientId, grant.userId, grant.scope);
  }

  async revokeToken(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const hash = hashToken(rawToken);
    if (rawToken.startsWith('ktk_ort_')) {
      const tok = await this.repo.findTokenByRefreshHash(hash);
      if (tok) await this.repo.revokeGrantAndTokens(tok.grantId);
      return;
    }
    if (rawToken.startsWith('ktk_oat_')) {
      const tok = await this.repo.findTokenByAccessHash(hash);
      if (tok) await this.repo.revokeTokenById(tok.id);
    }
  }

  async listGrantsForUser(userId: string): Promise<OAuthGrantDto[]> {
    const grants = await this.repo.listActiveGrantsForUser(userId);
    const clients = await this.repo.findClientsByClientIds(
      Array.from(new Set(grants.map((g) => g.clientId))),
    );
    const nameByClient = new Map(clients.map((c) => [c.clientId, c.clientName]));
    return grants.map((g) => ({
      id: g.id,
      clientId: g.clientId,
      clientName: nameByClient.get(g.clientId) ?? g.clientId,
      scope: g.scope,
      workspaceIds: [...g.workspaceIds],
      defaultWorkspaceId: g.defaultWorkspaceId,
      createdAt: g.createdAt.toISOString(),
      lastUsedAt: g.lastUsedAt?.toISOString() ?? null,
    }));
  }

  async revokeGrantForUser(userId: string, grantId: string): Promise<void> {
    const grant = await this.repo.findGrantById(grantId);
    if (!grant || grant.userId !== userId) {
      throw new NotFoundError('OAuth grant not found.');
    }
    await this.repo.revokeGrantAndTokens(grant.id);
  }

  private async verifyClientAuth(
    clientId: string,
    clientSecret?: string,
  ) {
    const client = await this.repo.findClientByClientId(clientId);
    if (!client) throw new BadRequestError('Unknown client_id.');
    if (client.tokenEndpointAuthMethod === 'client_secret_post') {
      if (
        !clientSecret ||
        !client.clientSecretHash ||
        hashToken(clientSecret) !== client.clientSecretHash
      ) {
        throw new ForbiddenError('Invalid client_secret.');
      }
    }
    return client;
  }

  private async issueTokenPair(
    grantId: string,
    clientId: string,
    userId: string,
    scope: string,
  ): Promise<OAuthTokenResponse> {
    const access = generateCredentialToken('oat');
    const refresh = generateCredentialToken('ort');
    const now = Date.now();
    await this.repo.createTokenPair({
      id: uuidv7(),
      grantId,
      clientId,
      userId,
      accessTokenHash: access.hash,
      accessExpiresAt: new Date(now + ACCESS_TOKEN_TTL_SECONDS * 1000),
      refreshTokenHash: refresh.hash,
      refreshExpiresAt: new Date(now + REFRESH_TOKEN_TTL_MS),
    });
    return {
      access_token: access.raw,
      token_type: 'Bearer',
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: refresh.raw,
      scope,
    };
  }
}
