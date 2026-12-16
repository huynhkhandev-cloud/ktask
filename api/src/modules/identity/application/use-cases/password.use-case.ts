import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  PasswordHasher,
  PasswordResetService,
  SessionService,
  SignInService,
} from '@nestjs/authentication';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from '@ktask/contracts';
import {
  AppError,
  UnauthorizedError,
  ValidationError,
} from '../../../../core/errors/app-error';
import {
  type EmailVerifiedEvent,
  IDENTITY_EVENTS,
} from '../../domain/identity.events';
import { validateNewPassword } from '../../domain/password.policy';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../ports/user.repository';

@Injectable()
export class PasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly passwordReset: PasswordResetService,
    private readonly sessionService: SessionService,
    private readonly signInService: SignInService,
    private readonly events: EventEmitter2,
  ) {}

  requestReset(input: ForgotPasswordInput): void {
    // Always returns immediately and answers 202 regardless of whether email exists.
    this.passwordReset.request(input.email);
  }

  async reset(input: ResetPasswordInput): Promise<void> {
    const check = validateNewPassword(input.password);
    if (!check.valid) {
      throw new ValidationError([
        { field: 'password', message: check.reason ?? 'Invalid password.' },
      ]);
    }
    const result = await this.passwordReset.reset(input.token, input.password);
    if (!result) {
      throw new AppError('Invalid or expired password reset token.', 400);
    }
    const user = await this.users.findById(result.userId);
    if (user?.emailVerifiedAt) {
      await this.events.emitAsync(IDENTITY_EVENTS.emailVerified, {
        userId: user.id,
        email: user.email,
      } satisfies EmailVerifiedEvent);
    }
  }

  async change(
    userId: string,
    currentSessionId: string | undefined,
    input: ChangePasswordInput,
  ): Promise<void> {
    const found = await this.users.findWithCredentialsById(userId);
    if (!found) throw new UnauthorizedError();

    if (found.passwordHash) {
      if (!input.current) {
        throw new ValidationError([
          { field: 'current', message: 'Current password is required.' },
        ]);
      }
      const matches = await this.passwordHasher.verify(
        input.current,
        found.passwordHash,
      );
      if (!matches) {
        throw new ValidationError([
          { field: 'current', message: 'Current password is incorrect.' },
        ]);
      }
    }

    const check = validateNewPassword(input.next, {
      username: found.user.username,
      email: found.user.email,
    });
    if (!check.valid) {
      throw new ValidationError([
        { field: 'next', message: check.reason ?? 'Invalid password.' },
      ]);
    }

    const nextHash = await this.passwordHasher.hash(input.next);
    await this.users.updatePasswordHash(userId, nextHash);

    // Rotate current session and revoke all other sessions.
    const rotated = await this.signInService.rotateSession();
    const keepId = rotated?.session.id ?? currentSessionId;
    await this.sessionService.revokeAll(
      userId,
      keepId ? { except: keepId } : undefined,
    );
  }
}
