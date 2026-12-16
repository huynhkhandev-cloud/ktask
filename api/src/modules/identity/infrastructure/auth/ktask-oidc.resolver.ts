import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  type OAuthTokens,
  OidcAccountResolver,
  type OidcProfile,
  type OidcResolveContext,
} from '@nestjs/authentication';
import type { OAuthProvider } from '@ktask/contracts';
import { OAuthFlowUseCase } from '../../application/use-cases/oauth-flow.use-case';

@Injectable()
export class KtaskOidcResolver extends OidcAccountResolver {
  constructor(
    private readonly oauthFlow: OAuthFlowUseCase,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  async resolveUser(
    profile: OidcProfile,
    _tokens: OAuthTokens,
    context: OidcResolveContext,
  ): Promise<{ id: string } | null> {
    if (profile.provider !== 'google' && profile.provider !== 'github') {
      return null;
    }
    return this.oauthFlow.resolveProfile(
      {
        provider: profile.provider as OAuthProvider,
        subject: profile.subject,
        email: profile.email ?? null,
        emailVerified: profile.emailVerified === true,
        name: profile.name ?? null,
        picture: profile.picture ?? null,
      },
      { linkToUserId: context.linkTo?.id },
    );
  }
}
