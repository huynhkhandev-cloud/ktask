import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PasswordHasher, SignInService } from '@nestjs/authentication';
import {
  type AuthActionResponse,
  type CompleteOAuthRegistrationInput,
  type ConfirmOAuthLinkInput,
  ERROR_CODES,
  type OAuthPendingInfoResponse,
  type OAuthProvider,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../../../../core/errors/app-error';
import {
  type EmailVerifiedEvent,
  IDENTITY_EVENTS,
  type UserSignedInEvent,
} from '../../domain/identity.events';
import { sanitizeReturnTo } from '../../domain/redirect.policy';
import type {
  PendingOAuthLinkPayload,
  PendingOAuthRegistrationPayload,
} from '../../domain/user.entity';
import {
  EXTERNAL_IDENTITY_REPOSITORY,
  type ExternalIdentityRepository,
} from '../ports/external-identity.repository';
import {
  PENDING_AUTH_TOKEN_REPOSITORY,
  type PendingAuthTokenRepository,
} from '../ports/pending-auth-token.repository';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../ports/user.repository';

const PENDING_TOKEN_TTL_MS = 15 * 60 * 1000;

export interface OAuthProfileInput {
  readonly provider: OAuthProvider;
  readonly subject: string;
  readonly email?: string | null;
  readonly emailVerified?: boolean;
  readonly name?: string | null;
  readonly picture?: string | null;
}

/**
 * Thrown inside the OIDC account resolver when the callback cannot sign in
 * directly and must redirect the browser to a follow-up UI step (choose
 * username, prove control to link, or show a safe error).
 */
export class OAuthRedirectRequiredError extends Error {
  constructor(readonly redirectUrl: string) {
    super(`OAuth redirect required: ${redirectUrl}`);
    this.name = 'OAuthRedirectRequiredError';
  }
}

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function generateToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString('base64url');
  return { raw, hash: hashToken(raw) };
}

@Injectable()
export class OAuthFlowUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(EXTERNAL_IDENTITY_REPOSITORY)
    private readonly identities: ExternalIdentityRepository,
    @Inject(PENDING_AUTH_TOKEN_REPOSITORY)
    private readonly pendingTokens: PendingAuthTokenRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly signInService: SignInService,
    private readonly events: EventEmitter2,
  ) {}

  async resolveProfile(
    profile: OAuthProfileInput,
    options: { linkToUserId?: string; returnTo?: string } = {},
  ): Promise<{ id: string }> {
    const now = new Date();
    const safeReturnTo = sanitizeReturnTo(options.returnTo, '/dashboard');
    const normalizedEmail = profile.email?.trim().toLowerCase() || null;
    const providerEmailVerified =
      profile.emailVerified === true && normalizedEmail !== null;

    // Explicit link flow initiated by a signed-in user.
    if (options.linkToUserId) {
      const existing = await this.identities.findByProviderUser(
        profile.provider,
        profile.subject,
      );
      if (existing) {
        if (existing.userId === options.linkToUserId) {
          return { id: options.linkToUserId };
        }
        throw new OAuthRedirectRequiredError(
          `/settings?error=${ERROR_CODES.providerAlreadyLinked}`,
        );
      }
      const existingForUser = await this.identities.listByUserId(
        options.linkToUserId,
      );
      if (existingForUser.some((item) => item.provider === profile.provider)) {
        throw new OAuthRedirectRequiredError(
          `/settings?error=${ERROR_CODES.providerAlreadyLinked}`,
        );
      }
      await this.identities.create({
        id: uuidv7(),
        userId: options.linkToUserId,
        provider: profile.provider,
        providerUserId: profile.subject,
        email: providerEmailVerified ? normalizedEmail : null,
        linkedAt: now,
      });
      return { id: options.linkToUserId };
    }

    // 1. Known identity -> sign in.
    const known = await this.identities.findByProviderUser(
      profile.provider,
      profile.subject,
    );
    if (known) {
      const user = await this.users.findById(known.userId);
      if (!user || !user.isActive) {
        throw new OAuthRedirectRequiredError('/login?error=account_inactive');
      }
      await this.users.recordSuccessfulLogin(user.id, now);
      await this.events.emitAsync(IDENTITY_EVENTS.userSignedIn, {
        userId: user.id,
        email: user.email,
        emailVerified: user.emailVerifiedAt !== null,
      } satisfies UserSignedInEvent);
      return { id: user.id };
    }

    // Never link or register on an unverified provider email.
    if (!providerEmailVerified || !normalizedEmail) {
      throw new OAuthRedirectRequiredError(
        `/login?error=${ERROR_CODES.emailUnverified}`,
      );
    }

    // 2. Existing user with matching email -> link ONLY when local email is also verified AND user proves control.
    const existingUser = await this.users.findByEmail(normalizedEmail);
    if (existingUser) {
      if (!existingUser.emailVerifiedAt) {
        throw new OAuthRedirectRequiredError(
          `/login?error=${ERROR_CODES.emailAlreadyUsed}`,
        );
      }
      const { raw, hash } = generateToken();
      await this.pendingTokens.create<
        PendingOAuthLinkPayload & Record<string, unknown>
      >({
        id: uuidv7(),
        purpose: 'oauth_link_pending',
        tokenHash: hash,
        userId: existingUser.id,
        payload: {
          provider: profile.provider,
          providerUserId: profile.subject,
          email: normalizedEmail,
          targetUserId: existingUser.id,
          returnTo: safeReturnTo,
        },
        expiresAt: new Date(now.getTime() + PENDING_TOKEN_TTL_MS),
      });
      const params = new URLSearchParams({
        linkToken: raw,
        provider: profile.provider,
      });
      throw new OAuthRedirectRequiredError(`/login?${params.toString()}`);
    }

    // 3. New account -> user picks a username.
    const { raw, hash } = generateToken();
    await this.pendingTokens.create<
      PendingOAuthRegistrationPayload & Record<string, unknown>
    >({
      id: uuidv7(),
      purpose: 'oauth_register_pending',
      tokenHash: hash,
      userId: null,
      payload: {
        provider: profile.provider,
        providerUserId: profile.subject,
        email: normalizedEmail,
        emailVerified: true,
        displayName: profile.name?.trim() || null,
        avatarUrl: profile.picture?.trim() || null,
        returnTo: safeReturnTo,
      },
      expiresAt: new Date(now.getTime() + PENDING_TOKEN_TTL_MS),
    });
    const params = new URLSearchParams({ token: raw });
    throw new OAuthRedirectRequiredError(
      `/auth/choose-username?${params.toString()}`,
    );
  }

  async getPendingInfo(
    token: string,
    purpose: 'oauth_register_pending' | 'oauth_link_pending',
  ): Promise<OAuthPendingInfoResponse> {
    const record = await this.pendingTokens.findActiveByHash(
      hashToken(token),
      purpose,
      new Date(),
    );
    if (!record) {
      throw new AppError('Invalid or expired sign-in token.', 400);
    }
    const payload = record.payload as Partial<
      PendingOAuthRegistrationPayload & PendingOAuthLinkPayload
    >;
    return {
      provider: payload.provider!,
      email: payload.email ?? null,
      suggestedDisplayName: payload.displayName ?? null,
    };
  }

  async completeRegistration(
    input: CompleteOAuthRegistrationInput,
  ): Promise<AuthActionResponse & { returnTo: string }> {
    const now = new Date();
    const tokenHash = hashToken(input.token);
    const active = await this.pendingTokens.findActiveByHash<
      PendingOAuthRegistrationPayload & Record<string, unknown>
    >(tokenHash, 'oauth_register_pending', now);
    if (!active) {
      throw new AppError('Invalid or expired registration token.', 400);
    }

    const existingUsername = await this.users.findByUsername(input.username);
    if (existingUsername) {
      throw new ConflictError('That username is already taken.');
    }
    if (!active.payload.email) {
      throw new AppError('Verified email is required.', 400);
    }

    const consumed = await this.pendingTokens.consumeByHash<
      PendingOAuthRegistrationPayload & Record<string, unknown>
    >(tokenHash, 'oauth_register_pending', now);
    if (!consumed) {
      throw new AppError('Invalid or expired registration token.', 400);
    }

    const displayName =
      input.displayName?.trim() ||
      consumed.payload.displayName ||
      input.username;

    const user = await this.users.create({
      id: uuidv7(),
      username: input.username,
      email: consumed.payload.email!,
      emailVerifiedAt: now,
      passwordHash: null,
      displayName,
      avatarUrl: consumed.payload.avatarUrl,
    });

    await this.identities.create({
      id: uuidv7(),
      userId: user.id,
      provider: consumed.payload.provider,
      providerUserId: consumed.payload.providerUserId,
      email: consumed.payload.email,
      linkedAt: now,
    });

    await this.signInService.signIn(user.id, {
      method: `oidc:${consumed.payload.provider}`,
    });
    await this.events.emitAsync(IDENTITY_EVENTS.emailVerified, {
      userId: user.id,
      email: user.email,
    } satisfies EmailVerifiedEvent);
    await this.events.emitAsync(IDENTITY_EVENTS.userSignedIn, {
      userId: user.id,
      email: user.email,
      emailVerified: true,
    } satisfies UserSignedInEvent);

    return {
      userId: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      emailVerified: true,
      returnTo: sanitizeReturnTo(consumed.payload.returnTo, '/dashboard'),
    };
  }

  async confirmLink(
    input: ConfirmOAuthLinkInput,
  ): Promise<AuthActionResponse & { returnTo: string }> {
    const now = new Date();
    const tokenHash = hashToken(input.token);
    const active = await this.pendingTokens.findActiveByHash<
      PendingOAuthLinkPayload & Record<string, unknown>
    >(tokenHash, 'oauth_link_pending', now);
    if (!active) {
      throw new AppError('Invalid or expired link token.', 400);
    }

    const found = await this.users.findWithCredentialsById(
      active.payload.targetUserId,
    );
    const valid = await this.passwordHasher.verify(
      input.password,
      found?.passwordHash ?? undefined,
    );
    if (!valid || !found || !found.passwordHash) {
      throw new UnauthorizedError('Invalid username or password.');
    }
    if (!found.user.isActive) {
      throw new ForbiddenError('Your account is inactive.');
    }

    const consumed = await this.pendingTokens.consumeByHash<
      PendingOAuthLinkPayload & Record<string, unknown>
    >(tokenHash, 'oauth_link_pending', now);
    if (!consumed) {
      throw new AppError('Invalid or expired link token.', 400);
    }

    const alreadyLinked = await this.identities.findByProviderUser(
      consumed.payload.provider,
      consumed.payload.providerUserId,
    );
    if (alreadyLinked && alreadyLinked.userId !== found.user.id) {
      throw new ConflictError(
        'That provider account is already linked to another user.',
        ERROR_CODES.providerAlreadyLinked,
      );
    }
    if (!alreadyLinked) {
      await this.identities.create({
        id: uuidv7(),
        userId: found.user.id,
        provider: consumed.payload.provider,
        providerUserId: consumed.payload.providerUserId,
        email: consumed.payload.email,
        linkedAt: now,
      });
    }

    await this.users.recordSuccessfulLogin(found.user.id, now);
    await this.signInService.signIn(found.user.id, {
      method: `oidc:${consumed.payload.provider}`,
    });
    await this.events.emitAsync(IDENTITY_EVENTS.userSignedIn, {
      userId: found.user.id,
      email: found.user.email,
      emailVerified: found.user.emailVerifiedAt !== null,
    } satisfies UserSignedInEvent);

    return {
      userId: found.user.id,
      username: found.user.username,
      email: found.user.email,
      displayName: found.user.displayName,
      emailVerified: found.user.emailVerifiedAt !== null,
      returnTo: sanitizeReturnTo(consumed.payload.returnTo, '/dashboard'),
    };
  }
}
