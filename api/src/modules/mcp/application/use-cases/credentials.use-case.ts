import { Inject, Injectable } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';
import type {
  CreatedIntegrationApiKeyDto,
  CreatedMcpTokenDto,
  CreateIntegrationKeyInput,
  CreateMcpTokenInput,
  IntegrationApiKeyDto,
  McpTokenDto,
} from '@ktask/contracts';
import {
  getWorkspaceId,
  getWorkspaceRole,
  runInWorkspace,
} from '../../../../core/context/request-context';
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../../../core/errors/app-error';
import {
  ENTITLEMENTS,
  type Entitlements,
} from '../../../../core/ports/entitlements';
import { WorkspacesFacade } from '../../../workspaces';
import {
  generateCredentialToken,
  hashToken,
} from '../../domain/mcp-oauth.policy';
import {
  type IntegrationKeyEntity,
  MCP_REPOSITORY,
  type McpRepository,
  type McpTokenEntity,
} from '../ports/mcp.repositories';

export interface VerifiedMcpPrincipal {
  readonly authKind: 'personal_token' | 'oauth_token';
  readonly tokenId: string;
  readonly userId: string;
  readonly allowedWorkspaceIds: readonly string[];
  readonly defaultWorkspaceId: string;
}

export interface VerifiedApiKeyContext {
  readonly keyId: string;
  readonly workspaceId: string;
}

@Injectable()
export class CredentialsUseCase {
  constructor(
    @Inject(MCP_REPOSITORY) private readonly repo: McpRepository,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
    private readonly workspaces: WorkspacesFacade,
  ) {}

  // ---- Personal MCP Tokens (`ktk_mcp_`) ----

  async listMcpTokens(userId: string): Promise<McpTokenDto[]> {
    const workspaceId = getWorkspaceId()!;
    const items = await this.repo.listMcpTokens(workspaceId, userId);
    return items.map((t) => this.toMcpTokenDto(t));
  }

  async createMcpToken(
    userId: string,
    input: CreateMcpTokenInput,
  ): Promise<CreatedMcpTokenDto> {
    const workspaceId = getWorkspaceId()!;
    await this.entitlements.ensureFeature('Mcp');

    const { raw, hash, prefix } = generateCredentialToken('mcp');
    const expiresAt = input.expiresInDays
      ? new Date(Date.now() + input.expiresInDays * 86_400_000)
      : null;

    const created = await this.repo.createMcpToken({
      id: uuidv7(),
      workspaceId,
      userId,
      name: input.name,
      prefix,
      tokenHash: hash,
      expiresAt,
    });
    return { ...this.toMcpTokenDto(created), token: raw };
  }

  async revokeMcpToken(userId: string, id: string): Promise<void> {
    const workspaceId = getWorkspaceId()!;
    const revoked = await this.repo.revokeMcpToken(workspaceId, userId, id);
    if (!revoked) throw new NotFoundError('MCP token not found.');
  }

  // ---- Integration API Keys (`ktk_key_`) ----

  async listIntegrationKeys(): Promise<IntegrationApiKeyDto[]> {
    this.requireAdminOrOwner();
    const workspaceId = getWorkspaceId()!;
    const items = await this.repo.listIntegrationKeys(workspaceId);
    return items.map((k) => this.toIntegrationKeyDto(k));
  }

  async createIntegrationKey(
    userId: string,
    input: CreateIntegrationKeyInput,
  ): Promise<CreatedIntegrationApiKeyDto> {
    this.requireAdminOrOwner();
    const workspaceId = getWorkspaceId()!;
    await this.entitlements.ensureFeature('Mcp');

    const { raw, hash, prefix } = generateCredentialToken('key');
    const expiresAt = input.expiresInDays
      ? new Date(Date.now() + input.expiresInDays * 86_400_000)
      : null;

    const created = await this.repo.createIntegrationKey({
      id: uuidv7(),
      workspaceId,
      name: input.name,
      prefix,
      keyHash: hash,
      expiresAt,
      createdBy: userId,
    });
    return { ...this.toIntegrationKeyDto(created), apiKey: raw };
  }

  async revokeIntegrationKey(id: string): Promise<void> {
    this.requireAdminOrOwner();
    const workspaceId = getWorkspaceId()!;
    const revoked = await this.repo.revokeIntegrationKey(workspaceId, id);
    if (!revoked) throw new NotFoundError('Integration API key not found.');
  }

  // ---- Token Verification for MCP & Public API ----

  async verifyMcpBearerToken(rawToken: string): Promise<VerifiedMcpPrincipal> {
    if (!rawToken) {
      throw new UnauthorizedError('Missing bearer token.');
    }
    const now = new Date();
    const hash = hashToken(rawToken);

    if (rawToken.startsWith('ktk_mcp_')) {
      const tok = await this.repo.findMcpTokenByHash(hash);
      if (!tok || tok.revokedAt || (tok.expiresAt && tok.expiresAt <= now)) {
        throw new UnauthorizedError('Invalid or expired MCP token.');
      }
      const member = await this.workspaces.isActiveMember(
        tok.workspaceId,
        tok.userId,
      );
      if (!member) {
        throw new UnauthorizedError('Token owner is no longer in workspace.');
      }
      const allowed = await runInWorkspace(tok.workspaceId, () =>
        this.entitlements.hasFeature('Mcp'),
      );
      if (!allowed) {
        throw new ForbiddenError('MCP feature is not included in the workspace plan.');
      }
      await this.repo.touchMcpToken(tok.id);
      return {
        authKind: 'personal_token',
        tokenId: tok.id,
        userId: tok.userId,
        allowedWorkspaceIds: [tok.workspaceId],
        defaultWorkspaceId: tok.workspaceId,
      };
    }

    if (rawToken.startsWith('ktk_oat_')) {
      const tok = await this.repo.findTokenByAccessHash(hash);
      if (!tok || tok.revokedAt || tok.accessExpiresAt <= now) {
        throw new UnauthorizedError('Invalid or expired OAuth access token.');
      }
      const grant = await this.repo.findGrantById(tok.grantId);
      if (!grant || grant.revokedAt) {
        throw new UnauthorizedError('OAuth grant has been revoked.');
      }
      await this.repo.touchGrant(grant.id);
      return {
        authKind: 'oauth_token',
        tokenId: tok.id,
        userId: grant.userId,
        allowedWorkspaceIds: [...grant.workspaceIds],
        defaultWorkspaceId: grant.defaultWorkspaceId,
      };
    }

    throw new UnauthorizedError('Unsupported bearer token format.');
  }

  async verifyIntegrationApiKey(rawKey: string): Promise<VerifiedApiKeyContext> {
    if (!rawKey || !rawKey.startsWith('ktk_key_')) {
      throw new UnauthorizedError('Valid integration API key required.');
    }
    const now = new Date();
    const key = await this.repo.findIntegrationKeyByHash(hashToken(rawKey));
    if (!key || key.revokedAt || (key.expiresAt && key.expiresAt <= now)) {
      throw new UnauthorizedError('Invalid or expired integration API key.');
    }
    const allowed = await runInWorkspace(key.workspaceId, () =>
      this.entitlements.hasFeature('Mcp'),
    );
    if (!allowed) {
      throw new ForbiddenError('Public API / MCP feature is not included in this workspace plan.');
    }
    await this.repo.touchIntegrationKey(key.id);
    return { keyId: key.id, workspaceId: key.workspaceId };
  }

  private requireAdminOrOwner(): void {
    const role = getWorkspaceRole();
    if (role !== 'WorkspaceOwner' && role !== 'WorkspaceAdmin') {
      throw new ForbiddenError('Workspace admin or owner access required.');
    }
  }

  private toMcpTokenDto(t: McpTokenEntity): McpTokenDto {
    return {
      id: t.id,
      name: t.name,
      prefix: t.prefix,
      workspaceId: t.workspaceId,
      expiresAt: t.expiresAt?.toISOString() ?? null,
      lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
    };
  }

  private toIntegrationKeyDto(k: IntegrationKeyEntity): IntegrationApiKeyDto {
    return {
      id: k.id,
      name: k.name,
      prefix: k.prefix,
      workspaceId: k.workspaceId,
      expiresAt: k.expiresAt?.toISOString() ?? null,
      lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
      createdAt: k.createdAt.toISOString(),
    };
  }
}
