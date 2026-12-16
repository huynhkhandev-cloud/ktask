import { Injectable, Logger } from '@nestjs/common';
import type { MailMessage, MailSender } from '../../core/ports/mail-sender';

@Injectable()
export class LogMailSender implements MailSender {
  private readonly logger = new Logger(LogMailSender.name);
  readonly sent: MailMessage[] = [];

  async send(message: MailMessage): Promise<void> {
    this.sent.push(message);
    this.logger.log(`Mail to=${message.to} subject="${message.subject}"`);
  }

  clear(): void {
    this.sent.length = 0;
  }
}
