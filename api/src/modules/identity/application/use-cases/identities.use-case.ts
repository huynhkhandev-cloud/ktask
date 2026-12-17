import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IdentitiesResponse, OAuthProvider } from '@ktask/contracts';
import type { Env } from '../../../../core/config/env';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../../../core/errors/app-error';
import {
  EXTERNAL_IDENTITY_REPOSITORY,
  type ExternalIdentityRepository,
} from '../ports/external-identity.repository';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../ports/user.repository';

@Injectable()
export class IdentitiesUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(EXTERNAL_IDENTITY_REPOSITORY)
    private readonly identities: ExternalIdentityRepository,
    private readonly config: ConfigService<Env, true>,
  ) {}

  availableProviders(): OAuthProvider[] {
    const providers: OAuthProvider[] = [];
    if (
      this.config.get('GOOGLE_CLIENT_ID', { infer: true }) &&
      this.config.get('GOOGLE_CLIENT_SECRET', { infer: true })
    ) {
      providers.push('google');
    }
    if (
      this.config.get('GITHUB_CLIENT_ID', { infer: true }) &&
      this.config.get('GITHUB_CLIENT_SECRET', { infer: true })
    ) {
      providers.push('github');
    }
    if (
      this.config.get('KAUTH_CLIENT_ID', { infer: true }) &&
      this.config.get('KAUTH_CLIENT_SECRET', { infer: true })
    ) {
      providers.push('kauth');
    }
    return providers;
  }

  async list(userId: string): Promise<IdentitiesResponse> {
    const found = await this.users.findWithCredentialsById(userId);
    if (!found) throw new UnauthorizedError();
    const linked = await this.identities.listByUserId(userId);
    return {
      hasPassword: found.passwordHash !== null,
      identities: linked.map((item) => ({
        provider: item.provider,
        email: item.email,
        linkedAt: item.linkedAt.toISOString(),
      })),
      availableProviders: this.availableProviders(),
    };
  }

  async unlink(userId: string, provider: OAuthProvider): Promise<void> {
    const found = await this.users.findWithCredentialsById(userId);
    if (!found) throw new UnauthorizedError();
    const linked = await this.identities.listByUserId(userId);
    if (!linked.some((item) => item.provider === provider)) {
      throw new NotFoundError('That provider is not linked to your account.');
    }
    const methodCount = (found.passwordHash ? 1 : 0) + linked.length;
    if (methodCount <= 1) {
      throw new ConflictError('You cannot unlink your last sign-in method.');
    }
    await this.identities.deleteByUserAndProvider(userId, provider);
  }
}
