import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import type { Connection } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { LogMailSender } from '../src/adapters/mail/log-mail-sender';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';
import {
  OAuthFlowUseCase,
  OAuthRedirectRequiredError,
} from '../src/modules/identity/application/use-cases/oauth-flow.use-case';

function extractCookie(res: request.Response, name = 'sid'): string {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const found = list.find((c) => c.startsWith(`${name}=`));
  if (!found) throw new Error(`Cookie ${name} not found in response`);
  return found.split(';')[0];
}

function extractQueryToken(text: string): string {
  const match = text.match(/token=([A-Za-z0-9._~%-]+)/);
  if (!match) throw new Error(`Token not found in text: ${text}`);
  return decodeURIComponent(match[1]);
}

describe('F01 Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let connection: Connection;
  let mailer: LogMailSender;
  let oauthFlow: OAuthFlowUseCase;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();

    connection = app.get<Connection>(getConnectionToken());
    mailer = app.get(LogMailSender);
    oauthFlow = app.get(OAuthFlowUseCase);
    await Promise.all(
      Object.values(connection.models).map((model) => model.createIndexes()),
    );
  });

  beforeEach(async () => {
    mailer.clear();
    await Promise.all(
      Object.values(connection.collections).map((col) => col.deleteMany({})),
    );
  });

  afterAll(async () => {
    await connection.dropDatabase();
    await app?.close();
  });

  it('completes register -> verify -> login -> sessions -> logout lifecycle', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'Alice.Dev',
        email: 'Alice@Example.com',
        displayName: 'Alice Developer',
        password: 'Strong-Password-123!',
      });
    expect(reg.status).toBe(201);
    expect(reg.body).toMatchObject({
      username: 'alice.dev',
      email: 'alice@example.com',
      displayName: 'Alice Developer',
      emailVerified: false,
    });
    const session1 = extractCookie(reg);

    // Verification email was sent
    expect(mailer.sent).toHaveLength(1);
    const verifyToken = extractQueryToken(mailer.sent[0].text);

    // Verify email
    const verifyRes = await request(app.getHttpServer())
      .post('/api/auth/email/verify')
      .send({ token: verifyToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body).toEqual({
      verified: true,
      email: 'alice@example.com',
    });

    // Reusing verification token fails
    const reuseVerify = await request(app.getHttpServer())
      .post('/api/auth/email/verify')
      .send({ token: verifyToken });
    expect(reuseVerify.status).toBe(400);

    // Login on a second device with username
    const login2 = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('User-Agent', 'SecondDevice/1.0')
      .send({ identifier: 'alice.dev', password: 'Strong-Password-123!' });
    expect(login2.status).toBe(200);
    expect(login2.body.emailVerified).toBe(true);
    const session2 = extractCookie(login2);

    // List sessions from device 2 -> 2 sessions
    const listRes = await request(app.getHttpServer())
      .get('/api/auth/sessions')
      .set('Cookie', session2);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(2);
    const other = listRes.body.find(
      (s: { isCurrent: boolean }) => !s.isCurrent,
    );
    expect(other).toBeDefined();

    // Revoke session 1 from session 2
    const revokeRes = await request(app.getHttpServer())
      .delete(`/api/auth/sessions/${other.id}`)
      .set('Cookie', session2);
    expect(revokeRes.status).toBe(204);

    // Session 1 is now rejected
    const afterRevoke = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', session1);
    expect(afterRevoke.status).toBe(401);

    // Logout session 2
    const logoutRes = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', session2);
    expect(logoutRes.status).toBe(204);

    const afterLogout = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', session2);
    expect(afterLogout.status).toBe(401);
  });

  it('enforces uniqueness, reserved usernames, and strong passwords', async () => {
    const reserved = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'admin',
        email: 'a@example.com',
        displayName: 'Admin',
        password: 'Strong-Password-123!',
      });
    expect(reserved.status).toBe(400);

    const common = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'bob_user',
        email: 'bob@example.com',
        displayName: 'Bob',
        password: 'password123',
      });
    expect(common.status).toBe(400);

    const first = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'bob_user',
        email: 'bob@example.com',
        displayName: 'Bob',
        password: 'Strong-Password-123!',
      });
    expect(first.status).toBe(201);

    const dupUser = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'bob_user',
        email: 'other@example.com',
        displayName: 'Bob 2',
        password: 'Strong-Password-123!',
      });
    expect(dupUser.status).toBe(409);

    const dupEmail = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'bob_user_2',
        email: 'BOB@example.com',
        displayName: 'Bob 2',
        password: 'Strong-Password-123!',
      });
    expect(dupEmail.status).toBe(409);
  });

  it('answers identically for wrong password and unknown user, and locks after repeated failures', async () => {
    await request(app.getHttpServer()).post('/api/auth/register').send({
      username: 'carol',
      email: 'carol@example.com',
      displayName: 'Carol',
      password: 'Correct-Horse-99!',
    });

    const unknown = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: 'nobody', password: 'Wrong-Password-99!' });
    const wrong = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: 'carol', password: 'Wrong-Password-99!' });

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual({ error: 'Invalid username or password.' });
    expect(wrong.body).toEqual(unknown.body);

    // 4 more failures -> 5 total locks account
    for (let i = 0; i < 4; i += 1) {
      const attempt = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ identifier: 'carol', password: 'Wrong-Password-99!' });
      expect(attempt.status).toBe(401);
    }

    const locked = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: 'carol', password: 'Correct-Horse-99!' });
    expect(locked.status).toBe(429);
    expect(locked.body.code).toBe('account_locked');
  });

  it('resets password with single-use token, revokes all sessions, and password change revokes other sessions', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'dave',
        email: 'dave@example.com',
        displayName: 'Dave',
        password: 'Initial-Password-123!',
      });
    const sessionA = extractCookie(reg);

    // Unknown email still returns 202
    const forgotUnknown = await request(app.getHttpServer())
      .post('/api/auth/password/forgot')
      .send({ email: 'nobody@example.com' });
    expect(forgotUnknown.status).toBe(202);

    mailer.clear();
    const forgot = await request(app.getHttpServer())
      .post('/api/auth/password/forgot')
      .send({ email: 'dave@example.com' });
    expect(forgot.status).toBe(202);

    // Wait briefly for async dispatch in PasswordResetService.request()
    for (let i = 0; i < 30 && mailer.sent.length === 0; i += 1) {
      await new Promise((r) => setTimeout(r, 20));
    }
    expect(mailer.sent).toHaveLength(1);
    const resetToken = extractQueryToken(mailer.sent[0].text);

    // Reset password
    const resetRes = await request(app.getHttpServer())
      .post('/api/auth/password/reset')
      .send({ token: resetToken, password: 'Brand-New-Password-456!' });
    expect(resetRes.status).toBe(204);

    // Token is single-use
    const replay = await request(app.getHttpServer())
      .post('/api/auth/password/reset')
      .send({ token: resetToken, password: 'Another-Password-789!' });
    expect(replay.status).toBe(400);

    // Previous session was revoked
    const oldSessionCheck = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', sessionA);
    expect(oldSessionCheck.status).toBe(401);

    // Login on two devices with new password
    const login1 = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: 'dave', password: 'Brand-New-Password-456!' });
    const login2 = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: 'dave', password: 'Brand-New-Password-456!' });
    const s1 = extractCookie(login1);
    const s2 = extractCookie(login2);

    // Change password from s2 -> rotates s2 and revokes s1
    const changeRes = await request(app.getHttpServer())
      .post('/api/auth/password/change')
      .set('Cookie', s2)
      .send({
        current: 'Brand-New-Password-456!',
        next: 'Rotated-Password-789!',
      });
    expect(changeRes.status).toBe(204);
    const rotatedS2 = extractCookie(changeRes);

    expect(
      (
        await request(app.getHttpServer())
          .get('/api/identity/me')
          .set('Cookie', s1)
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app.getHttpServer())
          .get('/api/identity/me')
          .set('Cookie', rotatedS2)
      ).status,
    ).toBe(200);
  });

  it('rejects cross-site CSRF writes and Mongo $-key injections', async () => {
    const csrfFetchSite = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ identifier: 'a', password: 'b' });
    expect(csrfFetchSite.status).toBe(403);

    const csrfOrigin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ identifier: 'a', password: 'b' });
    expect(csrfOrigin.status).toBe(403);

    const nosql = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: { $ne: '' }, password: 'x' });
    expect(nosql.status).toBe(400);
  });

  it('blocks unverified provider linking attacks, requires proof of control for verified email, and prevents unlinking last method', async () => {
    // 1. Unverified provider email refused
    await expect(
      oauthFlow.resolveProfile({
        provider: 'github',
        subject: 'gh-unverified',
        email: 'victim@example.com',
        emailVerified: false,
      }),
    ).rejects.toMatchObject({
      redirectUrl: '/login?error=email_unverified',
    });

    // 2. Register victim with UNVERIFIED local email -> provider with same email refused (pre-hijacking defense)
    await request(app.getHttpServer()).post('/api/auth/register').send({
      username: 'victim',
      email: 'victim@example.com',
      displayName: 'Victim',
      password: 'Victim-Password-123!',
    });

    await expect(
      oauthFlow.resolveProfile({
        provider: 'google',
        subject: 'g-victim-1',
        email: 'victim@example.com',
        emailVerified: true,
      }),
    ).rejects.toMatchObject({
      redirectUrl: '/login?error=email_already_used',
    });

    // 3. Verify victim email -> now OAuth requires proving control (confirm-link)
    const verifyToken = extractQueryToken(mailer.sent[0].text);
    await request(app.getHttpServer())
      .post('/api/auth/email/verify')
      .send({ token: verifyToken });

    let linkRedirect = '';
    try {
      await oauthFlow.resolveProfile({
        provider: 'google',
        subject: 'g-victim-1',
        email: 'victim@example.com',
        emailVerified: true,
      });
    } catch (error) {
      expect(error).toBeInstanceOf(OAuthRedirectRequiredError);
      linkRedirect = (error as OAuthRedirectRequiredError).redirectUrl;
    }
    const linkToken = new URLSearchParams(linkRedirect.split('?')[1]).get(
      'linkToken',
    )!;
    expect(linkToken).toBeTruthy();

    // Wrong password does NOT link
    const badConfirm = await request(app.getHttpServer())
      .post('/api/auth/oauth/confirm-link')
      .send({ token: linkToken, password: 'Wrong-Password-123!' });
    expect(badConfirm.status).toBe(401);

    // Correct password links Google and signs in
    const okConfirm = await request(app.getHttpServer())
      .post('/api/auth/oauth/confirm-link')
      .send({ token: linkToken, password: 'Victim-Password-123!' });
    expect(okConfirm.status).toBe(200);
    const linkedCookie = extractCookie(okConfirm);

    const idList = await request(app.getHttpServer())
      .get('/api/auth/identities')
      .set('Cookie', linkedCookie);
    expect(idList.status).toBe(200);
    expect(idList.body.hasPassword).toBe(true);
    expect(idList.body.identities).toHaveLength(1);
    expect(idList.body.identities[0].provider).toBe('google');

    // 4. Brand new OAuth user -> choose username -> cannot unlink sole method
    let regRedirect = '';
    try {
      await oauthFlow.resolveProfile({
        provider: 'github',
        subject: 'gh-new-user',
        email: 'newbie@example.com',
        emailVerified: true,
        name: 'New Bie',
      });
    } catch (error) {
      expect(error).toBeInstanceOf(OAuthRedirectRequiredError);
      regRedirect = (error as OAuthRedirectRequiredError).redirectUrl;
    }
    const regToken = new URLSearchParams(regRedirect.split('?')[1]).get(
      'token',
    )!;

    const complete = await request(app.getHttpServer())
      .post('/api/auth/oauth/complete-registration')
      .send({ token: regToken, username: 'newbie' });
    expect(complete.status).toBe(201);
    expect(complete.body.emailVerified).toBe(true);
    const oauthCookie = extractCookie(complete);

    // Cannot unlink last sign-in method
    const unlinkLast = await request(app.getHttpServer())
      .delete('/api/auth/identities/github')
      .set('Cookie', oauthCookie);
    expect(unlinkLast.status).toBe(409);

    // Set a password, then unlinking github succeeds
    const setPass = await request(app.getHttpServer())
      .post('/api/auth/password/change')
      .set('Cookie', oauthCookie)
      .send({ next: 'Now-Has-Password-123!' });
    expect(setPass.status).toBe(204);
    const rotated = extractCookie(setPass);

    const unlinkOk = await request(app.getHttpServer())
      .delete('/api/auth/identities/github')
      .set('Cookie', rotated);
    expect(unlinkOk.status).toBe(204);
  });
});
