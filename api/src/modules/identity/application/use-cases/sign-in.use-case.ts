import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PasswordHasher, SignInService } from '@nestjs/authentication';
import {
  type AuthActionResponse,
  ERROR_CODES,
  type LoginInput,
} from '@ktask/contracts';
import {
  ForbiddenError,
  TooManyRequestsError,
  UnauthorizedError,
} from '../../../../core/errors/app-error';
import {
  IDENTITY_EVENTS,
  type UserSignedInEvent,
} from '../../domain/identity.events';
import {
  isAccountLocked,
  nextLockoutState,
} from '../../domain/lockout.policy';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../ports/user.repository';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid username or password.';

@Injectable()
export class SignInUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly signInService: SignInService,
    private readonly events: EventEmitter2,
  ) {}

  async execute(input: LoginInput): Promise<AuthActionResponse> {
    const now = new Date();
    const identifier = input.identifier.trim().toLowerCase();
    const found = await this.users.findWithCredentialsByIdentifier(identifier);

    if (found && isAccountLocked(found.user.lockedUntil, now)) {
      throw new TooManyRequestsError(
        'Too many failed sign-in attempts. Please try again later.',
        ERROR_CODES.accountLocked,
      );
    }

    // Always run verify (with undefined dummy hash when unknown) for constant timing.
    const valid = await this.passwordHasher.verify(
      input.password,
      found?.passwordHash ?? undefined,
    );

    if (!valid || !found || !found.passwordHash) {
      if (found) {
        const next = nextLockoutState(found.user.failedLoginAttempts, now);
        await this.users.recordFailedLogin(
          found.user.id,
          next.failedLoginAttempts,
          next.lockedUntil,
        );
      }
      throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);
    }

    if (!found.user.isActive) {
      throw new ForbiddenError('Your account is inactive.');
    }

    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      const upgraded = await this.passwordHasher.hash(input.password);
      await this.users.updatePasswordHash(found.user.id, upgraded);
    }

    await this.users.recordSuccessfulLogin(found.user.id, now);
    await this.signInService.signIn(found.user.id, { method: 'password' });

    const emailVerified = found.user.emailVerifiedAt !== null;
    await this.events.emitAsync(IDENTITY_EVENTS.userSignedIn, {
      userId: found.user.id,
      email: found.user.email,
      emailVerified,
    } satisfies UserSignedInEvent);

    return {
      userId: found.user.id,
      username: found.user.username,
      email: found.user.email,
      displayName: found.user.displayName,
      emailVerified,
    };
  }
}
