import type { MailMessage, MailSender } from '../../core/ports/mail-sender';

export interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
}

export interface MailTransport {
  sendMail(mail: MailMessage & { from: string }): Promise<unknown>;
}

const TIMEOUT_MS = 10_000;

export function toTransportOptions(settings: SmtpSettings) {
  const { host, port, secure, user, password } = settings;
  return {
    host,
    port,
    secure,
    // With credentials, refuse to continue unless the connection gets encrypted.
    requireTLS: Boolean(user) && !secure,
    auth: user && password ? { user, pass: password } : undefined,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  };
}

export class SmtpMailSender implements MailSender {
  constructor(
    private readonly transport: MailTransport,
    private readonly from: string,
  ) {}

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({ ...message, from: this.from });
  }
}
