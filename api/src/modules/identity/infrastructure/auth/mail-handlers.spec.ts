import { KtaskEmailVerificationHandler } from './ktask-email-verification.handler';
import { KtaskPasswordResetHandler } from './ktask-password-reset.handler';

const registry = { registerHandler: jest.fn() } as never;
const users = {} as never;
const failing = { send: jest.fn().mockRejectedValue(new Error('smtp down')) };
const link = { id: '1', email: 'a@x.test', url: 'http://x.test/t' } as never;

describe('account mail when delivery fails', () => {
  it('does not fail sign up', async () => {
    const handler = new KtaskEmailVerificationHandler(users, failing, registry);
    await expect(handler.send(link)).resolves.toBeUndefined();
  });

  it('does not reveal through an error that an account exists', async () => {
    const handler = new KtaskPasswordResetHandler(users, failing, registry);
    await expect(handler.send(link)).resolves.toBeUndefined();
  });
});
