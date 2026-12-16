import type { OAuthProvider } from '@ktask/contracts';
import type { ExternalIdentity } from '../../domain/user.entity';

export interface CreateExternalIdentityInput {
  readonly id: string;
  readonly userId: string;
  readonly provider: OAuthProvider;
  readonly providerUserId: string;
  readonly email: string | null;
  readonly linkedAt: Date;
}

export interface ExternalIdentityRepository {
  findByProviderUser(
    provider: OAuthProvider,
    providerUserId: string,
  ): Promise<ExternalIdentity | null>;
  listByUserId(userId: string): Promise<ExternalIdentity[]>;
  listByUserIds(userIds: readonly string[]): Promise<ExternalIdentity[]>;
  create(input: CreateExternalIdentityInput): Promise<ExternalIdentity>;
  deleteByUserAndProvider(
    userId: string,
    provider: OAuthProvider,
  ): Promise<boolean>;
}

export const EXTERNAL_IDENTITY_REPOSITORY = Symbol(
  'ExternalIdentityRepository',
);
