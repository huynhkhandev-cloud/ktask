import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import type { Env } from '../../core/config/env';
import { MAIL_SENDER, type MailSender } from '../../core/ports/mail-sender';
import { LogMailSender } from './log-mail-sender';
import { MailOutboxWorker } from './mail-outbox.worker';
import { SmtpMailSender, toTransportOptions } from './smtp-mail-sender';

function createMailSender(
  config: ConfigService<Env, true>,
  log: LogMailSender,
): MailSender {
  const host = config.get('SMTP_HOST', { infer: true });
  if (!host) return log;
  const transport = createTransport(
    toTransportOptions({
      host,
      port: config.get('SMTP_PORT', { infer: true }),
      secure: config.get('SMTP_SECURE', { infer: true }),
      user: config.get('SMTP_USER', { infer: true }),
      password: config.get('SMTP_PASSWORD', { infer: true }),
    }),
  );
  return new SmtpMailSender(
    transport,
    config.get('MAIL_FROM', { infer: true }),
  );
}

@Global()
@Module({
  providers: [
    LogMailSender,
    {
      provide: MAIL_SENDER,
      inject: [ConfigService, LogMailSender],
      useFactory: createMailSender,
    },
    MailOutboxWorker,
  ],
  exports: [MAIL_SENDER, LogMailSender],
})
export class MailModule {}
