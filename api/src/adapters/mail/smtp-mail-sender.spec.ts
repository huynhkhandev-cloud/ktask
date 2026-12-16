import { SmtpMailSender, toTransportOptions } from './smtp-mail-sender';

const message = { to: 'a@x.test', subject: 'Hi', text: 'Hello' };

describe('SmtpMailSender', () => {
  it('sends the message from the configured address', async () => {
    const sendMail = jest.fn().mockResolvedValue({});
    await new SmtpMailSender({ sendMail }, 'Ktask <no-reply@x.test>').send(
      message,
    );
    expect(sendMail).toHaveBeenCalledWith({
      ...message,
      from: 'Ktask <no-reply@x.test>',
    });
  });

  it('reports a failed delivery to the caller', async () => {
    const sendMail = jest.fn().mockRejectedValue(new Error('550 denied'));
    await expect(
      new SmtpMailSender({ sendMail }, 'a@x.test').send(message),
    ).rejects.toThrow('550 denied');
  });
});

describe('toTransportOptions', () => {
  it('connects to a local catcher without credentials', () => {
    const options = toTransportOptions({
      host: 'localhost',
      port: 1025,
      secure: false,
    });
    expect(options.auth).toBeUndefined();
    expect(options.requireTLS).toBe(false);
  });

  it('never sends a password over an unencrypted connection', () => {
    const options = toTransportOptions({
      host: 'smtp.x.test',
      port: 587,
      secure: false,
      user: 'u',
      password: 'p',
    });
    expect(options).toMatchObject({
      requireTLS: true,
      auth: { user: 'u', pass: 'p' },
    });
  });
});
