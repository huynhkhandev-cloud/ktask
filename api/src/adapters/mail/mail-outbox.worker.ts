import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { OutboxService } from '../../core/outbox/outbox.service';
import {
  MAIL_SENDER,
  type MailMessage,
  type MailSender,
} from '../../core/ports/mail-sender';

export const MAIL_OUTBOX_QUEUE = 'mail';
export const MAIL_OUTBOX_TOPIC = 'mail.send.v1';

/**
 * Registers the durable outbox/BullMQ worker for outbound emails (`mail.send.v1`).
 */
@Injectable()
export class MailOutboxWorker implements OnModuleInit {
  constructor(
    private readonly outbox: OutboxService,
    @Inject(MAIL_SENDER) private readonly mailer: MailSender,
  ) {}

  onModuleInit(): void {
    this.outbox.registerHandler(
      MAIL_OUTBOX_QUEUE,
      MAIL_OUTBOX_TOPIC,
      async (payload) => {
        const to = typeof payload.to === 'string' ? payload.to : '';
        const subject =
          typeof payload.subject === 'string' ? payload.subject : '';
        const text = typeof payload.text === 'string' ? payload.text : '';
        const html = typeof payload.html === 'string' ? payload.html : undefined;
        if (!to) return;
        const message: MailMessage = {
          to,
          subject,
          text,
          ...(html !== undefined ? { html } : {}),
        };
        await this.mailer.send(message);
      },
    );
  }
}
