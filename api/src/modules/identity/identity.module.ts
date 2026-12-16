import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EXTERNAL_IDENTITY_REPOSITORY } from './application/ports/external-identity.repository';
import { PENDING_AUTH_TOKEN_REPOSITORY } from './application/ports/pending-auth-token.repository';
import { USER_REPOSITORY } from './application/ports/user.repository';
import { IdentitiesUseCase } from './application/use-cases/identities.use-case';
import { OAuthFlowUseCase } from './application/use-cases/oauth-flow.use-case';
import { PasswordUseCase } from './application/use-cases/password.use-case';
import { RegisterUseCase } from './application/use-cases/register.use-case';
import { SessionsUseCase } from './application/use-cases/sessions.use-case';
import { SignInUseCase } from './application/use-cases/sign-in.use-case';
import { SignOutUseCase } from './application/use-cases/sign-out.use-case';
import { VerifyEmailUseCase } from './application/use-cases/verify-email.use-case';
import { IdentityFacade } from './identity.facade';
import { AuthStorageRegistrar } from './infrastructure/auth/auth-storage.registrar';
import { KtaskEmailVerificationHandler } from './infrastructure/auth/ktask-email-verification.handler';
import { KtaskOidcResolver } from './infrastructure/auth/ktask-oidc.resolver';
import { KtaskPasswordResetHandler } from './infrastructure/auth/ktask-password-reset.handler';
import { SessionAuthProvider } from './infrastructure/auth/session-auth.provider';
import {
  AUTH_TOKEN_MODEL_NAME,
  AuthTokenSchema,
} from './infrastructure/persistence/auth-token.schema';
import { MongoEmailTokenStore } from './infrastructure/persistence/mongo-email-token.store';
import { MongoExternalIdentityRepository } from './infrastructure/persistence/mongo-external-identity.repository';
import { MongoOidcStateStore } from './infrastructure/persistence/mongo-oidc-state.store';
import { MongoPendingAuthTokenRepository } from './infrastructure/persistence/mongo-pending-auth-token.repository';
import { MongoSessionStore } from './infrastructure/persistence/mongo-session.store';
import { MongoUserRepository } from './infrastructure/persistence/mongo-user.repository';
import {
  SESSION_MODEL_NAME,
  SessionSchema,
} from './infrastructure/persistence/session.schema';
import {
  USER_IDENTITY_MODEL_NAME,
  UserIdentitySchema,
} from './infrastructure/persistence/user-identity.schema';
import {
  USER_MODEL_NAME,
  UserSchema,
} from './infrastructure/persistence/user.schema';
import { AuthController } from './presentation/http/auth.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: USER_MODEL_NAME, schema: UserSchema },
      { name: USER_IDENTITY_MODEL_NAME, schema: UserIdentitySchema },
      { name: SESSION_MODEL_NAME, schema: SessionSchema },
      { name: AUTH_TOKEN_MODEL_NAME, schema: AuthTokenSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [
    MongoUserRepository,
    { provide: USER_REPOSITORY, useExisting: MongoUserRepository },
    MongoExternalIdentityRepository,
    {
      provide: EXTERNAL_IDENTITY_REPOSITORY,
      useExisting: MongoExternalIdentityRepository,
    },
    MongoPendingAuthTokenRepository,
    {
      provide: PENDING_AUTH_TOKEN_REPOSITORY,
      useExisting: MongoPendingAuthTokenRepository,
    },
    MongoSessionStore,
    MongoEmailTokenStore,
    MongoOidcStateStore,
    AuthStorageRegistrar,
    SessionAuthProvider,
    KtaskEmailVerificationHandler,
    KtaskPasswordResetHandler,
    KtaskOidcResolver,
    RegisterUseCase,
    SignInUseCase,
    SignOutUseCase,
    VerifyEmailUseCase,
    PasswordUseCase,
    SessionsUseCase,
    IdentitiesUseCase,
    OAuthFlowUseCase,
    IdentityFacade,
  ],
  exports: [IdentityFacade],
})
export class IdentityModule {}
