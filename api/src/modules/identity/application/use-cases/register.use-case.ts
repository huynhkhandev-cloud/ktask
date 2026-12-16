import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  EmailVerificationService,
  PasswordHasher,
  SignInService,
} from '@nestjs/authentication';
import type { AuthActionResponse, RegisterInput } from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import { ValidationError } from '../../../../core/errors/app-error';
import {
  IDENTITY_EVENTS,
  type UserSignedInEvent,
} from '../../domain/identity.events';
import { validateNewPassword } from '../../domain/password.policy';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../ports/user.repository';

@Injectable()
export class RegisterUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly emailVerification: EmailVerificationService,
    private readonly signInService: SignInService,
    private readonly events: EventEmitter2,
  ) {}

  async execute(input: RegisterInput): Promise<AuthActionResponse> {
    const check = validateNewPassword(input.password, {
      username: input.username,
      email: input.email,
    });
    if (!check.valid) {
      throw new ValidationError([
        { field: 'password', message: check.reason ?? 'Invalid password.' },
      ]);
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = await this.users.create({
      id: uuidv7(),
      username: input.username,
      email: input.email,
      emailVerifiedAt: null,
      passwordHash,
      displayName: input.displayName,
    });

    await this.emailVerification.send({ id: user.id, email: user.email });
    await this.signInService.signIn(user.id, { method: 'password' });
    await this.events.emitAsync(IDENTITY_EVENTS.userSignedIn, {
      userId: user.id,
      email: user.email,
      emailVerified: false,
    } satisfies UserSignedInEvent);

    return {
      userId: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      emailVerified: false,
    };
  }
}
