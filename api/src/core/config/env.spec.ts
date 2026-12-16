import { parseEnv } from './env';

describe('parseEnv', () => {
  it('applies defaults when only the database is given', () => {
    const env = parseEnv({ MONGO_URI: 'mongodb://localhost:27019/ktask' });
    expect(env).toMatchObject({ PORT: 3100, NODE_ENV: 'development' });
  });

  it('refuses to start without MONGO_URI and names it', () => {
    expect(() => parseEnv({})).toThrow(/MONGO_URI/);
  });

  it('rejects a connection string of another database', () => {
    expect(() => parseEnv({ MONGO_URI: 'postgres://x' })).toThrow(/MONGO_URI/);
  });

  const base = { MONGO_URI: 'mongodb://localhost:27019/ktask' };

  it('sends no real mail unless an SMTP host is given', () => {
    expect(parseEnv({ ...base, SMTP_HOST: '', SMTP_PORT: '' })).toMatchObject({
      SMTP_HOST: undefined,
      SMTP_PORT: 1025,
    });
  });

  it('uses implicit TLS on port 465 and not on the local catcher', () => {
    expect(parseEnv({ ...base, SMTP_PORT: '465' }).SMTP_SECURE).toBe(true);
    expect(parseEnv({ ...base, SMTP_PORT: '1025' }).SMTP_SECURE).toBe(false);
  });

  it('wants the SMTP user and password together', () => {
    expect(() => parseEnv({ ...base, SMTP_USER: 'api_token' })).toThrow(
      /SMTP_PASSWORD/,
    );
  });
});
