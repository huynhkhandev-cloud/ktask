import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CurrentUser, Public } from '@nestjs/authentication';
import type { Response } from 'express';
import {
  type CreateIntegrationKeyInput,
  createIntegrationKeySchema,
  type CreateMcpTokenInput,
  createMcpTokenSchema,
  type OAuthClientRegisterInput,
  oauthClientRegisterSchema,
  type OAuthConsentDecisionInput,
  oauthConsentDecisionSchema,
} from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import { UnauthorizedError } from '../../../../core/errors/app-error';
import type { Principal } from '../../../../core/security/principal';
import { SkipRateLimit } from '../../../../core/security/skip-rate-limit.decorator';
import { TolerateStaleWorkspace } from '../../../../core/security/tolerate-stale-workspace.decorator';
import { CredentialsUseCase } from '../../application/use-cases/credentials.use-case';
import {
  type JsonRpcRequest,
  McpServerUseCase,
} from '../../application/use-cases/mcp-server.use-case';
import { OAuthServerUseCase } from '../../application/use-cases/oauth-server.use-case';

@Controller('identity')
export class CredentialsController {
  constructor(private readonly creds: CredentialsUseCase) {}

  @Get('mcp-tokens')
  listMcpTokens(@CurrentUser() user: Principal) {
    return this.creds.listMcpTokens(user.userId);
  }

  @Post('mcp-tokens')
  createMcpToken(
    @CurrentUser() user: Principal,
    @Body({ schema: createMcpTokenSchema }) body: CreateMcpTokenInput,
  ) {
    return this.creds.createMcpToken(user.userId, body);
  }

  @Delete('mcp-tokens/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeMcpToken(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
  ) {
    await this.creds.revokeMcpToken(user.userId, id);
  }

  @Get('integration-keys')
  listIntegrationKeys() {
    return this.creds.listIntegrationKeys();
  }

  @Post('integration-keys')
  createIntegrationKey(
    @CurrentUser() user: Principal,
    @Body({ schema: createIntegrationKeySchema })
    body: CreateIntegrationKeyInput,
  ) {
    return this.creds.createIntegrationKey(user.userId, body);
  }

  @Delete('integration-keys/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeIntegrationKey(@Param('id') id: string) {
    await this.creds.revokeIntegrationKey(id);
  }
}

/** Consent & Grant management endpoints (no workspace header needed). */
@SkipRateLimit()
@Controller('identity/oauth')
@TolerateStaleWorkspace()
export class OAuthConsentController {
  constructor(private readonly oauth: OAuthServerUseCase) {}

  @Get('requests/:id')
  getConsentRequest(@CurrentUser() user: Principal, @Param('id') id: string) {
    return this.oauth.getConsentRequest(user.userId, id);
  }

  @Post('requests/:id/decision')
  @HttpCode(HttpStatus.OK)
  decideConsent(
    @CurrentUser() user: Principal,
    @Param('id') id: string,
    @Body({ schema: oauthConsentDecisionSchema })
    body: OAuthConsentDecisionInput,
  ) {
    return this.oauth.decideConsent(user.userId, id, body);
  }

  @Get('grants')
  listGrants(@CurrentUser() user: Principal) {
    return this.oauth.listGrantsForUser(user.userId);
  }

  @Delete('grants/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeGrant(@CurrentUser() user: Principal, @Param('id') id: string) {
    await this.oauth.revokeGrantForUser(user.userId, id);
  }
}

/** Root-level OAuth 2.1 Discovery & Protocol endpoints (excluded from /api prefix). */
@SkipRateLimit()
@Controller()
export class OAuthServerController {
  constructor(private readonly oauth: OAuthServerUseCase) {}

  @Get('.well-known/oauth-authorization-server')
  @Public()
  authServerMetadata() {
    return this.oauth.getAuthorizationServerMetadata();
  }

  @Get('.well-known/oauth-protected-resource')
  @Public()
  protectedResourceMetadata() {
    return this.oauth.getProtectedResourceMetadata();
  }

  @Get('.well-known/oauth-protected-resource/mcp')
  @Public()
  protectedResourceMcpMetadata() {
    return this.oauth.getProtectedResourceMetadata();
  }

  @Post('oauth/register')
  @Public()
  register(
    @Body({ schema: oauthClientRegisterSchema })
    body: OAuthClientRegisterInput,
  ) {
    return this.oauth.registerClient(body);
  }

  @Get('oauth/authorize')
  @Public()
  async authorize(
    @Query()
    query: {
      response_type?: string;
      client_id?: string;
      redirect_uri?: string;
      scope?: string;
      state?: string;
      code_challenge?: string;
      code_challenge_method?: string;
    },
    @Res() res: Response,
  ) {
    const { consentUrl } = await this.oauth.startAuthorization(query);
    res.redirect(302, consentUrl);
  }

  @Post('oauth/token')
  @Public()
  @HttpCode(HttpStatus.OK)
  token(
    @Body()
    body: {
      grant_type?: string;
      code?: string;
      redirect_uri?: string;
      client_id?: string;
      client_secret?: string;
      code_verifier?: string;
      refresh_token?: string;
    },
  ) {
    return this.oauth.exchangeToken(body ?? {});
  }

  @Post('oauth/revoke')
  @Public()
  @HttpCode(HttpStatus.OK)
  async revoke(@Body() body: { token?: string }) {
    await this.oauth.revokeToken(body?.token);
    return { revoked: true };
  }
}

/**
 * Root-level Streamable HTTP MCP endpoint (`/mcp`, excluded from /api prefix).
 * Exempt from the global rate limit: agents create tasks in bursts, and the
 * endpoint is @Public so every caller would otherwise share one per-IP bucket.
 */
@SkipRateLimit()
@Controller('mcp')
export class McpController {
  private readonly issuerBaseUrl: string;

  constructor(
    private readonly mcp: McpServerUseCase,
    config: ConfigService<Env, true>,
  ) {
    this.issuerBaseUrl = config
      .get('OAUTH_CALLBACK_BASE_URL', { infer: true })
      .replace(/\/$/, '');
  }

  /** This server offers no server-initiated SSE stream. */
  @Get()
  @Public()
  @HttpCode(HttpStatus.METHOD_NOT_ALLOWED)
  @Header('Allow', 'POST')
  noStream(): void {}

  @Post()
  @Public()
  @HttpCode(HttpStatus.OK)
  async handle(
    @Headers('authorization') authHeader: string | undefined,
    @Headers('x-workspace-id') workspaceHeader: string | undefined,
    @Body() body: JsonRpcRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const reply = await this.mcp.handleJsonRpc(
        authHeader,
        workspaceHeader,
        body ?? {},
      );
      // Streamable HTTP: a notification has no id and gets 202 with no body.
      // Strict clients drop the connection when they get a JSON-RPC reply.
      if (body?.method?.startsWith('notifications/') && body.id === undefined) {
        res.status(HttpStatus.ACCEPTED);
        return;
      }
      return reply;
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        res.setHeader(
          'WWW-Authenticate',
          `Bearer resource_metadata="${this.issuerBaseUrl}/.well-known/oauth-protected-resource/mcp"`,
        );
      }
      throw err;
    }
  }
}
