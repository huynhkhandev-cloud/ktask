import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EmailVerificationService } from '@nestjs/authentication';
import type { VerifyEmailInput } from '@ktask/contracts';
import { AppError } from '../../../../core/errors/app-error';
import {
  type EmailVerifiedEvent,
  IDENTITY_EVENTS,
} from '../../domain/identity.events';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../ports/user.repository';

@Injectable()
export class VerifyEmailUseCase {
  constructor(
    private readonly emailVerification: EmailVerificationService,
    private readonly events: EventEmitter2,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(
    input: VerifyEmailInput,
  ): Promise<{ verified: true; email: string }> {
    const result = await this.emailVerification.verify(input.token);
    if (!result) {
      throw new AppError('Invalid or expired verification token.', 400);
    }
    await this.events.emitAsync(IDENTITY_EVENTS.emailVerified, {
      userId: result.userId,
      email: result.email,
    } satisfies EmailVerifiedEvent);
    return { verified: true, email: result.email };
  }

  async resend(userId: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user || user.emailVerifiedAt !== null) return;
    await this.emailVerification.send({ id: user.id, email: user.email });
  }
}
