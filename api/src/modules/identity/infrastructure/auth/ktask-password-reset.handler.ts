import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AuthenticationRegistry,
  type PasswordResetAccount,
  PasswordResetHandler,
  type PasswordResetLink,
} from '@nestjs/authentication';
import {
  MAIL_SENDER,
  type MailSender,
} from '../../../../core/ports/mail-sender';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../application/ports/user.repository';

@Injectable()
export class KtaskPasswordResetHandler extends PasswordResetHandler {
  private readonly logger = new Logger(KtaskPasswordResetHandler.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(MAIL_SENDER) private readonly mailer: MailSender,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  async findUser(email: string): Promise<PasswordResetAccount | null> {
    const found = await this.users.findWithCredentialsByEmail(email);
    if (!found || !found.user.isActive) return null;
    return {
      id: found.user.id,
      email: found.user.email,
      passwordHash: found.passwordHash,
    };
  }

  async send(link: PasswordResetLink): Promise<void> {
    // An error here would reveal that the account exists.
    try {
      await this.mailer.send({
        to: link.email,
        subject: 'Reset your Ktask password',
        text: `Reset your Ktask password using this link: ${link.url}`,
        html: `<p>We received a request to reset your Ktask password.</p><p><a href="${link.url}">Reset password</a></p>`,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`Password reset mail was not delivered: ${reason}`);
    }
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await this.users.updatePasswordHash(userId, passwordHash);
  }
}
