import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Query,
  Redirect,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CurrentSession,
  CurrentUser,
  OidcService,
  Public,
  type SessionRecord,
} from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import {
  type AuthActionResponse,
  type AuthSessionDto,
  type ChangePasswordInput,
  changePasswordSchema,
  type CompleteOAuthRegistrationInput,
  completeOAuthRegistrationSchema,
  type ConfirmOAuthLinkInput,
  confirmOAuthLinkSchema,
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type IdentitiesResponse,
  type LoginInput,
  loginSchema,
  type OAuthLinkStartResponse,
  type OAuthPendingInfoResponse,
  type OAuthProvider,
  oauthProviderSchema,
  oauthStartQuerySchema,
  type RegisterInput,
  registerSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
  type VerifyEmailInput,
  verifyEmailSchema,
} from '@ktask/contracts';
import type { Response } from 'express';
import { z } from 'zod';
import type { Env } from '../../../../core/config/env';
import type { Principal } from '../../../../core/security/principal';
import { IdentitiesUseCase } from '../../application/use-cases/identities.use-case';
import {
  OAuthFlowUseCase,
  OAuthRedirectRequiredError,
} from '../../application/use-cases/oauth-flow.use-case';
import { PasswordUseCase } from '../../application/use-cases/password.use-case';
import { RegisterUseCase } from '../../application/use-cases/register.use-case';
import { SessionsUseCase } from '../../application/use-cases/sessions.use-case';
import { SignInUseCase } from '../../application/use-cases/sign-in.use-case';
import { SignOutUseCase } from '../../application/use-cases/sign-out.use-case';
import { VerifyEmailUseCase } from '../../application/use-cases/verify-email.use-case';
import { sanitizeReturnTo } from '../../domain/redirect.policy';

const pendingQuerySchema = z.object({
  token: z.string().trim().min(1),
  kind: z.enum(['register', 'link']).default('register'),
});

/** A coarse cause for the error page; provider messages stay in the server log. */
function oauthFailureReason(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('invalid_client')) return 'provider_config';
  if (message.includes('unavailable')) return 'provider_unavailable';
  return 'sign_in_failed';
}

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  private readonly appBaseUrl: string;
  private readonly cookieSecure: boolean;

  constructor(
    private readonly registerUseCase: RegisterUseCase,
    private readonly signInUseCase: SignInUseCase,
    private readonly signOutUseCase: SignOutUseCase,
    private readonly verifyEmailUseCase: VerifyEmailUseCase,
    private readonly passwordUseCase: PasswordUseCase,
    private readonly sessionsUseCase: SessionsUseCase,
    private readonly identitiesUseCase: IdentitiesUseCase,
    private readonly oauthFlowUseCase: OAuthFlowUseCase,
    private readonly oidc: OidcService,
    config: ConfigService<Env, true>,
  ) {
    this.appBaseUrl = config
      .get('APP_BASE_URL', { infer: true })
      .replace(/\/$/, '');
    this.cookieSecure = config.get('SESSION_COOKIE_SECURE', { infer: true });
  }

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('register')
  register(
    @Body({ schema: registerSchema }) body: RegisterInput,
  ): Promise<AuthActionResponse> {
    return this.registerUseCase.execute(body);
  }

  @Public()
  @Throttle({ auth: { limit: 15, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  login(
    @Body({ schema: loginSchema }) body: LoginInput,
  ): Promise<AuthActionResponse> {
    return this.signInUseCase.execute(body);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(): Promise<void> {
    await this.signOutUseCase.execute();
  }

  @Public()
  @Get('providers')
  listProviders(): { providers: OAuthProvider[] } {
    return { providers: this.identitiesUseCase.availableProviders() };
  }

  @Public()
  @Get('oauth/pending')
  getOAuthPending(
    @Query({ schema: pendingQuerySchema })
    query: z.infer<typeof pendingQuerySchema>,
  ): Promise<OAuthPendingInfoResponse> {
    return this.oauthFlowUseCase.getPendingInfo(
      query.token,
      query.kind === 'link' ? 'oauth_link_pending' : 'oauth_register_pending',
    );
  }

  @Public()
  @Post('oauth/complete-registration')
  completeOAuthRegistration(
    @Body({ schema: completeOAuthRegistrationSchema })
    body: CompleteOAuthRegistrationInput,
  ): Promise<AuthActionResponse & { returnTo: string }> {
    return this.oauthFlowUseCase.completeRegistration(body);
  }

  @Public()
  @Throttle({ auth: { limit: 15, ttl: 60_000 } })
  @Post('oauth/confirm-link')
  @HttpCode(200)
  confirmOAuthLink(
    @Body({ schema: confirmOAuthLinkSchema }) body: ConfirmOAuthLinkInput,
  ): Promise<AuthActionResponse & { returnTo: string }> {
    return this.oauthFlowUseCase.confirmLink(body);
  }

  @Public()
  @Get('oauth/:provider')
  @Redirect()
  async startOAuth(
    @Param('provider', { schema: oauthProviderSchema }) provider: OAuthProvider,
    @Query({ schema: oauthStartQuerySchema })
    query: z.infer<typeof oauthStartQuerySchema>,
  ): Promise<{ url: string }> {
    const redirectTo = sanitizeReturnTo(query.returnTo, '/dashboard');
    const result = await this.oidc.start(provider, { redirectTo });
    return { url: result.url };
  }

  @Public()
  @Get('oauth/:provider/callback')
  @Redirect()
  async oauthCallback(
    @Param('provider', { schema: oauthProviderSchema }) provider: OAuthProvider,
    @Query() query: Record<string, unknown>,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ url: string }> {
    if (query.error === 'access_denied') {
      this.clearOidcTxCookie(response);
      return { url: `${this.appBaseUrl}/login?error=provider_cancelled` };
    }
    try {
      const result = await this.oidc.finish(provider, query);
      return { url: `${this.appBaseUrl}${sanitizeReturnTo(result.url)}` };
    } catch (error) {
      if (error instanceof OAuthRedirectRequiredError) {
        this.clearOidcTxCookie(response);
        return {
          url: `${this.appBaseUrl}${sanitizeReturnTo(error.redirectUrl, '/login')}`,
        };
      }
      // A browser navigated here, so answer with a page rather than raw JSON.
      this.logger.warn(
        `${provider} sign-in failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      this.clearOidcTxCookie(response);
      return {
        url: `${this.appBaseUrl}/auth/error?reason=${oauthFailureReason(error)}`,
      };
    }
  }

  @Post('oauth/:provider/link')
  @HttpCode(200)
  async startOAuthLink(
    @Param('provider', { schema: oauthProviderSchema }) provider: OAuthProvider,
  ): Promise<OAuthLinkStartResponse> {
    const result = await this.oidc.start(provider, {
      redirectTo: '/settings',
      link: true,
    });
    return { url: result.url };
  }

  @Get('identities')
  listIdentities(
    @CurrentUser() user: Principal,
  ): Promise<IdentitiesResponse> {
    return this.identitiesUseCase.list(user.userId);
  }

  @Delete('identities/:provider')
  @HttpCode(204)
  async unlinkProvider(
    @CurrentUser() user: Principal,
    @Param('provider', { schema: oauthProviderSchema }) provider: OAuthProvider,
  ): Promise<void> {
    await this.identitiesUseCase.unlink(user.userId, provider);
  }

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('password/forgot')
  @HttpCode(202)
  forgotPassword(
    @Body({ schema: forgotPasswordSchema }) body: ForgotPasswordInput,
  ): { accepted: true } {
    this.passwordUseCase.requestReset(body);
    return { accepted: true };
  }

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('password/reset')
  @HttpCode(204)
  async resetPassword(
    @Body({ schema: resetPasswordSchema }) body: ResetPasswordInput,
  ): Promise<void> {
    await this.passwordUseCase.reset(body);
  }

  @Post('password/change')
  @HttpCode(204)
  async changePassword(
    @CurrentUser() user: Principal,
    @CurrentSession() session: SessionRecord | undefined,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordInput,
  ): Promise<void> {
    await this.passwordUseCase.change(user.userId, session?.id, body);
  }

  @Public()
  @Post('email/verify')
  @HttpCode(200)
  verifyEmail(
    @Body({ schema: verifyEmailSchema }) body: VerifyEmailInput,
  ): Promise<{ verified: true; email: string }> {
    return this.verifyEmailUseCase.execute(body);
  }

  @Post('email/resend-verification')
  @HttpCode(202)
  async resendVerification(
    @CurrentUser() user: Principal,
  ): Promise<{ accepted: true }> {
    await this.verifyEmailUseCase.resend(user.userId);
    return { accepted: true };
  }

  @Get('sessions')
  listSessions(
    @CurrentUser() user: Principal,
    @CurrentSession() session: SessionRecord | undefined,
  ): Promise<AuthSessionDto[]> {
    return this.sessionsUseCase.list(user.userId, session?.id);
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(
    @CurrentUser() user: Principal,
    @Param('id') sessionId: string,
  ): Promise<void> {
    await this.sessionsUseCase.revoke(user.userId, sessionId);
  }

  private clearOidcTxCookie(response: Response): void {
    const name = this.cookieSecure ? '__Host-oidc_tx' : 'oidc_tx';
    const secure = this.cookieSecure ? '; Secure' : '';
    response.append(
      'Set-Cookie',
      `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
    );
  }
}
