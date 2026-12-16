import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AuthenticationRegistry,
  EmailVerificationHandler,
  type EmailVerificationLink,
} from '@nestjs/authentication';
import {
  MAIL_SENDER,
  type MailSender,
} from '../../../../core/ports/mail-sender';
import type { Principal } from '../../../../core/security/principal';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../application/ports/user.repository';

@Injectable()
export class KtaskEmailVerificationHandler extends EmailVerificationHandler {
  private readonly logger = new Logger(KtaskEmailVerificationHandler.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(MAIL_SENDER) private readonly mailer: MailSender,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('emailVerification', this);
  }

  async send(link: EmailVerificationLink): Promise<void> {
    // Sign up must not fail on mail; the user can ask for the link again.
    try {
      await this.mailer.send({
        to: link.email,
        subject: 'Verify your Ktask email address',
        text: `Verify your email address by opening this link: ${link.url}`,
        html: `<p>Verify your email address for Ktask:</p><p><a href="${link.url}">Verify email</a></p>`,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`Verification mail was not delivered: ${reason}`);
    }
  }

  async markVerified(userId: string, email: string): Promise<boolean> {
    return this.users.markEmailVerified(userId, email, new Date());
  }

  override isVerified(user: unknown): boolean {
    return (user as Partial<Principal> | null)?.emailVerified === true;
  }
}
